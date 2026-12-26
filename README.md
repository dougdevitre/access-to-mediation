# Access to Mediation

<!-- BEGIN DISCLAIMER: synced from dougdevitre/access-to, edit it there -->
> [!IMPORTANT]
> **Educational information only.** Access to Mediation is not legal, medical, mental health, financial or safety advice, and using it creates no professional relationship. **In danger now? Call 911. For crisis support, call or text 988.** Confirm anything important with the official source or a licensed professional. Read the full [disclaimer](DISCLAIMER.md).
<!-- END DISCLAIMER -->

**Free, open-source practice tools for family mediators and the parties they serve — grounded in published model standards, built for real-world use.**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Standards: 2025 AFCC/ABA](https://img.shields.io/badge/Standards-2025%20AFCC%2FABA-green.svg)](https://www.afccnet.org)
[![Standards: 2005 ABA/AAA/ACR](https://img.shields.io/badge/Standards-2005%20ABA%2FAAA%2FACR-green.svg)](https://acrnet.org)
[![Standards: NCTDR/ICODR ODR](https://img.shields.io/badge/Standards-NCTDR%2FICODR%20ODR%202022-green.svg)](https://icodr.org/standards/)
[![Jurisdictions: 5 States](https://img.shields.io/badge/Jurisdictions-5%20States-orange.svg)](#jurisdiction-modules)
[![Templates: 15](https://img.shields.io/badge/Templates-15-blueviolet.svg)](#practice-templates)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md)

**New here? Start with a guide:**

| You are... | Read this |
|:-----------|:----------|
| A parent or spouse getting ready for mediation | [Get ready for mediation](docs/guides/for-parties.md) (starts with safety) |
| A mediator | [Run a case with these tools](docs/guides/for-mediators.md) |
| A mediator or program deciding if a case should go ahead | [Risks, rubrics and decisions](docs/guides/risks-and-decisions.md) |
| Anyone checking the rules, sources and limits | [Compliance and disclaimer](docs/guides/compliance-and-disclaimer.md) |

---

## Why This Exists

Family mediators navigate some of the most consequential decisions in people's lives — custody arrangements, safety assessments, parenting plans that shape children's futures. Yet most mediators work without standardized practice tools. They rely on memory, experience, and handwritten notes to ensure compliance with evolving ethical standards.

**Access to Mediation changes that.** It provides a practice toolkit based on published standards — reference guides, screening checklists, interactive tools, practice templates, and decision-flow diagrams — all mapped to the two authoritative frameworks that govern family mediation in the United States:

1. **2025 Model Standards for Family and Divorce Mediation** (AFCC/ABA/ACR/APFM — approved May 2025)
2. **2005 Model Standards of Conduct for Mediators** (ABA/AAA/ACR — approved August–September 2005)
3. **NCTDR/ICODR Online Dispute Resolution Standards** (approved 2022; its principles also appear in ISO 32122:2025, which covers e-commerce disputes) — with companion **AI Guidance for Third Parties** (2026)

Every resource in this repository is grounded in these standards, with the applicable standard cited, the level of obligation identified (SHALL vs. SHOULD), and practical implementation guidance provided.

> **Disclaimer**: This project provides educational information and practice support templates. It does not constitute legal advice, therapy, or a substitute for professional judgment. Mediators must comply with applicable state law, court rules, and professional licensing requirements.

---

## Live Demo

The site is online at **[mediation.dougdevitre.org](https://mediation.dougdevitre.org)**. There is nothing to install and no sign-in.

- **People getting ready for mediation** start with six short steps in plain words, from checking that it is safe to what comes after.
- **Mediators** press **Menu**, then **For mediators**, or open the [Mediator Dashboard](https://mediation.dougdevitre.org/#mediator-dashboard).
- **The menu** lists every step and all 20 tools, and shows where you are.
- **En español:** choose **No. Continuar en español.** on the first screen, or **Español** on any page. The pages and the menu are in Spanish. The tools are in English.

To run it on your own computer instead:

```bash
npm ci
npm run dev   # the site opens at http://localhost:5173
```

Everything runs in your browser, and nothing you type is sent anywhere. See [PRIVACY.md](PRIVACY.md) for what the tools save on your device.

---

## What's Inside

| Resource | Count | Description |
|----------|------:|-------------|
| **Reference Guides** | 21 | Standards-based guides for every phase of mediation practice |
| **Practice Templates** | 15 | Customizable Markdown templates (+ 2 Word .docx versions) |
| **Practice Scenarios** | 25 | "What do I do when..." real-world situation guidance |
| **Step Pages** | 9 | A start page, six plain-language steps for parties, a page on protection orders and accusations, and words to know. Each one is also in Spanish |
| **Interactive Tools** | 20 | 2 dashboards + 12 mediator tools + 6 party tools |
| **Workflow Diagrams** | 17 | Mermaid decision-flow diagrams for every major feature |
| **Jurisdiction Modules** | 5 | State-specific statutes, reporting, and qualifications |
| **CLE Presentation** | 1 | 10-slide PowerPoint deck ready for conferences |
| **Case Management Schema** | 1 | Airtable/CSV schema for practice management |

---

## Interactive Tools

All tools feature **file download/export**, **form validation**, and **ARIA accessibility attributes**. All but one also feature **localStorage persistence** (data survives page refresh). The exception is the Risk Assessment, which never saves answers: opening another tool, or closing or reloading the page, clears them. Print-friendly CSS included for professional output.

**Safety on the tools page.** The page shows 911 and 988 at the top and opens with one question: "Is anyone in danger right now?" A **Quick exit** button stays at the top of every screen. It opens a weather website in place of the tools and deletes what the tools saved in this browser, without asking. Pressing the Shift key 3 times does the same. Quick exit does not erase browser history, and the page explains how to do that. The code is in `safety/`. See [PRIVACY.md](PRIVACY.md).

### Dashboards — Start Here

| Tool | File | Key Features |
|------|------|-------------|
| **Mediator Dashboard** | `app/mediator-dashboard.jsx` | Practice hub with quick actions (new case, log session, find clause, run audit), recent cases list, 4 workflow phases (intake, active mediation, agreement/closure, practice management) each linking to relevant tools, templates, references, and party-sharing suggestions |
| **Party Welcome** | `app/party-welcome.jsx` | "What brings you here?" guided onboarding with 4 paths (new to mediation, need a parenting plan, dividing finances, already have an agreement), each with step-by-step checklists linking to the right tools in the right order |

### For Mediators (12 tools)

| Tool | File | Key Features |
|------|------|-------------|
| **Parenting Plan Builder** | `app/parenting-plan-builder.jsx` | 50+ provisions across 8 categories, per-provision notes, copy-to-clipboard and file download, completeness hints for recommended categories, and a warning when choices contradict each other |
| **Ethics & Compliance Dashboard** | `app/compliance-dashboard.jsx` | 59 audit items across 12 standards areas (incl. ODR Standards & AI Use), progress bar, overall and per-section ratings set by the lowest answer (a blank is never a pass), separate non-compliant vs. partial gap analysis, downloadable audit report |
| **CE Training Tracker** | `app/ce-tracker.jsx` | Log and edit training entries, 18 topics, with the core ones tied to duties in the 2025 standards, time logged on each core topic, gap alerts, downloadable training log. The standards set no hours, so it never says "complete" |
| **Agreement Clause Library** | `app/clause-library.jsx` | 39 searchable pre-written clause templates across 8 categories, copy-to-clipboard, "My Clauses" collection, downloadable clause set for agreement drafting |
| **Intake Workflow** | `app/intake-workflow.jsx` | 8-step guided intake process (conflict check through case-ready), "Case Ready" locked until screening and every other step is done, "Not needed" answers where a substep does not apply, template links, progress bar, notes per step, exportable checklist |
| **Session Timer & Billing** | `app/session-timer.jsx` | Start/stop/pause timer that keeps a running session when you switch tools or reload, running cost display, session log with case labels, per-case billing summaries, downloadable invoice |
| **Agreement Generator** | `app/agreement-generator.jsx` | Build complete draft agreements from selected clauses with auto-filled party names, customizable variables, preview, and download |
| **Risk Assessment** | `app/risk-assessment.jsx` | Scored DV/safety screening across 6 domains (30+ indicators), weighted risk calculation, process modification recommendations, confidential export |
| **Case Analytics** | `app/case-analytics.jsx` | Practice-wide metrics: agreement rates, case types, referral sources, revenue, cases screened for abuse, children served, time-filtered reports. Nothing is filled in for you, and blanks show as not recorded |
| **Ethical Decision Engine** | `app/decision-engine.jsx` | Interactive decision trees for 6 common ethical dilemmas — answer questions, get standards-based recommendations with citations, document and export decisions |
| **Conflict Check Database** | `app/conflict-check.jsx` | Track past clients, auto-detect conflicts when opening new cases, document conflict checks with downloadable reports |
| **Training Simulator** | `app/training-simulator.jsx` | Interactive scenario-based training with 12 multiple-choice situations, immediate feedback with standards citations, score tracking |

### For Parties (6 tools)

| Tool | File | Key Features |
|------|------|-------------|
| **Mediation Readiness** | `app/mediation-prep.jsx` | 7-step guided preparation: what to expect, issue identification, priority ranking (must-have/important/flexible), children's needs reflection, personalized document checklist, questions for the mediator, downloadable summary |
| **Financial Disclosure** | `app/financial-disclosure.jsx` | Income before taxes (7 sources), expenses (8 categories / 40+ line items, taxes first), assets (11 categories), debts (9 categories), real-time totals, expense breakdown percentages, net worth, downloadable report |
| **Schedule Visualizer** | `app/schedule-visualizer.jsx` | See custody schedules on a real calendar — 7 preset patterns (alternating weeks, 2-2-3, 5-2, etc.) plus custom builder, time-split percentages, month navigation, downloadable schedule |
| **Cost Estimator** | `app/cost-estimator.jsx` | Estimate mediation cost based on issues, complexity factors, hourly rate, and fee split — shows session count, hour estimate, and cost range per party. Saying there has been abuse shows where to get help and never changes the price |
| **Compliance Tracker** | `app/compliance-tracker.jsx` | Track whether agreement terms are being followed post-mediation — categorized items, due dates, recurring obligations, overdue alerts, compliance percentage, downloadable report |
| **Child Support Estimator** | `app/child-support-calc.jsx` | Rough estimate of who pays and how much, following the published rules of Missouri, California, New York, Florida and Texas (checked December 2026). Any other state gets a range, or no payer when states would not agree |

---

## Practice Templates

All templates include **standards citations** in the header, consistent formatting, and customization guidance.

| Template | File | Standards |
|----------|------|-----------|
| Intake Questionnaire | `templates/intake-questionnaire.md` | 2025-III/IV, 2005-VI |
| Domestic Abuse Screening Checklist | `templates/domestic-abuse-screening-checklist.md` | 2025-V |
| Agreement to Mediate | `templates/agreement-to-mediate.md` | 2025-III, 2005-I |
| Conflict-of-Interest Disclosure | `templates/conflict-of-interest-disclosure.md` | 2025-VII, 2005-II/III |
| Parenting Plan Worksheet | `templates/parenting-plan-worksheet.md` | 2025-I/V(D)/X |
| Mediation Summary (court-neutral) | `templates/mediation-summary.md` | 2025-XI, 2005-VI |
| Settlement Agreement | `templates/mediation-settlement-agreement.md` | 2025-I/II |
| Session Notes | `templates/session-notes.md` | 2025-I–XII, 2005-VI |
| Safety Plan (DV/High-Conflict) | `templates/safety-plan.md` | 2025-V |
| Post-Mediation Checklist | `templates/post-mediation-checklist.md` | 2025-VIII/XI/XIII, 2005-V/VIII |
| Termination Notice | `templates/termination-notice.md` | 2025-XI, 2005-I |
| Mediator Training Log | `templates/mediator-training-log.md` | 2025-XII, 2005-IV |
| Technology Consent Form | `templates/technology-consent.md` | 2025-IX, NCTDR/ICODR |
| AI Use Disclosure & Assessment | `templates/ai-use-disclosure.md` | NCTDR/ICODR 2022, AI Guidance 2026 |
| Fee Disclosure Statement | `templates/fee-disclosure.md` | 2025-XIII, 2005-VIII |

Word format versions: `docs/intake-questionnaire.docx`, `docs/agreement-to-mediate.docx`

### For Parties: Understanding Your Agreement

`references/18-agreement-plain-language.md` — A plain-language guide that explains common mediation agreement terms (residential schedule, legal vs. physical custody, right of first refusal, QDRO, spousal support types, indemnification, etc.) so parties understand what they're signing.

---

## Who Is This For?

| Audience | How They Use It |
|----------|----------------|
| **Family mediators** | Daily practice support — templates, checklists, compliance tracking |
| **Parties preparing for mediation** | Preparation tools that reduce sessions and save money |
| **Mediation training programs** | Structured teaching resource with real scenarios and standards mapping |
| **Court ADR administrators** | Program compliance framework and quality benchmarks |
| **Legal aid organizations** | Resource for pro bono and volunteer mediators |
| **Law students and mediation students** | Study reference with standards citations |
| **State bar associations** | CLE presentation ready to deliver |

---

## Quick Start

For step-by-step help, use the [guide for parties](docs/guides/for-parties.md) or the [guide for mediators](docs/guides/for-mediators.md).

### For Mediators
1. **Try the tools**: see [Live Demo](#live-demo) above
2. **Run the Intake Workflow** to ensure every new case follows the complete screening process
3. **Draft agreements faster** using the Agreement Clause Library's 39 pre-written templates
4. **Track your time** with the Session Timer for accurate billing
5. **Run the ethics self-audit** quarterly using the Compliance Dashboard
6. **Browse** `references/` for standards-based guidance on any mediation task
7. **Check your jurisdiction** in `jurisdictions/` for state-specific rules

### For Parties
1. **Start with the six steps** at [mediation.dougdevitre.org](https://mediation.dougdevitre.org), beginning with safety
2. **Prepare for mediation** using the Mediation Prep tool
3. **Organize your finances** with the Financial Disclosure worksheet
4. **Visualize schedules** with the Schedule Visualizer to see what custody patterns look like
5. **Estimate costs** with the Cost Estimator before your first session
6. **Understand your agreement** with Words to know and the Plain-Language Agreement Guide
7. **Track compliance** after mediation using the Compliance Tracker

---

## Standards Coverage

Every resource is mapped to the applicable standard with the correct obligation level:

| Standard Area | 2025 Family (AFCC/ABA) | 2005 General (ABA/AAA/ACR) | Reference | Templates |
|---|---|---|---|---|
| Self-Determination | I | I | 01, 07, 12 | agreement-to-mediate |
| Informed Decision-Making | II | — | 01, 07, 12 | settlement-agreement |
| Education of Parties | III | — | 01, 05 | intake-questionnaire |
| Barriers & Modifications | IV | VI | 01, 10 | intake-questionnaire |
| Domestic Abuse | V | — | 02 | DV-screening, safety-plan |
| Child Maltreatment | VI | — | 03 | — |
| Impartiality & Conflicts | VII | II, III | 04 | conflict-of-interest |
| Confidentiality | VIII | V | 11 | agreement-to-mediate |
| Technology / ODR | IX | IV | 06 | technology-consent |
| Voice of the Child | X | — | 08 | parenting-plan-worksheet |
| Suspension & Termination | XI | — | 13 | termination-notice, post-mediation |
| Qualifications & Training | XII | IV | 15 | training-log |
| Fees | XIII | VIII | 14 | fee-disclosure |
| Advertising | XIV | VII | 16 | — |
| Advancement of Practice | — | IX | 17 | — |
| ODR Standards & AI Use | IX | IV | 19 | ai-use-disclosure |

---

## Workflow Diagrams

17 Mermaid decision-flow diagrams in `references/workflow-diagrams.md`, covering every major feature:

### Core Mediation Process
| # | Diagram | What It Shows |
|---|---------|-------------|
| 1 | Intake & Screening Flow | Referral → individual sessions → screening → agreement to mediate |
| 2 | Domestic Abuse Screening | 5 abuse types → indicators → safety decision tree |
| 3 | Child Maltreatment Response | Concern → training check → reporting → continuation decision |
| 4 | Conflict of Interest Decision | Prior relationships → disclosure → waiver or withdrawal |
| 5 | Suspension & Termination | Safety/impasse/bad faith → suspend vs. terminate decision |
| 6 | Full Mediation Process | Pre-mediation → during → post-mediation (3-phase overview) |

### Tool-Specific Workflows
| # | Diagram | What It Shows |
|---|---------|-------------|
| 7 | Party Preparation | 7-step readiness path from notice to prepared |
| 8 | Mediator Case Lifecycle | 4 phases with all 20 tools mapped to each phase |
| 9 | Risk Assessment Scoring | 6 domains → weighted score → 4 risk levels with actions |
| 10 | Agreement Generation | Setup → clause selection → auto-fill → preview/download |
| 11 | Ethical Decision Engine | Dilemma → decision tree → recommendation with obligation level |
| 12 | Conflict Check Process | Name search → match types (direct/related/attorney) → resolution |
| 13 | Child Support Calculation | Income shares vs. percentage model comparison |
| 14 | Training Simulator | Scenario → response → graded feedback → score |
| 15 | Practice Analytics | Data collection → metrics → analysis → reports |
| 16 | Complete Tool Ecosystem | All 20 tools with data flow connections between party and mediator tools |
| 17 | AI Use Assessment | NCTDR/ICODR ODR Standards assessment, disclosure, consent, and monitoring workflow |

All diagrams use [Mermaid](https://mermaid.js.org/) syntax and render in GitHub, VS Code, Obsidian, and any Mermaid-compatible viewer.

---

## Jurisdiction Modules

State-specific guides mapping model standards to local law:

| State | Statutes | Confidentiality | Mandatory Reporting | DV & Mediation | Mediator Qualifications |
|-------|----------|-----------------|---------------------|----------------|------------------------|
| [California](jurisdictions/california/jurisdiction.md) | Fam. Code 3170, 3183 | Fam. Code 3177 (court); Evid. Code 1115+ (private) | Penal Code 11165.7, 11166 | Fam. Code 3181; Rule 5.215 | Rule 5.210 |
| [Florida](jurisdictions/florida/jurisdiction.md) | F.S. 44.102, 61.183; Rule 12.740 | F.S. 44.405 | F.S. 39.201 (any person) | F.S. 44.102(2)(c); Rule 12.740 | Rule 10.100 |
| [Missouri](jurisdictions/missouri/jurisdiction.md) | Rule 88; RSMo 452.372 | RSMo 435.014; Rule 88.08 | RSMo 210.115 | RSMo 452.372; Rule 88.07 | Rule 88.05, local rules |
| [New York](jurisdictions/new-york/jurisdiction.md) | 22 NYCRR Part 160 | Part 160.3; Jud. Law 849-b | SSL 413-420 | Part 160.2 | 22 NYCRR Part 146 |
| [Texas](jurisdictions/texas/jurisdiction.md) | Fam. Code 153.0071 | CPRC 154.073 | Fam. Code 261.101 (any person) | Fam. Code 153.0071(f) | CPRC 154.052 |

**Want to add your state?** Use the [contributor template](jurisdictions/TEMPLATE.md) and submit a pull request.

---

## Development

```bash
npm ci
npm run dev      # the site at http://localhost:5173
npm test         # unit tests (risk scoring, child support estimator, Quick exit, menu, step pages)
npm run build    # compiles every page in pages/ and tool in app/ into dist/
npm run ci       # notice check + tests + build (what CI runs)
```

Each tool in `app/` stays a single self-contained file (React only, no local imports) so it can still be pasted into a Claude artifact or any React sandbox. Pure logic that needs tests is exported from the tool file itself.

The step pages are plain HTML files in `pages/`. To change the words on one, edit its file. The build puts all of them into `index.html` (see `scripts/pages.mjs`), so they show even when JavaScript is off, and the hosting company cannot see which one was opened. The order, names and icons in the menu come from `src/places.js`. All icons and pictures are drawn for this project as SVG. The tests check every link, icon, phone number and sentence length.

Each page is also in Spanish, in `pages/es/`. When you change a page, change it in both languages. The tests fail if one has a heading, line, link or number that the other does not. A page in Spanish can say more, such as how to ask for an interpreter. Mark that part with `data-es-only`. Ask a fluent Spanish speaker to read a change before you merge it.

Every tool must show the standard educational notice; `npm run check:notice` fails otherwise. See [PRIVACY.md](PRIVACY.md) for what the tools store.

`vercel.json` holds the hosting settings for the site: build with Vite, serve `dist/`, and send security headers that keep the tools from loading or sending anything to another site. The live site, [mediation.dougdevitre.org](https://mediation.dougdevitre.org), is hosted on Vercel, which publishes every merge to `main`.

## Repository Structure

```
access-to-mediation/
├── README.md                         # This file
├── SKILL.md                          # Claude AI skill routing hub
├── LICENSE                           # MIT License
├── CONTRIBUTING.md                   # Contribution guidelines
├── CODE_OF_CONDUCT.md                # Contributor Covenant
├── SECURITY.md                       # Security policy
│
├── references/                       # 21 standards-based reference guides
│   ├── 01–19                         # One guide per standards area
│   ├── workflow-diagrams.md          # 17 Mermaid decision-flow diagrams
│   └── related-guidelines.md         # Cross-references to other standards
│
├── templates/                        # 15 ready-to-customize Markdown templates
│   ├── intake-questionnaire.md       # Pre-mediation screening
│   ├── domestic-abuse-screening-checklist.md
│   ├── agreement-to-mediate.md       # Initial consent document
│   ├── safety-plan.md                # DV/high-conflict safety measures
│   ├── session-notes.md              # Per-session documentation
│   ├── parenting-plan-worksheet.md   # Plan development aid
│   ├── mediation-settlement-agreement.md
│   ├── post-mediation-checklist.md   # Case closure workflow
│   └── ...                           # + 6 more templates
│
├── scenarios/                        # 25 "What do I do when..." practice scenarios
│
├── pages/                            # Plain-language step pages for parties (HTML)
│   ├── start.html                    # First screen: the six steps
│   ├── step-1.html … step-6.html     # Safety, how it works, get ready, the day, signing, after
│   ├── court-help.html               # Protection orders and accusations, for both people
│   ├── words.html                    # Words to know
│   ├── es/                           # The same pages in Spanish
│   ├── icons.html                    # SVG icons for the menu and pages
│   └── pictures/                     # SVG pictures for the steps and court help
│
├── src/                              # The page around the tools
│   ├── main.jsx                      # Opens pages and tools, without adding to browser history
│   ├── menu.jsx                      # The menu, with "You are here"
│   ├── places.js                     # Every page and tool: name, order, icon, step
│   ├── text.js                       # The words in the menu and buttons, in English and Spanish
│   └── site.css                      # Styles for the menu and pages, including print
│
├── app/                              # 20 interactive React components + utils + print CSS
│   ├── mediator-dashboard.jsx        # Dashboard: mediator practice hub
│   ├── party-welcome.jsx             # Dashboard: guided party onboarding
│   ├── parenting-plan-builder.jsx    # Mediator: 50+ provisions builder
│   ├── compliance-dashboard.jsx      # Mediator: ethics self-audit
│   ├── ce-tracker.jsx                # Mediator: training hour tracker
│   ├── clause-library.jsx            # Mediator: searchable clause templates
│   ├── intake-workflow.jsx           # Mediator: guided intake process
│   ├── session-timer.jsx             # Mediator: time tracking & billing
│   ├── agreement-generator.jsx       # Mediator: assemble draft agreements
│   ├── risk-assessment.jsx           # Mediator: DV/safety risk scoring
│   ├── case-analytics.jsx            # Mediator: practice-wide metrics
│   ├── mediation-prep.jsx            # Party: 7-step preparation wizard
│   ├── financial-disclosure.jsx      # Party: income/expenses/assets/debts
│   ├── schedule-visualizer.jsx       # Party: custody calendar visualizer
│   ├── cost-estimator.jsx            # Party: mediation cost estimator
│   ├── compliance-tracker.jsx        # Party: post-mediation agreement tracker
│   └── print-styles.css              # Print-friendly stylesheet
│
├── safety/                           # Quick exit, danger-first question, safety help (plain JS + CSS)
├── public/leave.html                 # Where Quick exit goes when JavaScript is off
│
├── docs/                             # User guides, GitHub Pages site, Word/PowerPoint
│   ├── guides/for-parties.md         # Guide for parents and spouses
│   ├── guides/for-mediators.md       # Guide for mediators
│   ├── guides/risks-and-decisions.md # Stop gates, rubrics, risk register
│   ├── guides/compliance-and-disclaimer.md # Compliance map, state check, sources
│   ├── index.html                    # Full interactive app (live demo)
│   ├── intake-questionnaire.docx     # Word template
│   ├── agreement-to-mediate.docx     # Word template
│   └── *.pptx                        # CLE presentation deck
│
├── jurisdictions/                    # State-specific modules
│   ├── TEMPLATE.md                   # Contributor template
│   ├── california/                   # California statutes & resources
│   ├── florida/                      # Florida statutes & resources
│   ├── missouri/                     # Missouri statutes & resources
│   ├── new-york/                     # New York statutes & resources
│   └── texas/                        # Texas statutes & resources
│
├── tests/                            # Unit tests (npm test)
│
└── scripts/                          # Page builder, notice check, skill zip, Airtable/CSV schema
```

---

## Using as a Claude AI Skill

This repo doubles as a Claude AI skill. Install it and Claude will automatically route mediation questions to the appropriate reference file, apply the core principles, and respect the guardrails.

Add Access to Mediation to Claude at [claude.ai](https://claude.ai) in a few clicks. It works on the Free, Pro, Max, Team and Enterprise plans.

1. **Download the install file:** [access-to-mediation.zip](https://github.com/dougdevitre/access-to-mediation/releases/download/skill-latest/access-to-mediation.zip)
2. **Don't unzip it.** Claude needs the `.zip` file just as it downloaded.
3. **Turn on code execution.** Skills need it.
   - **Free, Pro or Max:** open **Settings > Capabilities** and turn on **Code execution and file creation**.
   - **Team or Enterprise:** an organization owner opens **Organization settings > Plugins & skills**, clicks the **Policy** tab, and turns on both **Code execution and file creation** and **Skills**.
4. **Upload it:** open **Customize > Skills**, click **+**, then **+ Create skill**, then **Upload a skill**, and choose `access-to-mediation.zip`.
5. **Turn it on:** in **Customize > Skills**, switch on **access-to-mediation**. Claude will now use it for any family mediation question.

These steps come from Claude's help center: [Use Skills in Claude](https://support.claude.com/en/articles/12512180-use-skills-in-claude).
If the link 404s, the first release hasn't been published yet.

Maintainers and forks: `scripts/build-skill-zip.sh` builds the same file into `dist/`. The Skill package workflow republishes it on every change to `main` that touches the skill's files.

---

## Roadmap

We're building toward comprehensive national coverage and deeper tool integration:

- [ ] **Additional jurisdictions** — All 50 states (contributors welcome!)
- [ ] **Spanish language translation** — Tools, templates and reference guides (the step pages are in Spanish)
- [ ] **PDF export** — Generate formatted documents from the interactive tools
- [ ] **Court-connected program module** — Administrative tools for court ADR offices
- [ ] **Research citations** — Link guidance to peer-reviewed mediation research
- [ ] **Accessibility audit** — Full WCAG 2.1 AA compliance certification
- [ ] **Mobile app** — PWA version of the interactive tools
- [ ] **LMS integration** — SCORM-compatible training modules for mediation programs
- [ ] **Outcome tracking** — Case outcome analytics across mediation practices
- [ ] **Multi-mediator support** — Authentication and cloud sync for group practices

---

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines. Please read our [Code of Conduct](CODE_OF_CONDUCT.md).

We welcome contributions from mediators, attorneys, researchers, and technologists. **Priority areas:**

- **State jurisdiction modules** — Use the [template](jurisdictions/TEMPLATE.md) to add your state
- **Interactive tools and applications** — React components for mediators and parties
- **Translations** — Especially Spanish, Chinese, Vietnamese, Korean, Arabic
- **Additional scenarios** — Real situations mediators face
- **Research citations** — Evidence-based practice updates
- **Accessibility improvements** — Helping all mediators use these tools

---

## Standards Sources

- **2025 Model Standards for Family and Divorce Mediation**: [AFCC](https://www.afccnet.org) | [ACR](https://acrnet.org) | [Mediate.com](https://mediate.com/model-standards-for-family-and-divorce-mediation-2025-update/)
- **2005 Model Standards of Conduct for Mediators**: [ACR](https://acrnet.org/page/ModelS) | [ICDR/AAA](https://icdr.org) | [Mediate.com](https://mediate.com/model-standards-of-conduct/)
- **NCTDR/ICODR Online Dispute Resolution Standards (2022)**: [ICODR](https://icodr.org/standards/) | [NCTDR](https://odr.info/standards/) — Principles also appear in ISO 32122:2025 (e-commerce)
- **NCTDR/ICODR AI Guidance for Third Parties (2026)**: Guidance for applying ODR Standards to AI use in dispute resolution

---

## License

MIT License. See [LICENSE](LICENSE) for details.

The model standards referenced herein are published by AFCC, ABA, AAA, and ACR. This project provides educational commentary, implementation guidance, and practice templates — it does not reproduce the full text of the standards.

---

## Part of the Access To Initiative

This repo is part of the **Access To** open-source civic technology initiative by [CoTrackPro](https://cotrackpro.com) — free tools for justice, education, housing, health, safety, and services.

| Project | Description |
|---------|-------------|
| [Access to Justice](https://github.com/cotrackpro/access-to-justice) | Legal system navigation and court preparation |
| [Access to Safety](https://github.com/cotrackpro/access-to-safety) | Trauma-informed child safety documentation |
| [Access to Education](https://github.com/cotrackpro/access-to-education) | Special needs educational support |
| [Access to Health](https://github.com/cotrackpro/access-to-health) | Public health role-based guidance |
| [Access to Housing](https://github.com/cotrackpro/access-to-housing) | Housing access and tenant resources |
| [Access to Services](https://github.com/cotrackpro/access-to-services) | Social services navigation |
| **Access to Mediation** | **Standards-compliant family mediation tools** |
