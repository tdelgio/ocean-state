# Health log

Automated daily availability check of the observed data sources, not forecasts. Each row is one run of `scripts/health-check.mjs`.

Checked sources:

- Production site. The default is the repository homepage, `https://ocean-state.vercel.app`. Set `PROD_URL` to override it. The cell is `skipped` when that URL is empty.
- NDBC realtime buoys `51205`, `51213`, and `51001` (`data/realtime2/{id}.txt`). `OK (Xh)` means HTTP 200 and the newest observation is under 3 hours old. `stale (Xh)` means the file loaded but the newest observation is 3 hours old or older.
- NOAA CO-OPS high/low predictions for Kahului `1615680`, using the same datagetter predictions request as the app (`product=predictions`, datum `MLLW`, interval `hilo`) for the current Hawaii date. `OK` means HTTP 200 and a non-empty prediction list.

`FAIL (reason)` means the request or parse failed. The script always exits 0.

Append a row with `node scripts/health-check.mjs --append`. A commit that changes only this file does not trigger a Vercel production build. `ignoreCommand` in `vercel.json` exits 0 in that case, which tells Vercel to skip the build.

| Date (HST) | Site | 51205 | 51213 | 51001 | Tides |
| --- | --- | --- | --- | --- | --- |
| 2026-12-02 (HST) | OK | FAIL (HTTP 404) | FAIL (HTTP 404) | OK (0.7h) | OK |
| 2026-12-03 (HST) | OK | FAIL (HTTP 404) | FAIL (HTTP 404) | OK (0.6h) | OK |
| 2026-12-04 (HST) | OK | FAIL (HTTP 404) | FAIL (HTTP 404) | OK (0.6h) | OK |
| 2026-12-05 (HST) | OK | FAIL (HTTP 404) | FAIL (HTTP 404) | OK (0.6h) | OK |
| 2026-12-06 (HST) | FAIL (timeout) | FAIL (HTTP 404) | FAIL (HTTP 404) | OK (0.7h) | OK |
| 2026-12-07 (HST) | OK (2.6s) | FAIL (HTTP 404) | FAIL (HTTP 404) | OK (0.4h) | OK |
| 2026-12-08 (HST) | OK (2.4s) | FAIL (HTTP 404) | FAIL (HTTP 404) | OK (0.5h) | OK |
| 2026-12-09 (HST) | OK (1.7s) | FAIL (HTTP 404) | FAIL (HTTP 404) | OK (1h) | OK |
| 2026-12-10 (HST) | OK (2.5s) | FAIL (HTTP 404) | FAIL (HTTP 404) | OK (0.5h) | OK |
| 2026-12-11 (HST) | OK (2.8s) | FAIL (HTTP 404) | FAIL (HTTP 404) | OK (0.6h) | OK |
| 2026-12-12 (HST) | OK (2.5s) | FAIL (HTTP 404) | FAIL (HTTP 404) | OK (0.4h) | OK |
| 2026-12-13 (HST) | OK (2.1s) | FAIL (HTTP 404) | FAIL (HTTP 404) | OK (0.6h) | OK |
| 2026-12-14 (HST) | OK (2.7s) | FAIL (HTTP 404) | FAIL (HTTP 404) | OK (0.5h) | OK |
| 2026-12-15 (HST) | OK (2.9s) | FAIL (HTTP 404) | FAIL (HTTP 404) | OK (0.5h) | OK |
| 2026-12-16 (HST) | OK (2.5s) | FAIL (HTTP 404) | FAIL (HTTP 404) | OK (0.6h) | OK |
| 2026-12-17 (HST) | OK (3.1s) | FAIL (HTTP 404) | FAIL (HTTP 404) | OK (0.5h) | OK |
| 2026-12-18 (HST) | OK (3.5s) | FAIL (HTTP 404) | FAIL (HTTP 404) | OK (0.5h) | OK |
| 2026-12-19 (HST) | OK (2.4s) | FAIL (HTTP 404) | FAIL (HTTP 404) | OK (0.7h) | OK |
| 2026-12-20 (HST) | OK (3.1s) | FAIL (HTTP 404) | FAIL (HTTP 404) | OK (0.7h) | OK |
| 2026-12-21 (HST) | OK (2.3s) | FAIL (HTTP 404) | FAIL (HTTP 404) | OK (0.6h) | OK |
| 2026-12-22 (HST) | OK (3.3s) | FAIL (HTTP 404) | FAIL (HTTP 404) | OK (0.6h) | OK |
| 2026-12-23 (HST) | OK (2.4s) | FAIL (HTTP 404) | FAIL (HTTP 404) | OK (0.7h) | OK |
| 2026-12-24 (HST) | OK (3s) | FAIL (HTTP 404) | FAIL (HTTP 404) | OK (0.6h) | OK |
| 2026-12-25 (HST) | OK (2.5s) | FAIL (HTTP 404) | FAIL (HTTP 404) | OK (0.4h) | OK |
| 2026-12-26 (HST) | OK (2.7s) | FAIL (HTTP 404) | FAIL (HTTP 404) | OK (0.6h) | OK |
| 2026-12-27 (HST) | OK (2.7s) | FAIL (HTTP 404) | FAIL (HTTP 404) | OK (0.6h) | OK |
| 2026-12-28 (HST) | OK (2.5s) | FAIL (HTTP 404) | FAIL (HTTP 404) | OK (0.6h) | OK |
| 2026-12-29 (HST) | OK (0.7s) | FAIL (HTTP 404) | FAIL (HTTP 404) | OK (0.6h) | OK |
| 2026-12-30 (HST) | OK (0.6s) | FAIL (HTTP 404) | FAIL (HTTP 404) | OK (0.6h) | OK |
| 2026-12-31 (HST) | OK (1.2s) | FAIL (HTTP 404) | FAIL (HTTP 404) | OK (0.4h) | OK |
| 2027-01-01 (HST) | OK (2.6s) | FAIL (HTTP 404) | FAIL (HTTP 404) | OK (0.5h) | OK |
