# Quota wait prototype

A pull request review that a usage limit refuses waits and starts again without a
person. The design, its sources and the test plan are in
`melodic-software/control-hub#288`, section "Waiting and starting again". The
refusals here are simulated. Remove this directory, its workflows, its test and
its environments once the design runs in `ci-workflows`. `on-quota-wait.yml` is the
earlier version of the check; it stays only until its 24-hour timer has ended.

| Part | Holds |
| --- | --- |
| [`settings.json`](settings.json) | Every number and name. Nothing else repeats one |
| [`decide.mjs`](decide.mjs) | The rules, without access to GitHub or a clock |
| [`status.mjs`](status.mjs) | The text of the commit status, which is the only stored state |
| [`run.mjs`](run.mjs) | The steps of a review and of a check |
| [`github.mjs`](github.mjs) | Every call to GitHub |
| [`reviewers.mjs`](reviewers.mjs) | One entry for each reviewer; `settings.json` chooses |
| [`environments.mjs`](environments.mjs) | Compares the timers in GitHub with the settings; `--apply` sets them |

## How it works

A review writes only its commit status and has no right to start a workflow. The
check, `on-quota-check.yml`, does the rest. In the real version an hourly job
starts it; here a manual start takes the place of that job. Each check reads the
commit statuses and then does the first of these that fits:

| The check finds | It does |
| --- | --- |
| A result of a review that started after the last refusal | Starts the others, `reviewsAtOnce` at a time, lowest number first |
| The reset has passed and no review runs | Starts one test review in the same run |
| Only waiting reviews, and the reset is ahead | Sets the longest of `timerMinutes` that fits. A timer that already sleeps until that time stays |
| Nothing waits and nothing runs | Cancels a timer that still sleeps |

- **Looking again:** No event tells the check that a review has ended. While one
  runs, the check sets a timer and looks again after `recheckMinutes`, whose last
  value repeats. The time since the review started gives the number of the look.
  A wait without a timer of its own length consists of shorter timers. These
  looks also cover a review that a commit started, if a check meets one.
- **No result:** After `recheckMaxMinutes` a review without a result counts as
  waiting again. It starts again only when no other review runs, and after those
  that have not been tried.
- **New refusal:** It stops the others, and its time counts.
- **Closed pull requests:** A result still counts after its pull request is
  closed, as long as that is one of the 100 closed pull requests that changed last.

## Start by hand

First create the timers: `npm run quota-wait:environments -- <owner/repo> --apply`.
GitHub creates a missing environment without a timer, so the check compares each
environment with the settings and fails before it changes anything.

A start of `on-quota-check.yml` without inputs checks now and is always safe. After
you replace a login, set `test-now`: the check then starts one test review before
the reset, unless a review already runs. `timer` and `until` are for the check
itself.

Starting the reviews is a step of its own. In the real version only this step
gets a token that may start workflows, for one repository.

## Simulated reviewer

The simulated reviewer reads the file and branch that `settings.json` names:
`{"limited": true, "resetsAt": "2026-12-31T12:00:00Z"}`. Without `resetsAt`, the
reset time is unknown.
