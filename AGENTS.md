# Repository Instructions

<!-- kit:writing-rules -->
All new and changed documentation must use ASD-STE100 Simplified Technical English.
This rule applies to `AGENTS.md`, skills, decision entries and templates.
Use short sentences. Use active voice. Use one instruction per sentence.
Use "must" for a requirement.
Keep technical names, field names, values, formulas, code and YAML unchanged.
The STE rule gives the words of a text. The skill `writing-for-agents` gives the structure of a text
for an agent. Use the two together.
The STE rule does not apply to an imported skill. Its text stays as its source wrote it.
<!-- /kit -->

## 1. Purpose

skellychart is a static web app in TypeScript, built with Vite. It makes ChArUco calibration charts
for FreeMoCap: a user prints the chart at home on one or more sheets, or sends a print-ready PDF of
one rigid board to a print shop. The QR code of a chart opens the app with the settings of that chart.
[`README.md`](README.md) tells how to build and check it.

| Path | Role |
|---|---|
| `AGENTS.md` | The root instructions file for coding agents |
| `CLAUDE.md` | Imports this file. It has no other content. |
| `decisions/` | Decision log ([`README.md`](decisions/README.md)) |
| `src/` | The app: `charuco/` draws the board, `print/` makes the sheets and the link, `ui/` is the page |
| `scripts/` | The checks of the app that `npm run build` runs, and the generators of its tables |
| `tools/` | The doc checks, the kit sync, the release tool and the skill tools. Their tests are in `tools/tests/`. |
| `pyproject.toml`, `uv.lock` | The Python packages of the doc checks. The app does not use Python. |
| `kit.toml` | The values of this repository for the tools, and the kit commit that it took ([section 4](#4-project-rules)) |
| `plans/` | A local working folder. Git ignores it. |
| `CITATIONS.md`, `references.bib` | The form of a citation, and the sources of a published or decided thing ([section 5](#5-decision-log)) |
| `research/` | The research notes and their sources. A module: its `AGENTS.md` holds the rules of a note. Its log is in `research/decisions/`. |

## 2. Skills

<!-- kit:skills -->
Load the skill that matches the task.
If your agent does not support skills, read the file `.agents/skills/<skill>/SKILL.md`.
The rules in this file also apply.
Edit and add skills only in `.agents/skills/`.
Claude Code reads `.claude/skills`, a local link to that folder, or a generated copy on Windows.
Run `uv run python tools/link_skills.py` once in each clone and each worktree to make it. The hook
`skills-link` then updates it.
An imported skill comes from another repository. Its folder has an `UPSTREAM.toml` that names the
source. [`.agents/skills/README.md`](.agents/skills/README.md) gives the source of each skill.
Do not edit an imported skill. `tools/upstream_skills.py check` fails when its text is not the
upstream text. Send a fix to the source. Then take the new release with
`uv run python tools/upstream_skills.py update <name>`.
Before you add or change a skill, an `AGENTS.md` or a `CLAUDE.md`, load the skill `writing-for-agents`.
<!-- /kit -->

| Skill | Use it to |
|---|---|
| [`commit-files`](.agents/skills/commit-files/SKILL.md) | Make a commit, or add a recording, a camera frame, an image or another large file |
| [`change-decision-log`](.agents/skills/change-decision-log/SKILL.md) | Add a decision entry, change a status, absorb or supersede an entry, or move a row of a log |
| [`kit-or-local`](.agents/skills/kit-or-local/SKILL.md) | Change a text of the kit or of the certify contract, or decide whether a rule stays local or goes to the kit as a request |
| [`lanes-and-worktrees`](.agents/skills/lanes-and-worktrees/SKILL.md) | Give work to lanes or sub-agents, review or merge it, or make or remove a worktree |
| [`writing-for-agents`](.agents/skills/writing-for-agents/SKILL.md) | Write or review a skill, an `AGENTS.md` or a `CLAUDE.md` |

## 3. Install and Test

Run `npm ci` for the app and `uv sync` for the doc checks.
Then run `uv run pre-commit install` once in the clone ([section 8](#8-private-data)).
It installs the pre-commit hooks, the commit-msg hook, the pre-push hook and the hooks that run after a checkout and a merge.
Run it again in each clone after `.pre-commit-config.yaml` changes.
Use `npm run` for a command of the app, and `uv run` for a command of `tools/`.
Do not depend on an activated virtual environment.

Run `npm run build`. It runs the checks of the app first.
Run `npm run check:all` when you change the print-shop PDF, and before a release. It needs Chrome.
Run `uv run pytest tools/tests` to run the doc checks.
These checks must pass.
The doc checks test the decision log, the relative links, the private-data rule, the camera-media
rule, the line ends, the citations and the kit text.
Report each new test failure to the user.
Fix the failures of one root cause in one PR.

<!-- kit:tests -->
### Tests

A test never sends a request to the port of a real service on the machine.
A test harness blocks each network request by default.
It allows only a server that the test started on a port that the system chose.
A blocked request fails the test.
<!-- /kit -->

## 4. Project Rules

A printed chart cannot change. Keep each old QR link working: never give a new meaning to a field, a
paper code or a print-shop size code. Only append ([ADR-530V](decisions/entries/530V-printed-chart-links-keep-their-meaning.md)).
Do not run `npm run check:home-golden -- --update` for an accidental change. Update the file only when
the home charts must change, and tell the user which part of the print changed.
Do not edit a generated file: `src/print/glyphOutlines.generated.ts` comes from
`npm run generate:glyphs`, and `src/skelly-charuco/dict4x4_250_rot0.ts` comes from OpenCV.
For the print-shop mode, read [ADR-4A51](decisions/entries/4A51-print-shop-makes-one-rigid-board-at-a-standard-size.md) and [ADR-V8P7](decisions/entries/V8P7-print-shop-pdf-is-cmyk-vector-with-no-fonts.md) first.
Change only the code that your task needs.

<!-- kit:kit-text -->
Some text of this repository comes from the agents and ADR kit of freemocap/project. This is each
file and each block that `kit.toml` lists in `[kit.hashes]`. A block is the text between the lines
`<!-- kit:<name> -->` and `<!-- /kit -->`. Do not delete the marker lines.
`uv run pytest tools/tests` runs `tools/kit_sync.py check`. It fails when such a text is not the
kit text.
To change such a text, add a decision entry, change the text, and run
`uv run python tools/kit_sync.py propose`. It writes the change into a local checkout of the kit:
the workspace folder above this repository, or the path in `kit` of `kit.toml`.
Ask the user before you run `propose`, unless the task names that kit change.
The kit change then needs its own PR to freemocap/project. Its commit subject cites the entry of
this repository.
To take a newer kit, run `uv run python tools/kit_sync.py pull`. It takes the newest kit release.
Name the kit version and the kit commit in the commit that takes it, for example
`Take kit version 1.2.0.`
<!-- /kit -->

<!-- kit:line-ends -->
Each text file uses LF line ends, on each system. The kit block of `.gitattributes` makes git
write LF, also when `core.autocrlf` is set. Do not change that block.
`tools/check_line_ends.py` fails a commit and CI when the index holds a CRLF line end.
To repair the index, run `git add --renormalize .` and commit the result by itself.
<!-- /kit -->

## 5. Decision Log

<!-- kit:decision-log -->
Read [`decisions/README.md`](decisions/README.md) before you change the code, the CI or these instructions.
For a task in a module with a log, also read the `decisions/README.md` of that module. The
`AGENTS.md` of the module links to its log.
Each contributor keeps their own list of open work, outside this repository.
Before you change the code, the CI, read the items of your user that apply. A skill or a personal
instruction of the user tells where the list is. Load that skill first. When there is none, go on.
When you find work that you will not do now, add it to that list. When there is no list, tell the user.
Add no to-do item to a tracked file.
An `open-work.md` that holds items is not moved yet. Read it too, and keep its items until the user
moves them.
An entry goes in the log of a module only when each file that its Decision section names or
changes is in that module.
All other entries go in the root log, also each case that you cannot decide.
A new module log needs the approval of the user. The PR that adds it also adds its folder to
`module_logs` in the table `[check_decision_log]` of `kit.toml`.
Each log has a `README.md` with an Active table and a Proposed table, an `evidence.md` with the
Evidence table, a `historical.md` and its entry files in `entries/`. The Rules and `template.md` are only in the root log.
All logs have one ID space. Do not add a module name to an ID.
When the scope of a module entry grows to more than one module, a new root entry supersedes it.
A tool is code that a test, a hook, a CI job, a skill or a workflow step runs, or code that writes a
tracked file. It is in the root `tools/`, also when only one module uses it. The one exception is a
tool that imports the product: it is in the product package. A tool has tests.
No file in `tools/` imports the product, also in a repo that skips `doc-checks.yml`.
The doc checks in CI install only the dev group.
`tools/tests/test_tools_import_no_product.py` checks this rule.
A script made the evidence for an entry or did its one-off job, and the entry names it. It is in
`scripts/` of the log that holds the entry. Its own tests, if any, are in `scripts/tests/`.
A script does not change after its entry is decided. When a step starts to run it, move it to
`tools/`, or to the product package when it imports the product, and add a test.
The [Rules](decisions/README.md#rules) of the index give the rules for reading a log.
Before you add or change an entry, a status or a row of a table, load the skill
[`change-decision-log`](.agents/skills/change-decision-log/SKILL.md). It gives the allowed edits, the status changes and
the other rules for a change that no tool checks. `tools/check_decision_log.py` checks the tables, the IDs and the
limits.
Add one entry for each new decision or measurement.
Get its ID from `uv run python tools/check_decision_log.py --new`.
End each commit subject that adds or changes an entry with `(ADR-<ID>)`.
Cite each entry as a Markdown link with `ADR-<ID>` as the link text, in upper case, for example
[ADR-0001](decisions/entries/0001-decision-log-agents-md-and-private-data.md).
This rule applies to each text that you write: a tracked file, a plan, a PR body and a reply to the
user. In a reply or a plan, the path is relative to the repository root or to the file.
A commit message cannot hold a working link. In the commit body, write `ADR-<ID>` with no link.
Cite an entry of another repository with the repository name and `ADR-<ID>`. Also link it with a
full-SHA permalink when the entry is on the default branch of that repository
(see the [Rules](.agents/skills/change-decision-log/SKILL.md#rules)).
<!-- /kit -->

<!-- kit:sources -->
Cite each source in the form of its kind:

- An external document, for example a paper, a vendor page, a docs page, a README, a licence or a
  model card: a citation marker and an entry in a bibliography file.
  [`CITATIONS.md`](CITATIONS.md) gives the form of a marker and of an entry.
- A measurement: the decision entry that holds it.
- Code: a permalink that pins a full commit SHA.

Keep the evidence of a measurement in this form:

- Track the script that made the measurement in `scripts/` of the log of its entry, in the commit
  of the entry. Remove private data from the script first. Do not decide an entry on a script that
  git does not track.
- Do not track the raw output of a run, for example logs, arrays and dumps. Keep it outside git.
  Delete it when the entry is decided.
- Write the numbers that the entry uses in the entry, or in a file in `evidence/` of its log. Give
  the tool and its version, the command, the number of runs and the spread.
- When a run cannot be made again, for example because the hardware or the data is gone, say so in
  the entry. Then a small summary file in `evidence/` replaces a new run.
- Do not change a decided entry that says that its script was not kept. Before a new decision uses
  its numbers, make the run again with a tracked script, in a new entry.

`references.bib` in the repository root and each decision log outside `research/` hold only the
source of a published or decided thing.
When the repository has a `research/` module, these rules also apply:

- Research-only work goes in `research/`: its note, and its sources in `research/references.bib`.
- Only a file under `research/` cites an entry of `research/references.bib`.
- A key is in one of the two bibliography files only.
- When the work of a research note is decided, move its sources to `references.bib` in the commit
  of the decision entry. Keep each key.
- `research/` is a module. Its `AGENTS.md` gives the rules of a research note. Its decision log is
  in `research/decisions/`.

`uv run pytest tools/tests` checks the markers and the bibliography files.
<!-- /kit -->

## 6. Git Rules

<!-- kit:plans-folder -->
- `plans/` is a local working folder. Git ignores it. Do not commit it. Do not cite or link to
  `plans/`, or cite the content of a plan
  ([ADR-0001](decisions/entries/0001-decision-log-agents-md-and-private-data.md)).
  <!-- /kit -->
  <!-- kit:push-and-attribution -->
- In the `repos/` folder of the freemocap/project workspace, the workspace `AGENTS.md` also applies.
  Where the two differ, its rules win for git actions, worktrees, branch names, commit messages and
  the skill folder.
- Make or delete a branch, and merge, only with the word of the user. One message can name a list.
- Do not push to a git remote without the approval of the user. One approval for a PR covers its
  push, its draft PR and its description.
- Ask the user before any other action that is visible outside this machine, for example a PR
  comment, a later change to a PR description, a change of a draft PR to ready, a release or a
  published image. A force-push is a new push. It needs its own approval.
- Do not add AI attribution, for example a `Co-Authored-By:` trailer, to a commit or a PR. This
  rule overrides a default of a tool or a harness that adds attribution.
  <!-- /kit -->
- The user gave a standing approval on 2026-12-23 for each push to a branch of this repository
  ([ADR-J6S6](decisions/entries/J6S6-skellychart-takes-the-kit-without-its-release-ui-and-certify-parts.md)). Do not ask before such a push. This rule replaces the push rule above. A push or a merge to
  `main` publishes the site, so it still needs the word of the user. A PR and a force-push also need it.
- Open each PR against `main`.
- Put one kind of change in each PR: code, docs or CI.

### Versions and releases

- A merge to `main` publishes the site. The workflow `deploy-pages.yml` builds and deploys it.
- The workflow bumps the patch version when the push did not change the version in `package.json`.
  To choose the version, run `npm version <version> --no-git-tag-version` and commit the result.
- A change of a printed label, the printed layout or the meaning of the QR link needs a new major
  version. Change `CHARUCO_PRINT_LABEL_SPEC_VERSION` in `src/print/constants.ts` in the same commit
  ([ADR-530V](decisions/entries/530V-printed-chart-links-keep-their-meaning.md)).
- Do not write `[skip ci]`, `[ci skip]`, `[no ci]`, `[skip actions]` or `[actions skip]` in a PR
  title or a merge message. GitHub then does not publish the merge.

## 7. Tool Calls

<!-- kit:tool-calls -->
Before a tool call that needs user permission, write a one-line summary of the call.
The summary must tell what the call does and what it changes.
Write the summary in the message text, not only in the tool description.
<!-- /kit -->

## 8. Private Data

<!-- kit:private-data -->
This repository is public, or it can become public. Git history is permanent
([ADR-0001](decisions/entries/0001-decision-log-agents-md-and-private-data.md)).
Do not write these in a tracked file, a commit message or a PR body:

- a credential, a token, a password or a private key;
- an absolute path in a user folder;
- a hostname or a user name in prose;
- an email address that is not on the allowlist of `tools/check_private_data.py` and `kit.toml`;
- a private URL or a private IP address;
- a raw dump of `env`, `pip list`, `nvidia-smi` or `docker inspect`.

- Use paths relative to the repository, for example `../freemocap/`.
- Give a measurement as a summary with its tool and its version.
- A report field or a test fake can contain a hostname.
- Text from `plans/` must obey these rules before it goes into a tracked file.
- To also block a hostname or a user name, put it in `.private-terms` in the repository root. Git
  ignores that file. Do not commit it.
- If you find private data in a tracked file, remove it with a redaction edit. Then tell the user,
  because git history keeps the data. Also revoke a leaked credential.
- The pre-commit hook runs `gitleaks`, `tools/check_private_data.py` and
  `tools/check_camera_media.py` on the files of the commit. CI runs `gitleaks` on each push and PR.
  `uv run pytest tools/tests` and CI run `tools/check_private_data.py` on each file of the
  repository. `.gitleaks.toml` holds the reviewed false positives.
- The commit-msg hook warns about AI attribution. If you are an AI agent and you see
  this warning, tell the user.
- Turn on secret scanning and push protection for a private repository on the day that it becomes
  public.

Do not commit a camera recording (video or audio) or a camera frame (a still image or a raw frame
from a camera), except a golden reference file. These files are large, and they can contain private
information. Load the [`commit-files`](.agents/skills/commit-files/SKILL.md) skill before each
commit. It gives the rules for camera media.
<!-- /kit -->
