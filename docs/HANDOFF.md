# Store Room: session handoff

Last updated: 30 Nov 2026. Check this note against the real files before relying on it.

## 1. The goal
Keep Purview Store Room (one page, `index.html`) accurate and working: the official workflows (WF-01 to WF-09), policies (PL-01 to PL-08) and the applications directory. The owner sends policy changes in plain words or Word files; they are written into the right document and published.

## 2. Current state
- `main` is live at v7.2 (30 Nov 2026): includes the WF-01 Mental Health questionnaire and both PL-03 work-from-home rules.
- Pull request #13 (`claude/qa-test-fix-round`) is open, not merged. It holds 18 bug fixes, 256 automatic checks (all pass), and the owner's approved decisions:
  - each screen has its own address (`#PL-03`, `#cat:policy`), Back and Forward work;
  - search box clears when a screen opens;
  - Edit on application cards only with `?admin=1` in the address;
  - WF-02 review date 28 Mar 2027; versions and dates raised on PL-02, PL-04, PL-05, WF-04, WF-05, WF-08; store v7.3;
  - Purview Gurukul marked Live.
- Merging #13 needs the owner's clear "merge it".

## 3. Active files
- `index.html`: the whole app. Data: `SOPS` (documents), `APPS`, `SITUATIONS`. Text formatting goes through `fmt()` (screen) and `pfmt()` (print); search through `searchHits()`.
- `tests/`: `npm test` runs every `*.test.js` in Chromium. `tests/lib.js` is the kit.
- `docs/TEST_PLAN.md`, `docs/QA_REPORT.md`: plan, bug list, owner questions.

## 4. Changes made (this project)
PL-07 Personal Laptop Policy; PL-08 Performance Improvement; appraisal cycle and eligibility (PL-05); leave, sick-leave records and bereavement (PL-02, PL-03); complaints, privacy, off-hours conversations (WF-04); alcohol and drug possession (PL-04); WFH criteria, monitoring, same-day requests, permanent WFH, three-day rule (PL-03); Purview Gurukul in applications; questionnaire in WF-01.

## 5. What failed and why
- **Uploading a whole `index.html` to GitHub wipes newer work.** It happened twice (Gurukul lost in October; a 30 Nov upload was based on a 27 Oct copy). Always merge an uploaded copy onto current `main` (three-way merge against the commit it was based on); never replace the file.
- **GitHub pushes were refused (403)** when the connected account had read-only access. Fix: give the account write access to the repository, then reconnect.
- **Smooth scrolling made stage-jump checks unreliable**; jumps are instant when reduced motion is on.
- A check that edits Gurukul to "Live" stopped proving anything once Live became the default: test edits must differ from defaults.

## 6. Next step
1. Get the owner's "merge it" for #13, merge, confirm the live site.
2. Ask the owner or manager to settle the 18 contradictions between documents listed in `docs/QA_REPORT.md` section 3, then write the agreed wording into the documents.
3. For every later policy change: edit current `main`, raise that document's version and effective date, run `npm test`, open a pull request.
