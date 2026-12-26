// Accessibility rules for the tools in app/, checked from their source.
//
// The tools are styled inline, so most accessibility faults here are visible in
// the source: a text color that is too pale, a clickable <div>, a label that is
// not tied to its field. These tests read the source and fail on those. They do
// not replace a check in a browser; they keep the faults that were fixed from
// coming back.
import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const dir = new URL("../app/", import.meta.url).pathname;
const tools = readdirSync(dir)
  .filter((f) => f.endsWith(".jsx"))
  .sort()
  .map((file) => ({ file, src: readFileSync(join(dir, file), "utf8") }));

// --- WCAG contrast ---------------------------------------------------------
const rgb = (hex) => {
  const h = hex.replace("#", "");
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16));
};
const luminance = (hex) => {
  const [r, g, b] = rgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
const isWhite = (hex) => /^#f{3}(f{3})?$/i.test(hex);
const isGrey = (hex) => {
  const c = rgb(hex);
  return Math.max(...c) - Math.min(...c) <= 48;
};
const hexes = (text) => text.match(/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/g) ?? [];

/** The value of every `color:` property: text color. Not borderColor, accentColor or background. */
const textColorValues = (src) => {
  const out = [];
  const re = /(?<![A-Za-z])color:\s*/g;
  let m;
  while ((m = re.exec(src))) {
    let j = m.index + m[0].length;
    let depth = 0;
    for (; j < src.length; j++) {
      const ch = src[j];
      if ("([{".includes(ch)) depth++;
      else if (")]}".includes(ch)) {
        if (depth === 0) break;
        depth--;
      } else if ((ch === "," || ch === "\n") && depth === 0) break;
    }
    out.push({ value: src.slice(m.index + m[0].length, j), line: src.slice(0, m.index).split("\n").length });
    re.lastIndex = j;
  }
  return out;
};

/** Hex colors in maps the tools use for text, such as `levelColor = {...}` or `["yes", "Yes", "#166534"]`. */
const mapColors = (src) => {
  const out = [];
  src.split("\n").forEach((text, i) => {
    const named = /\b\w*Colors?\s*[=:]\s*[({]/.test(text) || /^\s*const \w*Color\s*=/.test(text);
    const triple = /\[\s*"[\w-]+",\s*"[^"]+",\s*"#[0-9a-fA-F]{3,6}"\s*\]/.test(text);
    if (!named && !triple) return;
    // In a status map, only the `text` entry is text; bg, border and dot are not.
    const body = text.replace(/\b(bg|border|dot):\s*"#[0-9a-fA-F]{3,6}"/g, "");
    hexes(body).forEach((hex) => out.push({ hex, line: i + 1 }));
  });
  return out;
};

describe("text contrast", () => {
  it("every text color is at least 4.5:1 on white", () => {
    const pale = [];
    for (const { file, src } of tools) {
      const found = [
        ...textColorValues(src).flatMap(({ value, line }) => hexes(value).map((hex) => ({ hex, line }))),
        ...mapColors(src),
      ];
      for (const { hex, line } of found) {
        if (isWhite(hex)) continue;
        if (ratio(hex, "#ffffff") < 4.5) pale.push(`${file}:${line} ${hex} is ${ratio(hex, "#ffffff").toFixed(2)}:1`);
      }
    }
    expect(pale).toEqual([]);
  });

  it("grey text is at least 6:1 on white, so it stays above 4.5:1 on the tinted panels", () => {
    // The tools put grey captions on pale red, blue, green and slate panels.
    // #64748b is 4.8:1 on white but 4.3:1 on those panels. #475569 is 6.2:1 or more on all of them.
    const pale = [];
    for (const { file, src } of tools) {
      const found = [
        ...textColorValues(src).flatMap(({ value, line }) => hexes(value).map((hex) => ({ hex, line }))),
        ...mapColors(src),
      ];
      for (const { hex, line } of found) {
        if (isWhite(hex) || !isGrey(hex)) continue;
        if (ratio(hex, "#ffffff") < 6) pale.push(`${file}:${line} ${hex} is ${ratio(hex, "#ffffff").toFixed(2)}:1`);
      }
    }
    expect(pale).toEqual([]);
  });

  it("white text sits on a fill of at least 4.5:1", () => {
    const weak = [];
    for (const { file, src } of tools) {
      src.split("\n").forEach((text, i) => {
        const fills = [];
        // background: <expr>, color: "#fff"   (the same element)
        for (const m of text.matchAll(/background:\s*([^,{}]+),\s*color:\s*"#fff(?:fff)?"/g)) fills.push(m[1]);
        // { ...btnPrimary, background: "#15803d" }   (a white-text button with another fill)
        for (const m of text.matchAll(/\.\.\.btn\w*,\s*background:\s*("#[0-9a-fA-F]{3,6}")/g)) fills.push(m[1]);
        for (const fill of fills) {
          for (const hex of hexes(fill)) {
            // #94a3b8 is the fill of a button that has the `disabled` attribute; disabled controls are exempt.
            if (hex.toLowerCase() === "#94a3b8" && /\bdisabled=/.test(text)) continue;
            if (ratio("#ffffff", hex) < 4.5) weak.push(`${file}:${i + 1} white on ${hex} is ${ratio("#ffffff", hex).toFixed(2)}:1`);
          }
        }
      });
    }
    expect(weak).toEqual([]);
  });

  it("nothing is faded with opacity while it can still be used", () => {
    // Opacity lowers the contrast of everything inside. It is allowed on a disabled control only.
    const faded = [];
    for (const { file, src } of tools) {
      src.split("\n").forEach((text, i) => {
        if (!/\bopacity:/.test(text)) return;
        const near = src.split("\n").slice(Math.max(0, i - 6), i + 1).join("\n");
        if (!/\bdisabled=/.test(near)) faded.push(`${file}:${i + 1}`);
      });
    }
    expect(faded).toEqual([]);
  });
});

// --- Keyboard ---------------------------------------------------------------
/** Opening tags, attributes included. JSX attribute values in braces may contain `>`. */
const openingTags = (src) => {
  const out = [];
  const re = /<([a-z][a-z0-9]*)\b/g;
  let m;
  while ((m = re.exec(src))) {
    let j = m.index + m[0].length;
    let depth = 0;
    let quote = null;
    for (; j < src.length; j++) {
      const ch = src[j];
      if (quote) {
        if (ch === quote) quote = null;
      } else if (depth === 0 && (ch === '"' || ch === "'")) quote = ch;
      else if (ch === "{") depth++;
      else if (ch === "}") depth--;
      else if (ch === ">" && depth === 0) break;
    }
    out.push({ tag: m[1], attrs: src.slice(m.index + m[0].length, j), line: src.slice(0, m.index).split("\n").length, end: j });
    re.lastIndex = j;
  }
  return out;
};
const ACTS = new Set(["button", "a", "input", "select", "textarea", "summary", "label", "option"]);

describe("keyboard", () => {
  it("only real controls take a click", () => {
    const bad = [];
    for (const { file, src } of tools) {
      for (const t of openingTags(src)) {
        if (/\bonClick=/.test(t.attrs) && !ACTS.has(t.tag)) bad.push(`${file}:${t.line} <${t.tag} onClick>`);
      }
    }
    expect(bad).toEqual([]);
  });

  it("nothing looks clickable unless it is a control", () => {
    const bad = [];
    for (const { file, src } of tools) {
      for (const t of openingTags(src)) {
        if (/cursor:\s*"pointer"/.test(t.attrs) && !ACTS.has(t.tag)) bad.push(`${file}:${t.line} <${t.tag}> has a pointer cursor`);
      }
    }
    expect(bad).toEqual([]);
  });

  it("a control that opens and closes content says which state it is in", () => {
    const { src } = tools.find((t) => t.file === "intake-workflow.jsx");
    const header = openingTags(src).find((t) => t.tag === "button" && /setExpandedStep/.test(t.attrs));
    expect(header).toBeDefined();
    expect(header.attrs).toMatch(/aria-expanded=\{isExpanded\}/);
    expect(header.attrs).toMatch(/aria-controls=/);
  });

  it("a scrolling text area can take focus", () => {
    const bad = [];
    for (const { file, src } of tools) {
      for (const t of openingTags(src)) {
        if (t.tag === "pre" && /overflow:\s*"auto"/.test(t.attrs) && !/tabIndex=\{0\}/.test(t.attrs)) bad.push(`${file}:${t.line}`);
      }
    }
    expect(bad).toEqual([]);
  });
});

// --- Names and labels -------------------------------------------------------
describe("names and labels", () => {
  it("every label is tied to a field", () => {
    const loose = [];
    for (const { file, src } of tools) {
      for (const t of openingTags(src)) {
        if (t.tag !== "label") continue;
        const close = src.indexOf("</label>", t.end);
        const inside = close === -1 ? "" : src.slice(t.end, close);
        if (!/\bhtmlFor=/.test(t.attrs) && !/<(input|select|textarea)\b/.test(inside)) loose.push(`${file}:${t.line}`);
      }
    }
    expect(loose).toEqual([]);
  });

  it("every field has a label, an aria-label or a wrapping label", () => {
    const bare = [];
    for (const { file, src } of tools) {
      const ids = new Set([...src.matchAll(/\bhtmlFor=(\{[^}]*\}\}?|"[^"]*")/g)].map((m) => m[1]));
      for (const t of openingTags(src)) {
        if (!["input", "select", "textarea"].includes(t.tag)) continue;
        const id = /\bid=(\{[^}]*\}\}?|"[^"]*")/.exec(t.attrs)?.[1];
        const named = /\baria-label(ledby)?=/.test(t.attrs) || (id && ids.has(id));
        // A field inside its <label> is named by it.
        const before = src.slice(0, src.split("\n").slice(0, t.line).join("\n").length);
        const wrapped = before.lastIndexOf("<label") > before.lastIndexOf("</label>");
        if (!named && !wrapped) bare.push(`${file}:${t.line} <${t.tag}>`);
      }
    }
    expect(bare).toEqual([]);
  });

  it("a button's spoken name contains the words on it", () => {
    // WCAG 2.5.3: someone who says the words they see has to be able to press the button.
    const off = [];
    for (const { file, src } of tools) {
      for (const m of src.matchAll(/<button\b[^<]*?aria-label="([^"]+)"[^<]*?>\s*([^<{}]+?)\s*<\/button>/g)) {
        const [, name, words] = m;
        if (words.length < 2) continue; // a single symbol such as "x" or "+"
        // Whole words: "Prev" is not in "Previous month".
        const whole = new RegExp(`(^|\\W)${words.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(\\W|$)`, "i");
        if (!whole.test(name)) off.push(`${file}: "${words}" is not in "${name}"`);
      }
    }
    expect(off).toEqual([]);
  });

  it("a button whose look changes with a choice tells a screen reader its state", () => {
    // A filter chip, a tab or an answer that only changes color when chosen is silent to a screen reader.
    // It needs aria-pressed (or aria-checked, aria-selected, aria-expanded, aria-current). Exempt: a button
    // whose words change with the state, and a button whose look only shows that it is disabled.
    const silent = [];
    for (const { file, src } of tools) {
      for (const t of openingTags(src)) {
        if (t.tag !== "button") continue;
        const byHelper = /style=\{\s*[A-Za-z_]\w*\(/.test(t.attrs);
        const byChoice = /\b(border|borderBottom|borderColor|background|color|fontWeight):[^,}\n]*\?/.test(t.attrs);
        if (!byHelper && !byChoice) continue;
        if (/aria-(pressed|checked|selected|expanded|current)=/.test(t.attrs) || /\bdisabled=/.test(t.attrs)) continue;
        const words = src.slice(t.end + 1, src.indexOf("</button>", t.end));
        if (/\?|&&/.test(words)) continue;
        silent.push(`${file}:${t.line}`);
      }
    }
    expect(silent).toEqual([]);
  });

  it("every progress bar has a name", () => {
    const bare = [];
    for (const { file, src } of tools) {
      for (const t of openingTags(src)) {
        if (/role="progressbar"/.test(t.attrs) && !/aria-label(ledby)?=/.test(t.attrs)) bare.push(`${file}:${t.line}`);
      }
    }
    expect(bare).toEqual([]);
  });

  it("the page has one top-level heading, and each tool's title is the level below it", () => {
    // The heading is the site's name in the bar at the top. The pages in pages/ start at the level below it too.
    const site = ["main.jsx", "menu.jsx"].map((f) => readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8")).join("\n");
    expect(site.match(/<h1[\s>]/g) ?? []).toHaveLength(1);
    for (const { file, src } of tools) {
      expect(src, `${file} has its own <h1>`).not.toMatch(/<h1[\s>]/);
      expect(src, `${file} has no <h2> title`).toMatch(/<h2[\s>]/);
    }
  });
});

// --- Small screens ----------------------------------------------------------
describe("small screens", () => {
  it("small buttons keep a 24px tap target", () => {
    // WCAG 2.5.8. A button with 4px of padding or less above and below its words is under 24px tall
    // unless it is told otherwise. The one button inside a sentence (Clear saved data, in the notice) is exempt.
    const small = [];
    for (const { file, src } of tools) {
      for (const t of openingTags(src)) {
        if (t.tag !== "button" || /clearSavedData/.test(t.attrs)) continue;
        if (/padding:\s*"[0-4]px \d+px"/.test(t.attrs) && !/minHeight:\s*(2[4-9]|[3-9]\d)/.test(t.attrs)) small.push(`${file}:${t.line}`);
        // A one-letter button with no padding of its own, such as the "x" that removes a row.
        const end = src.indexOf("</button>", t.end);
        const words = src.slice(t.end + 1, end).trim();
        if (/^[x×✕+\-−]$/.test(words) && !/minWidth:\s*(2[4-9]|[3-9]\d)/.test(t.attrs)) small.push(`${file}:${t.line} "${words}"`);
      }
    }
    expect(small).toEqual([]);
  });

  it("a checkbox with no label to tap is 24px itself", () => {
    // A checkbox inside or tied to a <label> is tapped through the label. One that is named by
    // aria-label alone has only its own box, so the box has to meet the 24px minimum.
    const small = [];
    for (const { file, src } of tools) {
      const ids = new Set([...src.matchAll(/\bhtmlFor=(\{[^}]*\}\}?|"[^"]*")/g)].map((m) => m[1]));
      for (const t of openingTags(src)) {
        if (t.tag !== "input" || !/type="(checkbox|radio)"/.test(t.attrs)) continue;
        const id = /\bid=(\{[^}]*\}\}?|"[^"]*")/.exec(t.attrs)?.[1];
        const before = src.slice(0, src.split("\n").slice(0, t.line).join("\n").length);
        const wrapped = before.lastIndexOf("<label") > before.lastIndexOf("</label>");
        if (wrapped || (id && ids.has(id))) continue;
        const width = Number(/\bwidth:\s*(\d+)/.exec(t.attrs)?.[1] ?? 0);
        const height = Number(/\bheight:\s*(\d+)/.exec(t.attrs)?.[1] ?? 0);
        if (width < 24 || height < 24) small.push(`${file}:${t.line}`);
      }
    }
    expect(small).toEqual([]);
  });

  it("grids of three or more columns fold instead of pushing the page sideways", () => {
    const fixed = [];
    for (const { file, src } of tools) {
      for (const m of src.matchAll(/gridTemplateColumns:\s*"([^"]+)"/g)) {
        const cols = m[1];
        if (/auto-fit|auto-fill/.test(cols)) continue;
        const count = /^repeat\((\d+),/.exec(cols)?.[1] ?? cols.trim().split(/\s+/).length;
        // The month calendar keeps its seven columns: a week has seven days and its cells are small.
        if (Number(count) >= 3 && Number(count) !== 7) fixed.push(`${file}: "${cols}"`);
      }
    }
    expect(fixed).toEqual([]);
  });

  // An amount of money grows with what a person types. "$14,400" in large type is already
  // wider than half of a 320px screen.
  const isAmount = (text) => /\{(fmt|formatCost)\(/.test(text);

  it("amounts of money are not locked into a two-column grid", () => {
    // In a "1fr 1fr" grid a wide amount widens its column and pushes the page sideways.
    // Tiles in a wrapping flex row sit side by side when they fit and stack when they do not.
    const locked = [];
    for (const { file, src } of tools) {
      const lines = src.split("\n");
      lines.forEach((text, i) => {
        if (!/gridTemplateColumns:\s*"1fr 1fr"/.test(text)) return;
        const indent = text.search(/\S/);
        for (let j = i + 1; j < lines.length && (lines[j].trim() === "" || lines[j].search(/\S/) > indent); j++) {
          if (isAmount(lines[j])) locked.push(`${file}:${j + 1}`);
        }
      });
    }
    expect(locked).toEqual([]);
  });

  it("an amount in large type can wrap inside its tile as a last resort", () => {
    const rigid = [];
    for (const { file, src } of tools) {
      src.split("\n").forEach((text, i) => {
        const m = /<(?:div|span) style=\{\{(.*?)\}\}>(.*)$/.exec(text);
        if (!m || !isAmount(m[2])) return;
        const size = Number(/fontSize:\s*(\d+)/.exec(m[1])?.[1] ?? 0);
        if (size >= 20 && !/overflowWrap:\s*"(break-word|anywhere)"/.test(m[1])) rigid.push(`${file}:${i + 1}`);
      });
    }
    expect(rigid).toEqual([]);
  });

  it("a date or time field is not locked into a two-column grid", () => {
    // A date field cannot shrink below about 130px. In a "1fr 1fr" grid on a phone it widens its own
    // column and squeezes the other fields until what is typed in them cannot be read.
    const locked = [];
    for (const { file, src } of tools) {
      const lines = src.split("\n");
      lines.forEach((text, i) => {
        if (!/gridTemplateColumns:\s*"1fr 1fr"/.test(text)) return;
        const indent = text.search(/\S/);
        for (let j = i + 1; j < lines.length && (lines[j].trim() === "" || lines[j].search(/\S/) > indent); j++) {
          if (/type="(date|time|datetime-local)"/.test(lines[j])) locked.push(`${file}:${j + 1}`);
        }
      });
    }
    expect(locked).toEqual([]);
  });

  it("a row that holds a search box can wrap", () => {
    // A button can join the row later, such as Download once a clause is saved.
    const rigid = [];
    let boxes = 0;
    for (const { file, src } of tools) {
      const lines = src.split("\n");
      lines.forEach((text, i) => {
        if (!/<input\b.*aria-label="Search /.test(text)) return;
        boxes++;
        const indent = text.search(/\S/);
        let j = i - 1;
        while (j > 0 && (lines[j].trim() === "" || lines[j].search(/\S/) >= indent)) j--;
        if (/display:\s*"flex"/.test(lines[j]) && !/flexWrap:\s*"wrap"/.test(lines[j])) rigid.push(`${file}:${j + 1}`);
      });
    }
    expect(boxes).toBeGreaterThan(0);
    expect(rigid).toEqual([]);
  });
});
