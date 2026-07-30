# Assessment

AssetWise loan-eligibility calculator + project recommendation kiosk.

Single-page app: [`assetwise_combined.html`](assetwise_combined.html) (markup, styles and logic in one file)
with project data in [`projects_data.js`](projects_data.js) (37 projects, generated from `properties.xlsx`).

## Run locally

The page loads `projects_data.js` over a relative path, so it will not work from
`file://` — it needs to be served over HTTP.

```bash
npm start
```

Then open <http://localhost:8080>. Set `PORT` to use a different port.

## Deploy on Railway

Config lives in [`railway.json`](railway.json); [`server.js`](server.js) is a
dependency-free static file server that binds `0.0.0.0:$PORT` and maps `/` to
`assetwise_combined.html`.

1. Create a new Railway project and point it at this repository.
2. Railway reads `railway.json`, builds with Nixpacks (Node from `engines`, `>=20`),
   and runs `node server.js`.
3. Generate a public domain under **Settings → Networking**.

Railway injects `PORT` — do not set it manually. Healthcheck is `/healthz`.
