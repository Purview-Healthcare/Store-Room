# Store Room: test-and-fix report

## 1. What was tested

| Area | Checks |
|------|-------|
| Every screen, button and path; keyboard use; phone, tablet, laptop and wide screens; printing; speed | 70 |
| Search, highlighting, all counts and numbers, dates, data checks | 108 |
| Applications page and editor, saved data, two tabs, copying, safety | 66 |
| The Mental Health questionnaire and its Word download | 4 |
| Owner decisions: own address per screen, Back button, admin-only editing, search clearing, Gurukul Live | 6 |
| Quick start checks | 2 |
| **Total** | **256** |

Result: **256 pass, 0 fail.** The two checks that waited for the owner (Back button, WF-02 review date) now run and pass. Run with `npm test`.

Before the fixes, 198 passed and 48 failed.

## 2. Bugs found and fixed

| # | Problem | What it could cause | Seriousness |
|---|---------|--------------------|-------------|
| 1 | Search did not look inside tables within steps, step lists, "who" and "when" labels, table headings and notes | Staff search for a rule (for example "45 days") and are told it does not exist | High |
| 2 | Searching certain words (such as "amp" or "PL") broke text on the page and turned document links into plain text | Garbled text and links that stop working | High |
| 3 | Search showed stray `**` marks in results, and searching "undefined" matched every application | Confusing results | Medium |
| 4 | Search ignored an application's audience and any description edited on the page | Apps not found | Medium |
| 5 | Printing a category left out tables inside steps and step timings, and printed stray `**` marks | Printed copies missing rules | High |
| 6 | Printing the Applications page printed no applications | Empty printout | Medium |
| 7 | Most links (doors, shortcuts, sidebar, breadcrumbs, document links, stage links, search results) could not be used with the keyboard | Keyboard users cannot move around | High |
| 8 | On phones the page was wider than the screen | Page slides sideways | High |
| 9 | On phones the "Browse everything" list stayed open after choosing a document | Content hidden behind the list | High |
| 10 | Stage jumps ignored the "reduce motion" setting, and the side list marked the wrong stage | Jumps feel slow or land wrong | Medium |
| 11 | Step titles did not turn document numbers into links | Missing links | Low |
| 12 | The Applications page told admins to edit a setting that does not exist | Admins confused | Medium |
| 13 | The app editor accepted non-web links and saved them as broken "Open app" buttons | Broken links shown to staff | Medium |
| 14 | "Copy config" said "Copied" even when copying failed | Admin loses the change | Medium |
| 15 | Damaged saved app data could break the Applications page | Page stops showing apps | Medium |
| 16 | Two open tabs editing apps wiped each other's changes | Lost edits | High |
| 17 | The "Updated" date showed 27 Oct 2026 though documents changed until 24 Nov 2026 (the owner's 30 Nov upload has since set it to 30 Nov 2026) | Staff think content is old | Medium |
| 18 | The new questionnaire was not counted in the reading time, was missing parts in search and print, and printed stray `**` marks | Wrong reading time, text not found | Low |

Every fix has a check that failed before and passes after. No policy or workflow wording was changed.

## 3. Needs owner

Decided by the owner on 30 Nov 2026 and built in this pull request: Back button and own address per screen; WF-02 review date 28 Mar 2027; versions and dates raised on changed documents; Edit only for admins (`?admin=1`); search clears when a screen opens. Still open:

| # | Question | Recommended answer |
|---|----------|--------------------|
| 6 | Who decides separation after a failed PIP or Observation: the VP (WF-03, WF-05) or "Senior Management" (PL-08, WF-08)? | Use "VP Sasha" everywhere |
| 7 | Production underperformance: WF-05 and WF-09 say use the warning ladder; WF-08 and PL-08 say use the PL-08 timeline | PL-08 for missed targets, WF-05 for conduct and attendance |
| 8 | WF-05 says the supervisor sets observation length; PL-08 fixes 3 and 5 working days | Use the PL-08 durations everywhere |
| 9 | Sick leave on probation: WF-02 says one sick leave a month only with documents; PL-02 allows 1 day without records | Follow PL-02 and reword WF-02 |
| 10 | HIPAA assessment timing differs between WF-02 and WF-08 | Everyone takes it before getting patient data access (WF-02) |
| 11 | Failed assessments: WF-02 and WF-08 give different refresher lengths and next steps | Make WF-08's table the single source |
| 12 | Fresher training: WF-02 says 7 weeks, WF-08 lists only 5 | Add the 2-week scope-of-work phase to WF-08 |
| 13 | WF-01 lists the client kickoff before the internal kickoff, but says the team is briefed first | Internal kickoff first |
| 14 | WF-02 owner: header says Supervisor, table says Team Lead | Pick one |
| 15 | Abusive behaviour: PL-04 sends floor abuse straight to HR; WF-05 runs a warning ladder | Floor abuse to HR (PL-04); other disrespect via WF-05 |
| 16 | Client-data misuse: WF-05 gives an intimation first; PL-04 sends it to HR the same day | Same-day HR, as in PL-04 |
| 17 | The "report the same or next day" window: does it apply to zero-tolerance cases reported later? | No; zero-tolerance cases are exempt |
| 18 | Is client-required or permanent WFH exempt from the four grounds and the caps in PL-03? | Yes, as a separate approved track |
| 19 | Do missed WFH days count as a third kind of LWP not listed in PL-02? | Yes; mention it in PL-02 |
| 20 | WF-05 uses a 0.25 rank deduction while PL-05 says appraisal criteria are still being defined | Mark the deduction as provisional until criteria are final |
| 21 | PL-05 says "December 2026"; should it say "December of the cycle year"? | Yes, so it does not need yearly edits |
| 22 | Should an application's description be allowed to be empty? | No; keep the original description |

## 4. Suggestions (most valuable first)

1. Give each document its own web address and make the Back button work.
2. Raise version numbers and effective dates whenever a document changes, and show a "What changed" list.
3. Fix the contradictions in section 3 so each rule is written once.
4. Show the search box above the "Browse everything" button on phones.
5. Add a "Print all" button on category pages.
6. Hide application editing behind an admin switch.
7. Add a short glossary of roles (Supervisor, Team Lead, Manager, VP, Senior Management).
8. Show PL-07 and PL-08 on the bookshelf picture on the home page.

## 5. Round 2 (1 December 2026)

The owner added a lot of new content after round 1: PL-07, PL-08, the appraisal cycle, the work-from-home performance rules, the Mental Health questionnaire, sick leave of three or more days, sabbatical leave, attendance discrepancies, salary issues in WF-07, and Gurukul certification in WF-08. This round tested all of it again, plus everything the fixes in round 1 touched.

### What was tested

| Area | Checks |
|------|-------|
| Round 1 checks, re-run | 257 |
| The new content: every new section reachable, searchable, printable, counted, dated and cross-linked | 39 |
| The features added in round 1: own address per screen, Back and Forward, admin-only editing, search clearing, reading time, side rail, keyboard focus, door animation | 43 |
| **Total** | **339** |

Result: **339 pass, 0 fail.** Achieved twice in a row. Run with `npm test`.

### Bugs found and fixed

| # | Problem | What it could cause | Seriousness |
|---|---------|--------------------|-------------|
| 19 | Reading time ignored step lists and tables inside steps | A 12 minute document said 4 minutes | Low |
| 20 | At the bottom of a long document the side list marked an earlier section, never the last one | Reader loses their place | Low |
| 21 | A lower-case address such as `#pl-03` opened the home page | A pasted or typed link looks broken | Medium |
| 22 | A lower-case category address such as `#cat:policies` opened the home page | Same | Medium |
| 23 | An address with stray spaces opened the home page | A link copied from an email looks broken | Low |
| 24 | Clearing the search box showed the home page even when the address said a document | Reader thrown back to the start | Medium |
| 25 | The Back step appeared twice on some screens | Confusing | Low |
| 26 | Typing one letter in the search box jumped the page to the top | Reader loses their place while typing | Medium |
| 27 | After moving to a new screen the keyboard focus fell back to the page body | Keyboard and screen reader users had to Tab from the very top again | Medium |
| 28 | The opening door animation could hijack a click made about a second later | Reader lands on the wrong screen | High |

Every fix has a check that failed before and passes after. The documents, applications and shortcut lists were compared byte for byte against the live version afterwards: **no policy or workflow wording was changed by any fix.**

### Needs owner

32 new places were found where two documents, or two parts of one document, give different answers to the same question. They are not faults in the app, so nothing was changed. They are listed with a recommended answer for each in `docs/CONTENT_QUESTIONS.md`, ready to send to the manager. The 17 from section 3 above are still open too.

Two are worth deciding first:

1. A pay problem must be raised within 3 days under PL-02 and within 30 days under WF-07. Staff will follow whichever they read first.
2. WF-07 tells staff to refer to a SOT, and nothing in the app says what a SOT is.
