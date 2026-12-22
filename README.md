# Hamza Aboumlik, portfolio

Personal website of a data and AI engineer in Rabat: https://yv28t7vbp4-arch.github.io/Portfolio/

Plain HTML, CSS and JavaScript, with no build step. English and French. The 3D scene runs live in the browser with three.js, which is included in `assets/vendor/`.

| Page | Content |
|---|---|
| `index.html` | Introduction, projects, experience, services, contact |
| `job-offers-pipeline.html` | Case study: Talend pipeline and star schema, with a small one that runs on invented offers |
| `job-portal.html` | Case study: hiring platform on MongoDB |
| `game-of-life.html` | Case study: playable grid on three Redis servers |
| `cv.html` | CV, with PDF versions in `assets/` |

| File in `assets/` | What it does |
|---|---|
| `scene.js` | Moves, lights and draws the 2,744 blocks |
| `forms.js` | Where every block goes in each section |
| `themes.js` | The five looks: Blackout, Studio, Gold, Blueprint, Daylight |
| `post.js` | Light rays, glow, depth of field, shockwaves |
| `site.js` | Language, theme panel, headlines, demos |
| `site.css` | Page layout and colours for each look |

To preview it locally, run `python -m http.server` in this folder and open http://localhost:8000. Opening the files directly will not work, because browsers block the 3D code that way.

Each text appears twice in the HTML, once with `lang="en"` and once with `lang="fr"`. Change both.

The scene lowers its own quality on slow devices. Add `?quality=high`, `?quality=mid` or `?quality=low` to the address to force a level. Visitors who ask their device for reduced motion get a still version, and browsers without 3D get pictures.

Fonts: Anybody and Hanken Grotesk, under the SIL Open Font License. three.js is under the MIT License.
