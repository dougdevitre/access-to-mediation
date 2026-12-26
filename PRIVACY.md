# Privacy — Access to Mediation pages and tools

This page describes what the pages in `pages/` and the tools in `app/` do with what you type. It is educational information, not legal advice.

## Where your entries go

- **Only to your own browser.** Each tool except the Domestic Abuse Risk Assessment saves its form state in the browser's `localStorage` on the device you are using, under a key that starts with `mediation-` (for example `mediation-parenting-plan`).
- **The step pages save nothing.** The start page, steps 1 to 6, Protection orders and accusations, and Words to know have nothing to fill in. They do not record which page you read, or that you read it in Spanish.
- **The Domestic Abuse Risk Assessment saves nothing.** Its answers and notes stay in the open page only. Opening another tool, or closing or reloading the page, clears them. If an earlier version of the tool saved answers in this browser, they are deleted, without being shown, the next time the tool opens. Use its export button when you need a record.
- **Nothing is sent to a server.** The tools make no network requests, use no analytics and set no cookies.
- **The hosting company keeps visit records.** Vercel hosts the public copy at [mediation.dougdevitre.org](https://mediation.dougdevitre.org). Its records can include your internet (IP) address and the time you opened the site. They do not include which page or tool you opened, because all of them load together, or what you type. Before late December 2026, each tool loaded its own file, so records from before then can show which tool was opened. See [Vercel's privacy notice](https://vercel.com/legal/privacy-notice).
- **Nothing you type goes into the page address.** The site puts only a step number or the name of a page or tool in the address (for example `#step-3` or `#child-support-calc`). Your browser may keep that address in its history, so the page on protection orders is only `#court-help`. A page in Spanish has "es" in its address, such as `#es-step-3`.
- **Your browser's own translate feature is different.** If you use it, your browser can send the words on the screen, including words you typed, to the company that translates them. For example, [Safari sends the full text of the page to Apple](https://support.apple.com/guide/safari/ibrw6ea421e3/mac). The Spanish pages on this site are already part of the site, so they send nothing.
- **Downloads and printed pages are yours to keep safe.** "Download" buttons create a text file on your device. "Print this page" sends a step page to your printer. Step 1 and the page on protection orders have no print button. Where a file or a paper goes after that is up to you.

## Removing your data

- Every tool has a **Clear saved data** button in its notice. It deletes every `mediation-` entry in this browser on this device after you confirm.
- Some tools also have their own **Clear All** button, which clears only that tool.
- **Quick exit** deletes every `mediation-` entry in this browser on this device **without asking**. See the next section.
- Clearing your browser's site data for the page removes everything as well.

## Quick exit

- The **Quick exit** button is at the top of every page and tool. It opens a weather website in place of the site. Pressing the Shift key 3 times does the same.
- **It deletes what the tools saved, without asking.** It is for a person who needs to leave fast. If you keep practice records in these tools, download them first.
- **It does not erase browser history**, and it cannot hide the page from software that watches the device. The page's Safety help explains how to remove the site from your history, and when to use a private window or another device.

## Things to keep in mind

- **Shared or public computers:** anyone who uses the same browser profile later can see saved entries. Clear saved data when you finish.
- **Sensitive screening:** the Domestic Abuse Risk Assessment is meant for a mediator's confidential, individual screening. It does not save answers, but an exported file and the browser's history can still be seen later. Do not complete it on a device the other party can access.
- **Use initials or roles** ("Parent A") rather than full names, case numbers or addresses when you can.
- **Hosted copies** (for example a Claude artifact or a website someone else runs) may follow different rules. Check the host's privacy terms.

## Reporting a privacy problem

See [SECURITY.md](SECURITY.md).
