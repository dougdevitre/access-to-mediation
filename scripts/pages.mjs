// Puts the pages in pages/ into index.html when the site is built.
//
// The pages are plain HTML. They can be read with JavaScript off, and each one has its own address, such as
// #step-3. They all go into the one page that the browser loads. If a page had a file of its own, the
// website's host could see who opened "Check that it is safe". Each visit would also add to the browser's
// history, so the Back button could return to it after Quick exit. See PRIVACY.md.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/** The pages, in reading order. */
export const PAGE_IDS = ["start", "step-1", "step-2", "step-3", "step-4", "step-5", "step-6", "court-help", "words"];
/** Each page is also in Spanish, in pages/es/. Its id starts with "es-": "es-step-3" is "step-3" in Spanish. */
export const SPANISH_PAGE_IDS = PAGE_IDS.map((id) => `es-${id}`);

const folder = join(dirname(fileURLToPath(import.meta.url)), "../pages");
const read = (name) => readFileSync(join(folder, name), "utf8");

/** The link at the top of a page to the same page in the other language. It works with JavaScript off. */
const languageLink = (id) => {
  const [to, lang, name] = id.startsWith("es-") ? [id.slice(3), "en", "English"] : [`es-${id}`, "es", "Español"];
  return `<p class="am-lang"><a href="#${to}" lang="${lang}" hreflang="${lang}"><svg class="am-icon" aria-hidden="true"><use href="#i-globe" /></svg>${name}</a></p>`;
};

/**
 * One page, with the link to the other language and its picture in place.
 * A Spanish page gives its picture a description in Spanish: <!-- picture: step-1 | Dos personas… -->
 */
export const pageHtml = (id) =>
  read(id.startsWith("es-") ? `es/${id.slice(3)}.html` : `${id}.html`)
    .replace(/<article [^>]*>/, (start) => `${start}\n  ${languageLink(id)}`)
    .replace(/<!-- picture: ([\w-]+)(?: \| (.+?))? -->/g, (_, name, described) => {
      const picture = read(`pictures/${name}.svg`).trim();
      return described ? picture.replace(/aria-label="[^"]*"/, () => `aria-label="${described}"`) : picture;
    });

/** index.html, with the icons and every page in place. */
export function insertPages(html) {
  const parts = { "<!-- icons -->": read("icons.html"), "<!-- pages -->": [...PAGE_IDS, ...SPANISH_PAGE_IDS].map(pageHtml).join("\n") };
  for (const [mark, text] of Object.entries(parts)) {
    if (!html.includes(mark)) throw new Error(`index.html is missing ${mark}`);
    html = html.replace(mark, () => text);
  }
  return html;
}
