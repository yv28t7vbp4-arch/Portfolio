# Hamza Aboumlik, portfolio

Personal website of a data and AI engineer in Rabat: https://yv28t7vbp4-arch.github.io/Portfolio/

One goat, one mountain, one day. The page climbs from Rabat at sea level to the top of Toubkal, from sunrise to moonlight.

Plain HTML, CSS and JavaScript, with no build step. English and French. The 3D runs live in the browser with three.js, which is included in `assets/vendor/`.

| Page | Content |
|---|---|
| `index.html` | Introduction, services, projects, path, about, contact |
| `job-offers-pipeline.html` | Case study: Talend pipeline and star schema, with a small one that runs on invented offers |
| `job-portal.html` | Case study: hiring platform on MongoDB |
| `game-of-life.html` | Case study: playable grid on three Redis servers |
| `cv.html` | CV, with PDF versions in `assets/` |

| File | What it does |
|---|---|
| `assets/scene.js` | The eight sets (head, stones, tree, line, duel, stars, climb, summit), camera and scroll |
| `assets/goat.js` | The goat: skeleton, walking, leaping, fur, horns |
| `assets/goat.bin`, `goat.json` | The goat's mesh, made by `tools/goat.py` |
| `assets/site.js` | Language, sky, headline, demos |
| `assets/site.css` | Layout, and the colours of each sky |
| `tools/goat.py` | Models the goat. Run `python tools/goat.py assets` after changing it (needs numpy, scipy, scikit-image, fast-simplification) |

To preview it locally, run `python -m http.server` in this folder and open http://localhost:8000. Opening the files directly will not work, because browsers block the 3D code that way.

Each text appears twice in the HTML, once with `lang="en"` and once with `lang="fr"`. Change both.

When you change a file in `assets/`, raise the `?v=` number in the HTML pages and at the top of `scene.js` and `goat.js`. Otherwise returning visitors may get a mix of old and new files.

To change a colour, edit the `[data-stage=...]` lines at the top of `site.css`. `--sky` is the background, `--disc` the sun or moon, `--goat` the silhouette.

The scene lowers its own quality on slow devices. Add `?quality=high`, `?quality=mid` or `?quality=low` to the address to force a level. Visitors who ask their device for reduced motion get a still version, and browsers without 3D get pictures.

Fonts: Dela Gothic One and Familjen Grotesk, under the SIL Open Font License. three.js is under the MIT License.
