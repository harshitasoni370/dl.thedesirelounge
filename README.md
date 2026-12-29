# The desire Lounge

Vite + React SPA for The desire Lounge. All application API requests are managed by Redux Toolkit async thunks. There is no local `api/` proxy folder.

## API architecture 

Each feature has a Redux slice under `src/store/slices/`:

- `qrContextSlice.js`
- `gamesSlice.js`
- `customMomentsSlice.js`
- `celebrationPackagesSlice.js`
- `membershipSlice.js`
- `reservationSlice.js`
- `menuSlice.js`

The slices own loading, success, error, duplicate-request guards, and reservation submission state. Feature API helpers in `src/utils/` normalize responses and use the shared client in `src/utils/apiClient.js`. Website, QR, waiter, and feature APIs share `VITE_API_BASE_URL`. Production builds call that API directly; local development proxies `/api/` and `/waiter-api/` to the same configured base. Wi-Fi settings use a separate same-origin `/wifi-api/` proxy because that API does not allow browser cross-origin requests.

`src/App.jsx` coordinates routes and venue layout; page module effects live in `src/hooks/`, shared URL and reservation helpers in `src/utils/appHelpers.js`, and the QR call-waiter action in `src/components/CallWaiterFab.jsx`.

## Development

```bash
npm install
cp .env.example .env
npm run dev
```

All .NET API requests and uploaded-image URLs use `VITE_API_BASE_URL`; image URLs use its origin. Change only this variable when switching between UAT and production. The production value is:

```env
VITE_API_BASE_URL=https://restaurents-api.cylsys.com/api
```

For UAT, point that variable at the UAT API before starting the app or building it.

When `QR/checkDevice` returns `isReturning: true`, the Free Wi-Fi page shows a QR code. Scanning it opens sample Wi-Fi credentials; configure `VITE_WIFI_DEMO_QR_BASE_URL` when local QR scans need a LAN or public URL instead of localhost.

## Build and preview

```bash
npm run build
npm run preview
```

`npm run build` only builds the static app. It does not start a background server or require a local API folder.

For a Node static server:

```bash
npm run build
npm run serve
```

The server serves `dist/`, provides SPA fallback, and proxies only Wi-Fi requests. Other API requests use the base URL selected at build time.

## Deployment

Vercel uses `npm run build` and serves the generated `dist/` directory. The packaged Node server and IIS proxy only Wi-Fi requests; the API selected by `VITE_API_BASE_URL` must allow the deployed website origin through CORS. Set `VITE_API_BASE_URL` in the build environment for UAT or production; no hosting rewrite needs a separate .NET API URL.

Create a release archive with:

```bash
npm run package
```

## Environment variables

- `VITE_API_BASE_URL`: upstream API base URL, including `/api`.
- All Website, QR, waiter, and feature API requests use `VITE_API_BASE_URL`; uploaded-image URLs use its origin.
- `VITE_WEBSITE_DOMAIN`: domain used to resolve tenant/company context on localhost; the example config points to the UAT tenant. Live deployments always use the current hostname so multiple domains can share the same build.
- Build environment is derived from `VITE_API_BASE_URL` (`uat` host means UAT; otherwise production), so API and website/app navigation environments stay aligned. Local previews use `VITE_WEBSITE_DOMAIN` for a public website fallback instead of linking back to localhost.
- `VITE_MENU_APP_URL`, `VITE_WEBSITE_URL`, `VITE_CATEGORIES_URL`: optional external links.
- Website API `domainsJson` entries for `APP` and `WEBSITE` determine navigation destinations. Entries are matched to the current website's domain, and a production host is preferred when the API returns both UAT and production variants. Configured menu/website URLs remain fallbacks.
- Dashboard module cards and sections reflect only active modules returned by `Modules/GetHeadreModules`; static cards omitted by the API are hidden, and empty sections (including social sections) are hidden. `MAIN_SECTION` modules are placed into the existing Discover & Dine, Celebrate & Connect, and Entertainment & Services groups; each other active header (including newly added headers and `DINING`) keeps its own section and uses the same dashboard card styling. `ORDER_ONLINE` retains its dedicated partner layout; headers whose name or code identifies social/connect content use the dedicated social layout, even when their label differs from `STAY_CONNECTED`. For returned modules, provided URLs and logos/icons take precedence; matching static cards retain their link or logo when that field is missing. Boolean `isActive`, `bolIsActive`, or `active` fields (and boolean `status`) control visibility; inactive modules are hidden. Modules in `PRIMARY_NAVIGATION` without a URL use an internal page built from their ID and type and retain the current QR/session query context. Fixed built-in links remain available.
- Header modules refresh automatically every 15 seconds on any app route with company and branch context, including direct visits and QR scans, and immediately when the page regains focus or becomes visible; these requests bypass the browser cache.
- Unchanged header-module responses leave the rendered DOM untouched. When changed data alters page height, the current scroll position is restored, and users already at the bottom stay at the bottom.
- PlayStation and Board Games cards are loaded from `CardModule/GetCardModule`, using active `Playstation` and `Board Games` header modules to resolve their module IDs. Keep each card's active status and display order accurate in the admin panel.
- Game-page copy, instructions, rules, and the featured/game-of-the-week footer panels are currently static page content; making those admin-editable needs a page-content API keyed by page and section, with content, links, active status, and display order.
