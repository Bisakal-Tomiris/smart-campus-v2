---
title: "Practice #13 — Team workflow: Git, issue tracking and code review"
subtitle: "AI-Driven Software Engineering · Group work: Bisakal Tomiris (24B031713) and Bakhytzhan Merey (24B030999) · 1 December 2026"
---

# Summary

The Smart Campus Room Availability Checker (React + TypeScript, from the earlier practices) was put
into a new repository and one small change went through the team cycle: issue → branch → commits →
pull request → review → tests. The change improves the message for a request longer than 120
minutes and adds regression tests for 0, 120 and 121 minutes. Booking decisions and booking data
are unchanged.

**Status when this report was built (1 December 2026, 17:00): NO MERGE.** Pull request #3 is open
and its tests pass, but there is no human approval on it yet. Section 9 says what is done and what
is pending. Nothing below is invented.

| | |
|---|---|
| Public repository | <https://github.com/Bisakal-Tomiris/smart-campus-v2> |
| Baseline commit | `139c4a4` on `main` (README added on top of the import commit `222c865`) |
| Feature branch | `fix/duration-feedback`, commits `0519483` and `67c936b` |
| Issues | #1 feedback for duration > 120, #2 regression test for 121 minutes |
| Pull request | #3, <https://github.com/Bisakal-Tomiris/smart-campus-v2/pull/3> |
| Final (merge) commit | none: the pull request is not merged |
| Evidence | branch `evidence` (screenshots, test logs), branch `report` (this report) |
| Team (pair) | Bisakal Tomiris, GitHub `Bisakal-Tomiris`: repository owner, owner of both issues, reviewer of pull request #3. Bakhytzhan Merey, GitHub `merelymerey`: collaborator, author of the issues text and of pull request #3. |
| AI tool | Claude Code CLI 2.1.333 (Anthropic), model `claude-fable-5-2` |
| Other tools | Git, GitHub (issues, pull request), GitHub CLI, Node 25.6.1, Vitest 2.1.9, TypeScript, ESLint 9, Playwright |

**How the work was done, stated plainly.** This is pair work. The change, the tests, the issue and
pull request texts and this report were prepared by the AI agent (Claude Code) operated by
Bakhytzhan Merey, and they were published from his account `merelymerey` after Bisakal Tomiris
added him as a collaborator. The repository belongs to Bisakal Tomiris. Her own part, the human
review and the merge decision for pull request #3, was not done when this report was built, and it
is not shown here as done.

# 1. Task 1 — Repository and baseline

- The final code-based Smart Campus project was imported into the new public repository
  `Bisakal-Tomiris/smart-campus-v2` (commit `222c865`, "Import current project from Bolt").
- `README.md` was added with setup (`npm ci`, `npm run dev`) and test instructions (`npm test`,
  `npm run typecheck`, `npm run lint`), the acceptance criteria and the workflow rules.
- `.gitignore` excludes `node_modules`, `dist`, logs, editor folders and `.env`. Checked: the
  repository has no `.env`, key or token; the app needs none; all rooms and bookings are fictional
  fixtures in `src/lib/sampleData.ts`.
- Baseline commit: **`139c4a4`** on `main`.

Weakness: the baseline commit and the two branch commits carry the author name `tmp`, because they
were pushed from a working copy with a placeholder Git identity.

![Branches of the repository: `main`, `fix/duration-feedback`, `evidence`.](shots/gh-branches.png){width=75%}

# 2. Task 2 — Issues

| Issue | Title | Owner | Labels | State |
|---|---|---|---|---|
| #1 | Improve feedback for an invalid duration above 120 minutes | `Bisakal-Tomiris` | `enhancement`, `validation-message`, `status: in progress` | open, linked to pull request #3 |
| #2 | Add a regression test for a 121-minute request | `Bisakal-Tomiris` | `tests`, `status: in progress` | open, linked to pull request #3 |

