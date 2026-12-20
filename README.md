[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg)](LICENSE.md)

# Grocery Frontend

Responsive web UI of the Grocery List Manager. It is plain JavaScript (ES modules) with
[Bootstrap 5](https://getbootstrap.com/) from a CDN, with no framework and no build step.
The browser talks only to:

- the **SSO service** (`/auth/login`) to log in through Authentik;
- the **Grocery Orchestrator** (`/api/v1/...`) for everything else, sending the token as
  `Authorization: Bearer`.

## How the login works

1. *Log in* opens `SSO_URL/auth/login`, which redirects to Authentik.
2. After the login the SSO service redirects to `FRONTEND_URL#access_token=...`.
3. `js/main.js` reads the token from the hash, keeps it in `sessionStorage` and removes it
   from the URL.
4. The token is reused on every page until it expires; then, or when the orchestrator answers
   401, the user is sent back to the login.
5. *Log out* drops only the app token. The login page then offers two choices:
   - **Continue as &lt;user&gt;**: the Authentik session is still open, so the login needs no
     password;
   - **Use another account**: opens `SSO_URL/auth/logout`, which ends the Authentik session and
     comes back here; the next login asks for the credentials, so anyone can log in.

For this to work, the SSO service needs `FRONTEND_URL` set to this app's address:
`https://grolim-server/grolim/` in `grocery-deploy`.

## The list page

- The add bar accepts several items at once, separated by commas, semicolons or new lines.
  While typing, it suggests products used before (`GET /api/v1/favorites`), most used first
  (recent adds count more), skipping those already in the list. Names starting with the typed
  text come before names with a later word starting with it.
- Each item has a dropdown with the 8 departments (`GET /api/v1/departments`), to set or fix
  its category by hand.
- *Sort into departments* calls the orchestrator's categorize. While it runs the button shows a
  spinner ("Sorting…") and ignores further clicks; items added, removed or changed meanwhile
  keep the user's version.

## Linking Telegram

The bot token (`TELEGRAM_BOT_TOKEN`) is a server secret, set once in `grocery-deploy/.env`; users
never see it. Each user links their own **chat id** instead. If they press *Share on Telegram*
before linking, the orchestrator answers `409` and a pop-up asks them to press **Start** in the bot
and paste the number the bot sends back. The chat id is saved in their profile
(`PUT /api/v1/me/telegram`) and the list is sent right away. The *Settings* page in the navbar
shows the linked chat and lets them change or unlink it.

## Deleting the account

*Settings → Delete account* first asks **"Are you sure?"**; nothing is sent before the user
confirms. Then the orchestrator deletes the app data (`DELETE /api/v1/me`: lists, items,
favorites, Telegram link), the page forgets the token, and the browser goes to the SSO service
(`/auth/delete-account`), which opens Authentik's page to delete the login as well. Authentik asks
for its own confirmation, then comes back to the login page.

## Install as an app

The site is an installable web app (PWA): `manifest.webmanifest` gives its name, icons and
colours, and `sw.js` (a service worker) keeps a copy of the app's own files. Chrome, Edge and
Android show an **Install app** button in the header (`js/pwa.js`); on Safari use
*Share → Add to Home Screen* (iOS) or *File → Add to Dock* (macOS). Installing needs HTTPS, or
`localhost`. The icons in `icons/` and `favicon.ico` come from the logo; the "maskable" icons
fill the whole square, because Android crops launcher icons to its own shape.

## Structure

| File | Role |
|---|---|
| `index.html` | Page shell: navbar, alert box, `#app` container |
| `js/main.js` | Router (`#/`, `#/lists/:id`, `#/settings`) and handling of the login callback |
| `js/auth.js` | Token: read from the hash, store, expiry, logout |
| `js/api.js` | `fetch` wrapper and one function per orchestrator endpoint |
| `js/lists.js` | Lists page and list detail (items, categorize, share on Telegram) |
| `js/settings.js` | Settings page: linked Telegram chat (change, unlink) and account deletion |
| `js/telegramLink.js` | *Link Telegram* pop-up (markup in `index.html`) |
| `js/dialog.js` | The app's own confirm and text pop-up, instead of `confirm()` and `prompt()` |
| `js/ui.js` | `escapeHtml`, alerts, spinner |
| `js/pwa.js` | Registers the service worker and shows the *Install app* button |
| `sw.js` | Service worker: stores the app's own files |
| `manifest.webmanifest` | Name, icons and colours of the installed app |
| `js/config.js` | Service addresses (rewritten when the container starts) |

Each page follows one pattern. The data lives in a variable, `render()` redraws the page from
it, and a single listener on `#app` handles the `data-action` buttons. User text always goes
through `escapeHtml()` before it reaches `innerHTML`.

## Run locally

To try a change in the full stack, with `grocery-deploy` already running and checked out beside
this folder, build the image with the name the stack uses and recreate the container:

```
docker build -t ghcr.io/sdegrocerylistmanager/grocery-frontend:latest .
cd ../grocery-deploy
docker compose up -d grocery-frontend      # then reload https://grolim-server/grolim/
```

To go back to the published image: `docker compose pull grocery-frontend`, then the same `up -d`.

To serve only the folder, without Docker:

```
npm start            # python3 -m http.server 8000 -> http://localhost:8000
```

In this case `js/config.js` points to `localhost:8004` (orchestrator) and `localhost:8002` (SSO).
`grocery-deploy` does not publish those ports: run the two services on the host too, with
`FRONTEND_URL=http://localhost:8000/` for the SSO service. Without them only the login page works.

## Tests

```
npm test             # node --test, no dependencies
```

## Docker

```
docker build -t grocery-frontend .
docker run -p 8000:8000 -e ORCHESTRATOR_URL=http://localhost:8004 -e SSO_URL=http://localhost:8002 grocery-frontend
```

| Variable | Default | Meaning |
|---|---|---|
| `ORCHESTRATOR_URL` | `http://localhost:8004` | Orchestrator, as the **browser** reaches it |
| `SSO_URL` | `http://localhost:8002` | SSO service, as the **browser** reaches it |
| `TELEGRAM_BOT_USERNAME` | empty | Optional. Username of the bot, so the Telegram pop-up can show an *Open the bot* link (`t.me/...`) |

The two URLs are browser-facing addresses, so they never use Docker service names.
`grocery-deploy` sets `https://grolim-server/orchestrator/` and `https://grolim-server/sso`. When
`ORCHESTRATOR_URL` has a path, keep the trailing `/`: it is also the page's CSP `connect-src`, and
without it the browser blocks the API calls.
`GET /health` answers `{"status":"ok"}`.

CI runs the tests and, on `master`, publishes `ghcr.io/sdegrocerylistmanager/grocery-frontend`.

## Authors
- Palmieri Filippo @FilizZPalm
- Radice Lorenzo @radix54

## License
Copyright (C) 2026  Palmieri Filippo, Radice Lorenzo

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU General Public License as published by
the Free Software Foundation, either version 3 of the License, or
(at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
GNU General Public License for more details.

You should have received a copy of the GNU General Public License
along with this program.  If not, see <http://www.gnu.org/licenses/>.
