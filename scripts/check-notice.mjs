// Fails if any tool in app/ is missing the standard educational notice,
// renders a screen heading (<h2>) without it, or hides a save that failed.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const dir = new URL("../app/", import.meta.url).pathname;
const problems = [];

for (const file of readdirSync(dir).filter((f) => f.endsWith(".jsx"))) {
  const src = readFileSync(join(dir, file), "utf8");
  if (!src.includes("function EducationalNotice()")) problems.push(`${file}: EducationalNotice is not defined`);
  if (!src.includes("Educational information only.")) problems.push(`${file}: notice text is missing`);
  // A save that fails must reach the notice, so it does not say "saved" when nothing was.
  if (src.includes("localStorage.setItem") && !src.includes("reportSave(false)")) problems.push(`${file}: a failed save is not reported`);
  const headings = (src.match(/<h2[\s>]/g) || []).length;
  const notices = (src.match(/<EducationalNotice \/>/g) || []).length;
  if (notices < headings) problems.push(`${file}: ${headings} screen heading(s) but ${notices} notice(s)`);
}

if (problems.length) {
  console.error("Educational notice check failed:\n" + problems.map((p) => `  - ${p}`).join("\n"));
  process.exit(1);
}
console.log("Educational notice present in every tool.");
