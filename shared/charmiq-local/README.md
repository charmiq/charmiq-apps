# charmiq-local — the local-dev bridge harness

*Run a `window.charmiq` app in a plain browser, outside the Platform.*

A CharmIQ Application normally only runs inside the Platform iframe, where the host injects `window.charmiq` (OAuth, `appState`, `appContent`, `fetch`, …). This harness is a stand-in for that bridge so you can build an app locally and open it in a browser while you iterate.

It is a **dev aid only**. It installs *only* when no real bridge is present and bails the instant one is, so it can never affect a Platform build.


## Use it

Build your app with the harness injected, then open the result:

```sh
# from platform/packages/cloud-functions
npm run build-app -- <path-to-app> --harness --output /tmp/app.html
open /tmp/app.html          # or serve /tmp over http://localhost (see below)
```

`--harness` bundles [`install.ts`](./install.ts) to an IIFE and inlines it ahead of your app, so `window.charmiq` exists before your code runs. Nothing in your app changes — it uses `window.charmiq` exactly as it does in the Platform.

`<path-to-app>` is a folder holding a `manifest.json`, or a document holding an inline Application (`<iframe-app>` → `<app-source>`, such as `mobile/tick-list/README.md`). A document's page is its source exactly as the document holds it: the Platform builds no inline source, so neither does the CLI (`--typecheck` and `--debug` take a folder). The harness is found two folders above the app's folder, or above the document's own folder.

To film it instead (screenshots after each command call, with each call's result):

```sh
# from platform/packages/cloud-functions
npm run film-app -- <path-to-app> --out film --content <app-content-name>=<file> --step '<command> {json args}'
```

A document's film starts from the app-contents and app-state the document holds, as a copy of the document does; `--content` replaces the app-content of its name and `--state` the app-state. A step that starts with `@` does what a person does (`@tap`, `@drag`, `@key`, `@type`, `@tilt`, `@wait`), reads the page (`@eval`) or asks for strips of the frames painted while later steps run (`@strip`); `--touch` makes the page a phone's.

To use it instead, on this machine or on a phone:

```sh
# from platform/packages/cloud-functions
npm run serve-app -- <path-to-app>              # http://localhost:3444
npm run serve-app:lan-https -- <path-to-app>    # https://<this machine's LAN address>:3444
```

Each request builds the app again, so a reload shows the latest save. The page starts from the document's data once and keeps what it writes in that browser; `/?fresh` starts over from the document. Its errors and console warnings are printed by the server, since a phone shows no console.


## What it stands in for

| Surface | Local behavior |
|----|----|
| `appState` / `appContent` | Backed by `localStorage` — survives a reload. `appContent` holds named app-contents and resolves selectors (`[name='x']`, `[id='x']`, `[n]`, none for the first) and change events (each app-content's `id` and `name`, `deleted` on removal), snapshots, guarded and tagged writes and the `edits$()` stream a live editor follows, as the Platform does |
| `fetch` | The real `window.fetch` (fine for CORS-friendly APIs like Google's) |
| `oauth.listAuth` / `getValidAuth` / `revokeAuth` | A paste-an-access-token flow (below), with the same `listAuth` / `getValidAuth({ connectionKey })` shape as the real bridge |
| `advertise` / `discover` / `exportCommands` | An in-page registry (one page, so siblings see each other) |
| `page` | An ordinary browser tab's: `setTopColor`, `setAppBadge`, `clearAppBadge` and `launchQueue` do nothing, and `notifications` are `unavailable` (a send is refused). `setScreenAwake` keeps this page's own screen awake. `motion$` follows the real device, with no consent to ask: the harness's page is no frame, so the browser reports to it directly (on a phone, `serve-app:lan-https` serves the page over HTTPS; in a film, `@tilt` sets how the device is held) |
| `mcp`, `generation` | Throw a clear "not available in the local harness" error |

### OAuth locally

The Platform's OAuth broker is server-side and cannot exist in a plain browser, so the harness asks you to paste an **access token**:

1. Open Google's [OAuth Playground](https://developers.google.com/oauthplayground/), select the scope your app needs (e.g. `https://www.googleapis.com/auth/gmail.readonly`), authorize, and exchange for an access token.
2. When the app calls `getValidAuth`, the harness pops a prompt — paste the token.
3. The harness calls the provider's userinfo endpoint to fill in the account's email, name, and avatar, mirroring what the Platform returns. `prompt: 'select_account'` prompts again so you can add a second account.

Pasted tokens expire (~1h); re-add the account when it does. For a real in-browser OAuth flow (Google Identity Services token client), see the TODO in [`charmiq-local.ts`](./charmiq-local.ts) — it needs your own OAuth client id and your local origin added to its authorized origins.


## `file://` vs `localhost`

Opening the built HTML directly (`file://`) works, but browsers treat each `file://` document as a unique origin, which restricts `localStorage` and logs origin warnings. For a smoother loop, serve the output over HTTP:

```sh
cd /tmp && python3 -m http.server 8000   # then open http://localhost:8000/app.html
```
