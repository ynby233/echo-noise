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

### @nuxt/ui 2.21.1 (temporary typecheck patch)

- Source: https://github.com/nuxt/ui
- License: MIT
- `npm run typecheck` applies `web/scripts/patch-nuxt-ui-table.mjs` to remove
  a TypeScript annotation from the JavaScript template expression in `Table.vue`.
  Remove this patch when upgrading to Nuxt UI v4 in Phase 1.

## Code references

No third-party code has been directly copied into this repository at this time.
This file will be updated when any such code is introduced.
