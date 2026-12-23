# Retweet Viewer

Paste a link to a post on X / Twitter and see every profile that reposted it, with their stats and latest media.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | App at http://localhost:3000 |
| `npm run storybook` | Storybook at http://localhost:6006 |
| `npm run build` / `npm run build-storybook` | Production builds |
| `npm test` / `npm run test:run` | Vitest, watching / once |
| `npm run test:e2e` | Playwright end-to-end tests (starts its own server) |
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
    socialdata.ts                   SocialData source (retweeters), cached with ttl-cache.ts
    get-source.ts                   server only: picks SocialData or the mock
    client.ts                       what the UI calls: httpClient, createMockClient
    mock/data.ts                    deterministic fake profiles and media
```

## Data

Retweeters come from [SocialData](https://docs.socialdata.tools) (`GET /twitter/tweets/:id/retweeted_by`). Set the key in `.env.local`:

```sh
cp .env.example .env.local   # then fill in SOCIALDATA_API_KEY
```

The post link is checked in the browser before it is sent, and again by `/api/retweeters`, which returns `{ error: code }` with these statuses:

| Error | Status | When |
| --- | --- | --- |
| `invalid_url` | 400 | Not a link to a post on x.com / twitter.com (the API isn't called) |
| `post_not_found` | 404 | SocialData has no such post (deleted, or a protected account) |
| `no_retweets` | 404 | The post has no retweets |
| `not_enough_retweets` | 422 | Fewer than 5 retweets |
| `rate_limited` | 429 | SocialData is rate limiting us |
| `unknown` | 500 | Anything else, such as a bad key or no credit (logged on the server) |

**Paging.** SocialData returns many users per call; the app sends them 9 at a time (`PROFILE_PAGE_SIZE`). Each "load more" serves the next 9 from the cached SocialData page, and only calls SocialData again once that page runs out. The cursor sent to the browser records both the SocialData page and the position in it.

**Caching.** Each SocialData response is kept in memory for an hour, keyed by post id and page cursor, so the same post (in any link form) costs one call per page. Concurrent requests for the same page share one call; failed calls aren't cached. The cache lives in the server process: it is lost on restart and not shared between instances. Tune it in `src/lib/socialdata.ts`.

Profile media isn't wired to SocialData yet: real profiles show no media.

**Without a key**, `npm run dev` and the tests use a **mock source** (`src/lib/source.ts`), and production returns `unknown` rather than fake data. In the mock, any post link returns 14–40 fake retweeters, and these status ids show the error states:

| Post link | Result |
| --- | --- |
| `x.com/any/status/1` | No retweets yet |
| `x.com/any/status/2` | Not enough retweets (needs 5) |
| `x.com/any/status/3` | Too many requests |

## Logging

Server code logs with [pino](https://getpino.io) through `createLogger(scope)` in [src/lib/logger.ts](src/lib/logger.ts):

```ts
const log = createLogger("socialdata");
log.debug({ status: 200, users: 100, ms: 812 }, "response");
log.error({ err }, "lookup failed"); // an Error under `err` gets its type, message and stack
```

`npm run dev` prints readable lines (pino-pretty); production writes one JSON object per line for a log service:

```
17:18:02.913 DEBUG: [socialdata] response {"requestId":"5c1e…","status":200,"users":100,"next_cursor":"DAACCgACGc…","ms":812}
```
```json
{"level":"debug","time":"2026-12-22T17:18:02.913Z","scope":"socialdata","requestId":"5c1e…","status":200,"users":100,"ms":812,"msg":"response"}
```

- **Settings** (in `.env.local`, read at startup): `LOG_LEVEL` = `trace`, `debug`, `info` (default), `warn`, `error`, `fatal` or `silent`; `LOG_FORMAT` = `pretty` or `json` (default: pretty in development, JSON otherwise).
- **Request ids.** Each `/api` request gets an id, from a safe `x-request-id` header or a new UUID. It is on every log line for that request (via AsyncLocalStorage, [src/lib/request-context.ts](src/lib/request-context.ts)) and sent back in the `x-request-id` response header, so a request in the browser's network tab can be found in the logs.
- **Secrets.** `apiKey` and `authorization` fields are redacted by pino. Don't log the key or user data anyway; cursors are shortened with `short()`.
- **Tests** run with `LOG_LEVEL=silent`. To check what is logged, `captureLogs()` from [src/test/logs.ts](src/test/logs.ts) collects the JSON lines.

## Tests

The Husky pre-commit hook runs the unit tests (`npm run test:run`) and then the end-to-end tests (`npm run test:e2e`); a failing test blocks the commit. Tests never call SocialData: `vitest.config.mts` blanks the key and the API tests stub `fetch`.


Vitest with React Testing Library in jsdom. Tests sit next to the code they cover (`*.test.ts(x)`): the `lib` helpers, both API routes (including `/api/retweeters` against a stubbed SocialData: validation, error mapping, caching), the hooks, and every component, up to whole flows in `RetweetersApp.test.tsx`.

jsdom lacks some browser APIs, so [src/test/setup.ts](src/test/setup.ts) supplies stand-ins for `<dialog>` open/close, video play/pause, `matchMedia` and `scrollTo`. [src/test/intersection-observer.ts](src/test/intersection-observer.ts) replaces `IntersectionObserver`: call `scrollIntoView(element)` to make an infinite-scroll sentinel load the next page.

The setup targets Node 22 (jsdom 29). The newest jsdom needs Node 24.15+.

### End-to-end (Playwright)

[e2e/retweeters.spec.ts](e2e/retweeters.spec.ts) drives the real app in Chromium, at desktop and phone sizes: invalid links, each error state, results and infinite scroll, a retweeter's media and its paging, the image and video viewers, and "Find retweeters of this post" from each.

- **Setup**, once per machine: `npx playwright install chromium`.
- **Server.** [playwright.config.ts](playwright.config.ts) starts `next dev` on port 3100 with `SOCIALDATA_API_KEY` blanked, so it uses the mock source and never the paid API. It builds into `.next-e2e` (`NEXT_DIST_DIR`), because Next won't run two dev servers on one build folder: this lets the tests run while `npm run dev` is open.
- **Expectations** come from the same mock code ([e2e/helpers.ts](e2e/helpers.ts)), so changing the mock data doesn't break the tests.
- On a failure, `npx playwright show-trace test-results/<test>/trace.zip` replays it.

## Storybook

Storybook uses `@storybook/nextjs-vite`, with Tailwind through `@tailwindcss/vite` (the app itself uses the Turbopack loader). Stories get data from `createMockClient`, so they need no server. `Pages/RetweetersApp` covers the whole page in each state, at desktop and phone widths; a few stories have `play` interaction tests.
