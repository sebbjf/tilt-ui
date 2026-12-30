---
name: tilt-ui
description: Add loading, error and undo states to a React app with Tilt UI components. Use when building a button, form, list, upload, chart or dashboard that talks to a server, when the user mentions Tilt UI, or when asked to audit an app for actions that fail silently, can be sent twice or cannot be undone.
---

# Tilt UI

React components for actions that can wait, fail or be undone. The shadcn CLI copies their source into the project.

Needs React, Tailwind CSS 4 and a `components.json` (`npx shadcn@latest init`).

```bash
npx shadcn@latest add https://tilt.sebastianjf.com/r/<name>.json
```

The full list, one line each: https://tilt.sebastianjf.com/llms.txt

## Which component

| The project has | Use |
| --- | --- |
| A button that sends a request | `action-button` |
| Delete or another action that cannot be undone | `hold-button`, or `confirm-dialog` if it needs explaining |
| Send, publish or another action worth a second thought | `undo-button` |
| Removing or archiving rows | `undo-list` |
| Acting on many rows at once | `bulk-list`, `data-table` |
| A switch that saves | `optimistic-switch`, `nest-switch` |
| Likes and reactions | `reaction-bar` |
| Text that saves itself | `autosave-field`, `inline-edit` |
| A form with a Save button | `save-bar` |
| A name or address that must be free | `availability-input` |
| A one-time code | `code-input` |
| Search or pick from a server | `search-box`, `multi-select`, `command-menu` |
| Uploads | `file-queue`, `prompt-box` |
| Paging or infinite scroll | `load-more` |
| Drag to reorder | `sortable-list`, `board-view` |
| Chat or comments | `message-thread`, `activity-feed` |
| A side effect with nowhere to report | `toaster` |
| Going offline | `connection-status` |
| Several steps run in a row | `task-steps` |
| Numbers and charts from a server | `metric-card`, `trend-chart`, `bar-list`, `ring-chart` |

## Adding one

1. Install it, then read the file in `components/ui`. Its props are typed there: do not guess them.
2. Pass the project's real request. It must throw or reject on failure, and `fetch` does not do that on a 404 or 500.
3. Keep the project's own tokens and copy. All user-facing text is a prop.
4. Run the project's typecheck or build.

## Audit

When asked to audit, or to find what is missing:

1. Find every place the UI changes something on a server: `onClick`, `onSubmit`, `onChange`, form actions, mutations, `fetch` and client calls.
2. For each, answer from the code, not from the names:
   - **Waits:** does it show it is working, and block a second send?
   - **Fails:** is the error caught and shown, or retried? Is an optimistic change rolled back? Is what the person typed kept?
   - **Undone:** can a destructive action be taken back, or does it ask first?
3. Report one row per action with a problem: file and line, what happens now, the component that fixes it. Worst first: lost data, then silent failures, then double sends. Leave out actions that are fine.
4. Ask which rows to fix. Then fix them as in **Adding one**, one action at a time.

Not every action needs a component. If the project already handles a case well, say so and leave it. A background save that retries by itself needs no visible error.
