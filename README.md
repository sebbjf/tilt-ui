<div align="center">

<img src="public/favicon.svg" width="64" alt="">

# Tilt UI

**React components for actions that can wait, fail or be undone.**

[![License: MIT](https://img.shields.io/badge/license-MIT-a98bff)](LICENSE)
![React 19](https://img.shields.io/badge/React-19-4cc2ff)
![Tailwind CSS 4](https://img.shields.io/badge/Tailwind_CSS-4-14e38f)
![shadcn CLI](https://img.shields.io/badge/install-shadcn_CLI-222222)

[**tilt.sebastianjf.com**](https://tilt.sebastianjf.com)

<img src=".github/cover.png" alt="Three Tilt UI components: an undo list, a prompt box and a photo folder">

</div>

A save button also has to show that it is saving, say when it failed and let you try again. Tilt UI components come with those states built in. The command copies their source into your project, so you can edit it.

## Quick start

You need Node 20.19 or newer.

```bash
git clone https://github.com/sebbjf/tilt-ui.git
cd tilt-ui
npm install
npm run dev
```

Open http://localhost:5173 to try every component. Each demo has **Works**, **Slow** and **Fails** tabs, so you can see how it behaves when the server misbehaves.

## Add a component to your project

Your project needs React, Tailwind CSS 4 and [shadcn](https://ui.shadcn.com/docs/installation). Then run:

```bash
npx shadcn@latest add https://tilt.sebastianjf.com/r/undo-list.json
```

Use `all.json` to install all of them. Then import it:

```tsx
import { UndoList } from '@/components/ui/undo-list'

<UndoList label="Inbox" defaultItems={messages} onCommit={(ids) => archive(ids)} />
```

## For agents

```bash
npx skills add sebbjf/tilt-ui
```

The [skill](skills/tilt-ui/SKILL.md) tells your agent which component fits each action. Ask it to audit your app and it lists the actions that fail silently, can be sent twice or cannot be undone.

For the shadcn MCP server, add the registry to `components.json`:

```json
"registries": {
  "@tilt": "https://tilt.sebastianjf.com/r/{name}.json"
}
```

## What's inside

| Group     | For example                                |
| --------- | ------------------------------------------ |
| Actions   | Action button, Hold button, Undo button    |
| Forms     | Autosave field, File queue, Prompt box     |
| Lists     | Undo list, Load more, Photo folder         |
| Feedback  | Confirm dialog, Toaster, Connection status |
| Charts    | Metric card, Trend chart, Uptime bar       |
| Dashboard | Data table, Command menu, Side sheet       |

Every component has its own page with a live demo, the code, its props and the keys it responds to, if any.

The repo also includes a full dashboard made from these components, at `/dashboard`.

## Contributing

| Path                      | What it holds                                                     |
| ------------------------- | ----------------------------------------------------------------- |
| `src/components/ui/`      | The components                                                    |
| `src/docs/<name>.tsx`     | Each component's page: group, text, code, demo, props and examples |
| `src/catalog.tsx`         | Collects those pages. `featured` picks the ones on the home page  |
| `src/dashboard-app.tsx`   | The example dashboard                                             |
| `src/fake-server.ts`      | Stands in for a server in the demos                               |
| `scripts/registry.mjs`    | Writes `public/r/*.json`, the files the shadcn command downloads  |
| `scripts/prerender.mjs`   | Writes each page as HTML, with its title, sitemap and `llms.txt`. Set `SITE_URL` if you host a fork |

To add a component, create it in `src/components/ui/` and describe it in `src/docs/` under the same name. It then shows up across the site by itself, and TypeScript checks the documented props against the real ones.

Two rules keep the components consistent:

- Show an error only when the person can do something about it. Background saves retry once first (`src/hooks/quiet-retry.ts`).
- Demos work by default. Failure is something you switch on.

Before opening a pull request, run:

```bash
npm run lint
npm run build
```

## License

[MIT](LICENSE)
