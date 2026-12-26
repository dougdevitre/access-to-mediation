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

const folder = join(dirname(fileURLToPath(import.meta.url)), "../pages");
const read = (name) => readFileSync(join(folder, name), "utf8");

/** One page, with its picture in place. */
export const pageHtml = (id) =>
  read(`${id}.html`).replace(/<!-- picture: ([\w-]+) -->/g, (_, name) => read(`pictures/${name}.svg`).trim());

/** index.html, with the icons, every page and the support links in place. */
export function insertPages(html) {
  const parts = { "<!-- icons -->": read("icons.html"), "<!-- pages -->": PAGE_IDS.map(pageHtml).join("\n"), "<!-- support -->": read("support.html") };
  for (const [mark, text] of Object.entries(parts)) {
    if (!html.includes(mark)) throw new Error(`index.html is missing ${mark}`);
    html = html.replace(mark, () => text);
  }
  return html;
}
