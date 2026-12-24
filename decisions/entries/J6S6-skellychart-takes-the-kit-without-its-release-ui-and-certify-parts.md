# J6S6 — skellychart takes the kit without its release, UI and certify parts

**Status:** accepted, 2026-12-23 (user). The entry stays accepted: it gives the reasons for `skip` in
`kit.toml`, and no other document does.

## Decision

1. This repository uses the agents and ADR kit of freemocap/project. `skip` in `kit.toml` lists the
   units that it does not take.
2. **Release units: not taken.** The workflow `deploy-pages.yml` publishes each merge to `main` and
   steps the patch version. [`AGENTS.md`](../../AGENTS.md#versions-and-releases) gives the rules.
3. **UI style units: not taken.** The page is plain HTML with one stylesheet.
4. **Certify and file format units: not taken.** The app has no cameras, no self-test and no file of a
   skellyspecs format.
5. **Python.** `pyproject.toml` holds only the packages of the doc checks. The app does not use it.
6. **Push.** The user lets an agent push each branch except `main` without a question.
   [`AGENTS.md`](../../AGENTS.md#6-git-rules) gives the rule.
7. **The print-shop plan.** Its decisions are in [ADR-530V](530V-printed-chart-links-keep-their-meaning.md),
   [ADR-4A51](4A51-print-shop-makes-one-rigid-board-at-a-standard-size.md) and
   [ADR-V8P7](V8P7-print-shop-pdf-is-cmyk-vector-with-no-fonts.md). Its research is in
   [`research/print-shop-boards.md`](../../research/print-shop-boards.md). Git keeps the old plan in its
   history.

## Reason

- The user, in words, on 2026-12-23: "Adopt the kit, but you can push without asking in this repo".
- The release process of the kit refuses a repository outside the freemocap organization, and needs a
  change note for each visible change. This repository is in the account of the user, and each merge is
  a release.
- The UI style check needs a token file and a folder of shared components. The app has none.
- A small `pyproject.toml` lets each `uv run` command of the kit text work with no local change.

## Consequences

- `uv sync` removes OpenCV from `.venv`. The scripts `scripts/opencv-dict-sync.*` install it again.
