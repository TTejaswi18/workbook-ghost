# .kiro

Project configuration for the Kiro editor and agent. It is tracked in git on purpose.

## specs/

Planning documents for the features, one folder each:

- `workbook-ghost/` — the original requirements, design and task list for the two apps and the shared engine.
- `story-flow/` — the page-by-page haunted story, the Vowkeeper, the gate, the Ghost Score and the later UI, storage-list, restructure and documentation tasks. Its `tasks.md` is the running task list.
- `halloween-ui/` — requirements for the Halloween look and feel.

## steering/

Rules the agent follows in this project:

- `workbook-ghost.md` — code style, folder rules, localStorage keys, tests, running locally, build and design preservation.
- `story-flow.md` — what the story pages are and the rules for the story UI.
- `vowkeeper.md` — what a vow is, how it is detected and how it behaves.

## hooks/

- `core-test-on-save.json` — when a file in `shared/` is saved, asks the agent to run `npm run test:all`.

## design-reference/

- `story-preview.html` — the visual reference for the story pages. Read it before any UI work.

## Secrets

Do not put secrets, tokens, passwords or machine-specific credentials in this folder.
