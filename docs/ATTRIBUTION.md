# Attribution and licences

| Component | Source | Licence |
|---|---|---|
| Three.js 0.187 (bundled in `dist/app.js`) | https://threejs.org | MIT |
| esbuild (build tool only, not shipped) | https://esbuild.github.io | MIT |
| Playwright (tests only, not shipped) | https://playwright.dev | Apache-2.0 |
| Application code, 3D models, diagrams, charts, text, questions, mark schemes | Written for Biology Expeditions (engine adapted from Cellular Expedition in the same series) | MIT (see `package.json`) |

* **3D models.** Every 3D model is procedural geometry built in code. No external model, texture, image or font files are loaded.
* **Code adapted from sibling expeditions in this series (1.2).** It was copied in, so there is no runtime dependency:
  * the closed Evans–Fung red-blood-cell mesh and the endothelial lining texture, from the Bloodstream (Circulatory system) expedition;
  * the phospholipid-bilayer construction, from the Cells expedition.
* **Sound.** Sound is generated at run time with the Web Audio API.
* **Read-aloud.** Read-aloud uses the browser's own speech synthesis.
* **Specification references.** References to the AQA GCSE Biology (8461) specification are paraphrased for curriculum mapping only. AQA is a registered trademark. This app is not produced or endorsed by AQA.
* **Reference images.** Reference images supplied during development were treated as copyrighted. They were **not** embedded, traced or redistributed. Models were built from general anatomical knowledge, with proportions simplified.
* **Patients.** Patients in the case studies are fictional. Any resemblance to real people is coincidental.
