# Retweet Viewer

Paste a link to a post on X / Twitter and see every profile that reposted it, with their stats and latest media.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | App at http://localhost:3000 |
| `npm run storybook` | Storybook at http://localhost:6006 |
| `npm run build` / `npm run build-storybook` | Production builds |
| `npm test` / `npm run test:run` | Vitest, watching / once |
| `npm run lint` / `npm run typecheck` | ESLint (with Storybook rules) / TypeScript |

## Layout

```
src/
  app/
    page.tsx                        the single page
    api/retweeters/route.ts         GET ?url=&cursor=  → profiles, one page at a time
    api/profiles/[handle]/media/    GET ?cursor=       → a profile's media
  components/                       UI, each with a *.stories.tsx beside it
    RetweetersApp.tsx               client container: search, results, dialogs
  hooks/                            usePager (cursor pagination), useLoadMoreOnVisible
  lib/
    source.ts                       data source interface + mock implementation
    client.ts                       what the UI calls: httpClient, createMockClient
    mock/data.ts                    deterministic fake profiles and media
```

## Data

Data comes from a **mock source** for now (`src/lib/source.ts`). Any post link returns 14–40 fake retweeters. These status ids show the error states:

| Post link | Result |
| --- | --- |
| `x.com/any/status/1` | No retweets yet |
| `x.com/any/status/2` | Not enough retweets (needs 5) |
| `x.com/any/status/3` | Too many requests |

To use real data, implement `RetweetersSource` and return it from `getSource()`. Avatars and media from `pbs.twimg.com` / `video.twimg.com` are already allowed in `next.config.ts`.

## Tests

Vitest with React Testing Library in jsdom. Tests sit next to the code they cover (`*.test.ts(x)`): the `lib` helpers, both API routes, the hooks, and every component, up to whole flows in `RetweetersApp.test.tsx`.

jsdom lacks some browser APIs, so [src/test/setup.ts](src/test/setup.ts) supplies stand-ins for `<dialog>` open/close, video play/pause, `matchMedia` and `scrollTo`. [src/test/intersection-observer.ts](src/test/intersection-observer.ts) replaces `IntersectionObserver`: call `scrollIntoView(element)` to make an infinite-scroll sentinel load the next page.

The setup targets Node 22 (jsdom 29). The newest jsdom needs Node 24.15+.

## Storybook

Storybook uses `@storybook/nextjs-vite`, with Tailwind through `@tailwindcss/vite` (the app itself uses the Turbopack loader). Stories get data from `createMockClient`, so they need no server. `Pages/RetweetersApp` covers the whole page in each state, at desktop and phone widths; a few stories have `play` interaction tests.
