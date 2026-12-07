# Deployment (GitHub Pages)

The app is a static site with no backend, no accounts and no paid APIs. The built bundle `dist/app.js` is committed, so GitHub Pages can serve the repository directly with **no build step**. All paths are relative, so the app works at `https://<user>.github.io/<repo>/` and in any sub-folder.

## Files served at run time

```
index.html
css/style.css
dist/app.js
dist/app.js.map   (optional, for debugging; delete to save about 4 MB)
```

The `src/`, `tests/`, `docs/` and `scripts/` folders are harmless to publish but are not needed at run time. `node_modules/` is git-ignored.

## Steps

1. Use this repository (`renal-circuit`). Do not reuse the Bloodstream, Digestive or Cellular repositories. Each expedition saves to its own localStorage namespace (`renalExpedition.*` here), so they never overwrite each other's progress.
2. Build and commit after any change to `src/`:

   ```bash
   npm install
   ```

   ```bash
   npm run build
   ```

   ```bash
   npm test
   ```

3. Push to `main`.
4. On GitHub, open **Settings → Pages**. Under **Build and deployment**, set **Source** to “Deploy from a branch”, then choose the branch `main` and the folder `/ (root)`, and save.
5. After a minute or so the site is live at `https://<user>.github.io/renal-circuit/`.

## Links for teachers

| Link | Effect |
|---|---|
| `…/renal-circuit/` | Normal start: intro screen, optional cinematic |
| `?intro=0` | Skip the intro screen |
| `?mission=filtration` (or `reabsorption`, `water`, `adh`, `dialysis`, `treatment`) | Start straight into a topic mission |
| `?pathway=foundation` (or `higher`, `advanced`) | Pre-select the curriculum pathway |
| `?quality=low` | Force low graphics (slow or old computers) |

## Running locally

```bash
npm run serve
```

Then open `http://localhost:8080`. Opening `index.html` directly from the file system also works in most browsers, but some block downloads from `file://` pages. If that happens, use Print for the report.

## Troubleshooting

* **“3D graphics (WebGL) are not available”.** Hardware acceleration is switched off or blocked. In Chrome or Edge, turn on *Settings → System → Use graphics acceleration*, or ask IT.
* **The app runs slowly.** Choose *Low* in Settings, or add `?quality=low`.
* **Progress disappeared.** Progress lives in the browser's local storage on that device. Clearing site data removes it. Pupils should export the report to keep a copy.
