# Contributing

Thanks for your interest in contributing to Workbook Ghost.

## Before you start

- Check existing issues and pull requests for related work.
- For a significant change, open an issue first to discuss the approach.
- Run `npm install` once. Node.js is only needed for the tests and the build.

## Changes

- Keep changes focused and preserve existing application behavior.
- **Design preservation:** the layouts, colours, typography, spacing, ghosts, animations, interactions and behaviour of both apps must not change unless the change is the point of the pull request. Verify refactors with the tests and by comparing screenshots before and after.
- Never rename existing localStorage keys. They follow `wbg_{appId}_{sessionId}_{suffix}`.
- Apps import only from `shared/index.js`. Only `shared/story-ui/` may touch the DOM inside `shared/`.
- Include or update documentation when behavior or setup changes.

## Checks to run

| Command | Purpose |
| --- | --- |
| `npm run test:all` | Unit and property-based tests for `shared/`, `weekly-log/` and `handover-pack/`. Run this after any change in `shared/`. |
| `npm run test:weekly-log` | Shared tests plus Weekly Log tests. |
| `npm run test:handover-pack` | Shared tests plus Handover Pack tests. |
| `npm run test:e2e` | Playwright end-to-end tests. Some currently fail for known reasons listed in `docs/PROJECT_STATUS.md`. |
| `node scripts/contrast-check.mjs` | Colour contrast check of the theme. |
| `npm run build:dist` | Builds `dist/` and `dist.zip`. |
| `npm run build:pages` | Builds `dist/` and refreshes `docs/` for GitHub Pages. |

To try the apps, serve the project root with `npx serve .` or `python -m http.server 8080` (they do not work from `file://`).

## Pull requests

Describe the problem and the change, note any relevant issue, and include the checks you ran. Do not include credentials, secrets, or private data in commits.
