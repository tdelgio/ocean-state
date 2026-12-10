# Ocean State

Real-time Maui ocean conditions for people on the water.

**Live Ocean State, not forecasts.** Buoy, airport, and tide-gauge readings are shown as observations. Hourly grids, coastal waters text, surf outlooks, tide and current predictions, and ocean-model currents are shown separately as forecasts or models. A forecast is not labeled as what the ocean is doing now.

Ocean State is an independent presentation of public data. It is not an official NOAA service. Sources can be delayed or missing. It does not replace official warnings or a decision made on site.

## Features

The app is a Next.js site. `/` and `/live` redirect to `/home?shore=north`.

| Route | What it shows |
| --- | --- |
| `/home?shore=north\|south\|west` | Live view for that shore: wind, sea state (wave height, period, and spectral bump vs groundswell when the buoy file parses), tide, and surface current when a value is available. Active NWS alerts sit above the cards. The open page refreshes every 5 minutes. |
| `/forecast?region=north\|south\|east\|west` | Forecast timeline for that region, plus a surf outlook. These blocks are model and official-forecast products, not live observations. |
| `/channels?channel=pailolo\|kaiwi\|alenuihaha\|offshore-waters` | Inter-island channels (Pailolo, Kaiwi, Alenuihaha) and an offshore-buoy table. Wind and seas come from the coastal waters forecast; currents come from a model or a current prediction. |
| `/harbors?harbor=kahului-harbor\|maalaea-harbor\|lahaina-harbor` | Harbor wind for Kahului, Maalaea, and Lahaina, plus marine alerts. Vessel schedules are not ingested; the page links out to [Hawaii PortCall](https://hawaii.portcall.com/). |
| `/shores?shore=north\|south\|west` | Shore layout of the same snapshot. `/coastlines`, `/downwind`, and `/routes` redirect here. |
| `/status` | Data health for the sources in the current snapshot (live, stale, missing, or mock). |
| `/boats`, `/fishing` | Redirect to `/channels`. |

Also in the UI: light and dark theme, a web-app manifest, and an install prompt. There is no camera feed in the code.

## Data sources

Pages load one snapshot from `getOceanIntelligence` in `src/lib/ocean/index.ts`. The default route is Maliko / North Shore (`51205`, tide station `1615680`). The in-memory snapshot is reused for 5 minutes. While a page is open, the client calls `router.refresh()` every 5 minutes. Cache times below are the Next.js `revalidate` windows in code, not the upstream publish schedule.

| Source | Endpoint | What the app uses | App cache |
| --- | --- | --- | --- |
| NOAA NDBC realtime | `https://www.ndbc.noaa.gov/data/realtime2/{id}.txt` | Wind, gust, wave height, dominant period, wave direction, water temperature. Stations requested: **51205** Pauwela (north), **51213** Lanai offshore (south and west), **51201** Waimea Bay swell proxy, **51001** open ocean NW, **51000** northern Hawaii, **51002** southwest Hawaii, **51004** southeast Hawaii, **KLIH1** Kahului Harbor wind. | 10 min |
| NOAA NDBC spectrum | `https://www.ndbc.noaa.gov/data/realtime2/{id}.data_spec` | Splits spectral density into 4–9 s bump energy and 10 s+ groundswell. If the spectrum file fails, the app falls back to the dominant period on the standard row. | 10 min |
| NOAA NDBC latest obs / station page | `https://www.ndbc.noaa.gov/data/latest_obs/{id}.txt`, `station_page.php` | Wind fallback when the realtime row has no wind. Latest-obs cache is 5 min; the station page is 10 min. | 5–10 min |
| NOAA CO-OPS | `https://api.tidesandcurrents.noaa.gov/api/prod/datagetter` | **1615680** Kahului: latest water level plus high/low tide predictions. **TPT2797** Kihei / Maalaea Bay and **TPT2799** Lahaina: subordinate tide predictions, offset from 1615680 when the station itself returns nothing. **HAI1121_28** Alalakeiki and **HAI1119_29** Auau: current predictions. The default route does not set a live current-meter station. | Water level and tide predictions are uncached (`no-store`). Current predictions: 15 min. |
| NOAA CO-OPS metadata | `https://api.tidesandcurrents.noaa.gov/mdapi/prod/webapi/stations/{id}.json` | Station name. | 24 h |
| NOAA CO-OPS tide fallbacks | `opendap.co-ops.nos.noaa.gov` high/low plain service, and `coastwatch.pfeg.noaa.gov/erddap/tabledap/nosCoopsWLTP60.json` | Extra tide-prediction requests when the datagetter prediction call is empty. | Uncached |
| NWS API | `https://api.weather.gov/points/{lat},{lon}` and `/gridpoints/{office}/{x},{y}/forecast/hourly` | Hourly wind, gust, precipitation chance, and sky cover for Maliko, Kihei, the east point, and Lahaina. Also the coastal-wind and harbor-wind proxies (Kanaha fallback, Kihei, Lahaina, Maalaea, Mala Ramp, Lahaina Harbor). | Point lookup: 24 h. Hourly grid: 15 min. |
| NWS alerts | `https://api.weather.gov/alerts/active?zone=…` | Active alerts for the point’s forecast zone and county, plus marine zones PHZ116–PHZ121. | 5 min |
| NWS Honolulu Coastal Waters Forecast (CWF) | `forecast.weather.gov` product `CWF` / `HFO` | Zone text for PHZ117 Maui windward, PHZ118 leeward, PHZ119 Maalaea Bay, PHZ120 Pailolo, PHZ116 Kaiwi, PHZ121 Alenuihaha. Parsed for wind, seas, short-period energy, and weather. | 15 min |
| NWS Honolulu Marine Forecast Matrix (MFM) | `forecast.weather.gov` product `MFM` / `HFO` | Forecast wind at DD FAD, Opana Point. This is a forecast row, not a buoy observation. | 15 min |
| Aviation Weather METAR | `https://aviationweather.gov/api/data/metar?ids=PHOG&format=json` | Observed wind at Kahului Airport, used first for the Kanaha coastal profile. If it is not live, the Kanaha card uses the NWS hourly grid instead and keeps that label. | 5 min |
| PacIOOS ROMS | `https://pae-paha.pacioos.hawaii.edu/erddap/griddap/roms_hiig.csv` | Modeled surface current (`u`, `v`) at Maliko / North Shore, Pailolo, Kaiwi, and Alenuihaha. Labeled as a model. | 15 min |
| Hawaii Weather Today surf | `https://www.hawaiiweathertoday.com/surfing/` | Preferred surf outlook (briefing and Maui spots when the page parses). | 30 min, with a 2.5 s deadline |
| NWS Honolulu surf zone forecast (SRF) | `forecast.weather.gov` product `SRF` / `HFO` | Fallback surf outlook by shore when Hawaii Weather Today does not return in time. | 30 min, with a 2.5 s deadline |

Coastal and harbor wind lists are also cached in memory for 5 minutes.

`src/lib/sources/` still contains fetch helpers that no page calls: Windytron, HIMB FADS HTML, and a second copy of NDBC, CO-OPS, NWS, CWF, SRF, and PacIOOS requests. `src/lib/report/generateMauiReport.ts` builds a mock report and is not imported by a route. Station `51WH0` is named in that older catalog only; the live snapshot does not request it.

## Tech stack

From `package.json`:

- Next.js 16.4.6 and React 19.2.4
- TypeScript 5
- Tailwind CSS 4, `tw-animate-css`, and shadcn-style utilities (`class-variance-authority`, `clsx`, `tailwind-merge`, Radix UI)
- `lucide-react`, `@phosphor-icons/react`, and `framer-motion`
- ESLint 9 with `eslint-config-next`
- License: AGPL-3.0-or-later

## Run locally

`package.json` has no `engines` field and the repo has no `.nvmrc`. `netlify.toml` pins Node `20.18.1`. Use a current Node 20 release (20.9 or newer; 20.18.1 matches that pin).

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

Public NOAA, NWS, METAR, and PacIOOS requests need no keys. Web Push uses the empty names in `.env.example`. See below. Do not commit a filled `.env` file.

Other scripts:

```bash
npm run build   # next build --webpack
npm run start   # next start
npm run lint    # eslint
```

## Project structure

```text
src/app/                 routes listed above, plus layout, manifest, and icons
src/components/ocean/    shell, navigation, live and forecast views, data health
src/lib/ocean/           snapshot loader and the clients the pages use
src/lib/sources/         older fetch helpers; only nws-hourly is used by src/lib/ocean
src/lib/report/          unused mock report composer
vercel.json              Vercel install and build commands
netlify.toml             alternate Netlify build; Node 20.18.1
```

## Web Push

The only interface addition is the footer button **Activar notificaciones**. It stays hidden when the browser has no Push API or when `NEXT_PUBLIC_VAPID_PUBLIC_KEY` was missing at build time.

`public/sw.js` shows a notification from the push payload (`title`, `body`, `url`) and focuses or opens that url on click. Subscriptions are stored in Upstash Redis when `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` (or `KV_REST_API_URL` and `KV_REST_API_TOKEN`) are set. Otherwise the process keeps them in memory and logs a warning. That memory does not survive another Vercel instance or a cold start.

Vercel no longer sells KV as its own product. To persist subscriptions, add the free Upstash Redis integration by hand:

1. Open the Vercel project, then **Storage** or **Integrations**, and add **Upstash Redis** (Marketplace).
2. Create a free database and connect it to this project.
3. Confirm the project receives `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`, or the `KV_REST_API_*` aliases. Do not paste those values into git.

Generate a VAPID pair locally. Do not commit the output:

```bash
npx web-push generate-vapid-keys
```

In Vercel, open **Project Settings → Environment Variables** and set:

- `VAPID_PUBLIC_KEY` and `NEXT_PUBLIC_VAPID_PUBLIC_KEY` to the same public key
- `VAPID_PRIVATE_KEY`
- `VAPID_SUBJECT` as a `mailto:` address
- `PUSH_SEND_SECRET` for manual test sends
- `CRON_SECRET` so Vercel can call the daily route

Redeploy after saving them. `NEXT_PUBLIC_VAPID_PUBLIC_KEY` is inlined at build time, so a new deployment is required before the button appears.

On iPhone, Web Push needs iOS 16.4 or newer and the site added to the Home Screen before the button can subscribe.

`vercel.json` schedules `GET /api/push/daily` at `0 17 * * *` UTC, which is 7:00 Pacific/Honolulu. On the Hobby plan that run can drift within the hour. The route checks `Authorization: Bearer $CRON_SECRET`. It reads live NDBC observations through the existing buoy client (51205, then 51213, then 51001, skipping any without a live row) and sends one short note: measured conditions, then a one-line estimate. The three estimated slots (mañana 7–11, mediodía 11–14, tarde 14–18) are in the JSON response and the push `slots` field, not on a separate page, so the interface change stays limited to the button. The estimate holds direction steady, decays swell slightly, and raises wind toward the afternoon. It is not a model forecast. If nothing live is available, it does not send.

Manual test, after the variables exist. This delivers to stored subscriptions:

```bash
curl -X POST "$PROD_URL/api/push/send" \
  -H "Authorization: Bearer $PUSH_SEND_SECRET" \
  -H "Content-Type: application/json" \
  -d '{"title":"Ocean State","body":"Prueba","url":"/home?shore=north"}'
```

## Deployment

Vercel is the configured host. `vercel.json` sets the Next.js framework, `npm install`, and `npm run build`.

`netlify.toml` and `@netlify/plugin-nextjs` are also in the repo (build `npm run build`, publish `.next`).

AWS and Terraform are planned for a later portfolio deployment. They are not in this repository.

## License

Source code is AGPL-3.0-or-later. See `LICENSE`.

The Ocean State name, logo, and branding are not covered by that license. See `TRADEMARKS.md`.
