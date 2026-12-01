# Third-Party Notices

This project incorporates components from the following third-party projects.

## Direct dependencies

See `web/package.json` and `go.mod` for the full list of dependencies and their
licenses. All direct dependencies are used as libraries and are not modified
unless noted below.

## Modified dependencies

### vditor (to be removed in Phase 1)

- Source: https://github.com/Vanessa219/vditor
- License: MIT
- Modification: `web/scripts/patch-vditor-task.mjs` applies a runtime patch to
  fix a case-sensitive node name comparison bug in the task list handler.
  This patch will be removed when vditor is replaced by TipTap in Phase 1.

## Code references

The syntax colors in `web/assets/css/markdown-code.css` use the GitHub and
GitHub Dark themes distributed with [highlight.js](https://github.com/highlightjs/highlight.js),
licensed under BSD-3-Clause.