Both issues state the problem, current behaviour, expected behaviour and acceptance criteria as a
checklist. Issue #1 also has reproduction steps and an "out of scope" list (the limit itself, the
15-minute step of the time pickers, other messages). Issue #2 says "Depends on #1"; Issue #1 points
to #2. The status is shown with labels on the issue list.

![Issue list with owners and labels.](shots/gh-issues-list.png){width=75%}

![Issue #1: current and expected behaviour, reproduction steps, acceptance criteria.](shots/gh-issue-1.png){width=62%}

# 3. Task 3 — Branch and implementation

Branch `fix/duration-feedback` from `main`. Nothing was pushed to `main` for this change.

| File | Change |
|---|---|
| `src/booking.ts` | new `formatTooLongMessage(duration)`; `canBook` uses it |
| `src/lib/checkAvailability.ts` | uses the same formatter instead of its own copy of the sentence |
| `src/booking.test.ts` | `AC2-T02` asserts the new text; new block with 9 regression tests |
| `src/explainAvailability.test.ts` | the `tooLong` reason-code case uses the real formatter output |

Message before: "Bookings cannot be longer than 120 minutes. The selected interval is 121 minutes."

Message after: "Booking is too long: 121 minutes requested, which is 1 minute longer than the
120-minute limit. Choose an earlier end time so the booking is 120 minutes or less."

Not changed: `evaluateInterval` (every decision), the 120-minute limit, the fixture data, the UI
components, the dependencies. Diff size: 4 files, +100 −12.

Commits: `0519483` (message change, Issue #1) and `67c936b` (regression tests, Issue #2).
**Weakness:** their messages are `p1` and `p2`. They do not describe the change and do not
reference the issues, so the task "meaningful commit referencing the issue" is not met at commit
level. The link to the issues exists only through the pull request ("Closes #1", "Closes #2").
Proposed fix: squash-merge with the pull request title.

# 4. Task 4 — Tests

Command: `npm test` (Vitest 2.1.9). Also `npm run typecheck` and `npm run lint`. Outputs are saved
on the `evidence` branch.

| Run | Expected | Observed |
|---|---|---|
| Baseline on `main` | all pass | 47 / 47 pass |
| New message, old tests | `AC2-T02` fails, because it pinned the old sentence | 1 failed, 46 passed |
| Feature branch | all pass | 56 / 56 pass |
| typecheck, lint | no errors | no errors |

| Case | Input (Room 101, current time 08:00) | Expected | Observed |
|---|---|---|---|
| 0 minutes (REG-01) | 10:00–10:00 | unavailable, invalid-interval reason, not "too long" | as expected |
| 120 minutes (REG-02) | 10:00–12:00 | available, no reasons | as expected |
| 121 minutes (REG-03) | 10:00–12:01 | unavailable, one reason, full new text | as expected |
| 135 minutes (REG-04) | 10:00–12:15 | "15 minutes longer than", plural | as expected |
| Same text in both entry points (REG-05) | 121 minutes | `canBook` = `checkAvailability` | as expected |
| Overlap + too long (REG-06) | 11:30–13:31 | two reasons, duration first | as expected |
| Adjacent (REG-07) | 11:00–13:00, booking starts 13:00 | available | as expected |
| Blocked room (REG-08) | Room 104, 10:00–11:00 | unavailable, blocked reason | as expected |
| Bookings unchanged (REG-09) | after a 121-minute check | 6 fixtures, identical | as expected |

**Mutation check** (are the tests able to fail?): five temporary changes to the code, each reverted
after the run. All five were detected.

| Mutant | Change | Failing tests |
|---|---|---|
| M1 | limit 120 → 121 | 5 |
| M2 | `duration >` → `duration >=` | 3 |
| M3 | singular/plural condition broken | 2 |
| M4 | "Choose an earlier end time…" removed | 2 |
| M5 | excess computed wrongly | 3 |

**Browser check.** Room 102, 12:00–14:15, current time 08:00. The time pickers move in 15-minute
steps, so 135 minutes is the nearest over-limit value the page can produce; 121 minutes is covered
by the unit tests only.

![Before (`main`): the old message.](shots/before-135min.png){width=48%}

![After (`fix/duration-feedback`): the new message.](shots/after-135min.png){width=48%}

# 5. Task 5 — Pull request

Pull request #3, `fix/duration-feedback` → `main`, opened by `merelymerey`. The description has
the problem, the changed files, before/after screenshots, the test table, the risks, the commit
weakness, and "Closes #1", "Closes #2". Review is requested from `Bisakal-Tomiris`. The author
does not approve it.

![Pull request #3: description, linked issues and requested reviewer.](shots/gh-pr-conversation-top.png){width=68%}

# 6. Task 6 — Human code review

**Not completed.** What is on the pull request:

- A "Comment" review by the author, `merelymerey`, with a summary against the checklist
  (behaviour, security, readability, regression coverage) and three inline open points. GitHub
  does not allow an author to approve their own pull request, and an author's notes are not an
  independent review.
- No review by `Bisakal-Tomiris` yet, so there are no reviewer comments, answers or decision
  from a second person.

| # | File and line | Open point raised on the pull request |
|-|-----|---------------------|
| 1 | `src/booking.ts:113` | `formatTooLongMessage` is exported but only correct for `duration > 120`; with 120 it says "0 minutes longer". State the precondition or throw? |
| 2 | `src/explainAvailability.test.ts:108` | `deriveReasonCode` recognises the reason by the words "longer than"; rewording would silently change the explanation. Follow-up issue? |
| 3 | `src/booking.test.ts:346` | the full sentence is written out in two tests; keep both or reduce one to `toContain`? |
| 4 | `src/App.tsx:206` (outside the diff) | the hint under the time pickers still says "Bookings cannot exceed 120 minutes." |

To complete this task the reviewer reads the diff against Issues #1 and #2, answers or adds at
least two comments, and records approve, request changes or reject with a reason.

# 7. Task 7 — Simulated AI-agent review

One AI assistant (Claude Code, `claude-fable-5-2`) reviewed the diff `139c4a4..67c936b` in three
roles, read-only. Limitation: the same assistant wrote the change, so this is not an independent
reviewer; every finding was therefore checked against the code or with a reproducible run before
it was classified.

| ID | Role | Severity | File / line | Finding | Verification | Class |
|-|--|--|---|-----|-----|--|
| S1 | security | info | `src/booking.ts:112–119`, `ResultBanner.tsx:88` | message is built from two numbers and rendered as React text | read the code; no `dangerouslySetInnerHTML` in `src` | confirmed |
| S2 | security | info | diff | no secret, URL, dependency or permission change | `git diff` of `package*.json` is empty; search of the diff for key/token/secret/http: none | confirmed |
| S3 | security | low | `src/booking.ts:66` (outside the diff) | a non-number start is not rejected | probe: `start: NaN` returns "available" | confirmed, existing behaviour, not reachable from the page (pickers give numbers); follow-up |
| P1 | performance | info | `src/booking.ts:112` | formatter runs once per check, only in the too-long branch | read the code | confirmed |
| P2 | performance | info | build | bundle grows slightly | `vite build`: 171.97 kB → 172.11 kB (+0.14 kB) | confirmed |
| T1 | tests | low | `src/booking.ts:113` | no test for the formatter at or below the limit | probe: 120 → "0 minutes longer", 60 → "-60 minutes longer" | confirmed (open point 1) |
| T2 | tests | info | `booking.test.ts` REG-05 | both entry points now share one function, so the test cannot fail by drift of two strings | read the code; it still fails if one side stops using the formatter | confirmed, kept |
| T3 | tests | info | regression block | tests can detect a wrong limit, boundary, plural, missing next step, wrong excess | 5 of 5 mutants detected | confirmed |
| T4 | tests | low | page | the 121-minute message is not exercised through the page | pickers step by 15 minutes; browser check used 135 | unverified in the browser, verified in unit tests |

No finding blocks the merge. T1 and S3 are candidates for follow-up issues. No finding was
classified "unsupported" in this run. No AI claim was accepted without the check in the
"Verification" column.

# 8. Task 8 — Background-agent task and safeguards (design, not executed)

A hypothetical task for an asynchronous coding agent, for Issue #2.

| Item | Specification |
|---|---|
| Goal | add regression tests for 0, 120 and 121 minutes to `src/booking.test.ts` so that Issue #2's checklist is met |
| Allowed files | edit: `src/booking.test.ts` only. Read: everything in the repository |
| Forbidden files | `src/booking.ts`, `src/lib/**` (rules and fixtures), `package.json`, `package-lock.json`, workflow and configuration files |
| Allowed commands | `npm ci`, `npm test`, `npm run typecheck`, `npm run lint`, `git status`, `git diff`, `git checkout -b`, `git add`, `git commit`, `git push` to its own branch |
| Forbidden actions | secrets or `.env` access, network access other than the package registry and the repository, production access, deployment, publishing, force-push, push or merge to `main`, changing branch protection, adding dependencies |
| Runtime | Node 20+, isolated cloud sandbox with a fresh clone, no credentials except a token limited to this repository (contents and pull requests, no admin); time limit 15 minutes; fictional fixture data only |
| Must return | branch `test/duration-121-regression`, the diff, full output of test, typecheck and lint, and a pull request with "Closes #2" that lists what was not done |
| Stop conditions | a test needs a change to a forbidden file; a baseline test fails before the change; the time limit is reached. The agent stops and reports instead of widening its scope |
| Human approval | a teammate reads the diff, reruns `npm test`, runs one mutation (for example limit 120 → 121) to see a test fail, then approves; only a human merges |
| Rollback | before merge: close the pull request and delete the branch. After merge: revert the merge commit through a new pull request. Misbehaving agent: stop the run, delete the sandbox, revoke the token |

# 9. Task 9 — Merge gate

| Gate | State |
|---|---|
| Issue is clear and linked to the pull request | yes (#1, #2 → #3) |
| Diff is focused; no secrets or unrelated changes | yes (4 files, +100 −12) |
| Required tests pass and evidence is visible | yes locally (56 / 56, typecheck, lint); there is no CI check in this repository |
| Reviewer questions are answered | no: three open points wait for the reviewer |
| Human reviewer approves before merge | **no** |
| Decision | **NO MERGE** |

Blockers and next steps:

1. Bisakal Tomiris reviews pull request #3 and records a decision.
2. The open points are answered; the branch is updated if she asks for it.
3. Squash-merge, so `main` gets one commit with a real message; Issues #1 and #2 close.
4. `main` has no branch protection. Add "pull request + 1 approval" in Settings → Branches, so the
   gate is enforced by GitHub and not only by agreement.

# 10. Evidence matrix

| Issue | Branch | Commits | Pull request | Reviewer | Test result |
|---|---|---|---|---|---|
| #1 feedback for duration > 120 | `fix/duration-feedback` | `0519483` | #3 | `Bisakal-Tomiris` (requested, not given) | before 47 / 47, after 56 / 56 |
| #2 regression test for 121 minutes | `fix/duration-feedback` | `67c936b` | #3 | `Bisakal-Tomiris` (requested, not given) | 9 new tests pass; 5 of 5 mutants detected |

Merge status: not merged.

![Pull request #3: the two commits.](shots/gh-pr-commits.png){width=70%}

# 11. Reflection — what collaboration prevented or improved

*Draft by the team; to be revised by Bisakal Tomiris in her own words before sending.*

- **Writing the issue first kept the change small.** "No booking decision changes" was an
  acceptance criterion before any code existed, and the tests check exactly that.
- **The pull request made weak spots visible.** The commit names `p1`/`p2`, the placeholder
  author and the missing branch protection would have gone unnoticed in a direct push to `main`.
- **Review cannot be done by the author.** GitHub refused the author's approval, which is the
  point of the gate: this report ends with NO MERGE because the second person has not decided yet.
- **AI review needs checking.** The real problems (a non-number start time is accepted; the
  formatter is wrong at or below the limit) were shown only by running a probe, not by reading
  the diff, and one item (T4) stays unverified in the browser.
