/* Five looks for the same set. A look decides how blocks, lights, backdrop and effects behave.
   Colours are written in sRGB hex. Page colours (text, buttons) live in site.css under html[data-look=...]. */

/* Each scene keeps its own mood in every look: edge and core paint the backdrop, rim is the light from behind, sun is the glow that throws the rays, hot is the colour of a block in flight. */
export const MOODS = {
  word:      { edge: '#1a2046', core: '#36439a', rim: '#ff9d2e', sun: '#ffb765', cool: '#5b7cff', hot: '#ff7a2a' },
  storm:     { edge: '#201a30', core: '#4d385f', rim: '#ff5f7a', sun: '#ff6f86', cool: '#7a63ff', hot: '#ff3355' },
  cube:      { edge: '#0f2738', core: '#1d5876', rim: '#5fffd0', sun: '#7dffe0', cool: '#3f8bff', hot: '#22f0a0' },
  dashboard: { edge: '#132447', core: '#2a4b96', rim: '#ffb347', sun: '#7ea4ff', cool: '#6b8dff', hot: '#3f78ff' },
  life:      { edge: '#241b4a', core: '#48388f', rim: '#59f0c8', sun: '#a78dff', cool: '#8a6bff', hot: '#9a55ff' },
  etl:       { edge: '#0d2b3a', core: '#1c6480', rim: '#ffb13d', sun: '#3fa9d6', cool: '#39c6ff', hot: '#12b8ff' },
  stairs:    { edge: '#0f2f2c', core: '#1d6558', rim: '#ffb45c', sun: '#ff8f5e', cool: '#35dba4', hot: '#ff7038' },
  services:  { edge: '#1f1c4e', core: '#453da6', rim: '#ff8a4a', sun: '#a46be8', cool: '#8c7bff', hot: '#cf4dff' },
  crown:     { edge: '#32122b', core: '#742858', rim: '#ffc04a', sun: '#ffa436', cool: '#ff5c9e', hot: '#ffa01c' }
};

/* Block colours by job: main, accent, blue, green, red, dark, gold, velvet, sky, slate */
const COLOUR = ['#f4efe4', '#ffab12', '#2f5bff', '#3fdcb0', '#ff5747', '#3a4585', '#ffbe3d', '#8c2057', '#a9bcff', '#59648f'];

export const LOOKS = {
  /* The lights are off. The visitor's cursor carries the only lamp, and its shadows move with it. */
  blackout: {
    lamp: true, colours: ['#e6dfd1', ...COLOUR.slice(1)],
    tint: m => ({
      edge: '#020204', core: mix('#07080d', m.core, .13), sky: '#0b0d16', ground: '#020203', top: '#1c2233', side: mix('#0b0d16', m.cool, .32), rim: m.rim, key: '#ffe8cb', sun: m.sun, hot: m.hot, fill: '#000000', line: '#ffffff'
    }),
    amount: { sky: 1.25, ground: 1, top: .62, side: .72, rim: .55, key: 1.5, sun: .62 },
    rough: .34, metal: 0, coat: .8, film: .05, seam: .26, heat: 2.6, plan: 0, fall: 1.5,
    bloom: .32, knee: 1.05, rays: .42, vignette: .62, grain: .03, exposure: 1, blur: 1, dust: .8, shadow: 0, pool: 1, grid: 0, mirror: .5
  },
  /* The coloured studio, one mood per scene. */
  studio: {
    lamp: false, colours: COLOUR,
    tint: m => ({ edge: m.edge, core: m.core, sky: '#8f9bd6', ground: '#262c5e', top: '#ffffff', side: '#cfdcff', rim: m.rim, key: '#fff3e2', sun: m.sun, hot: mix(m.hot, '#ffffff', .12), fill: '#000000', line: '#ffffff' }),
    amount: { sky: .42, ground: .4, top: 1.7, side: 1, rim: 1.5, key: 1.45, sun: .55 },
    rough: .34, metal: 0, coat: .62, film: 0, seam: 0, heat: 1.1, plan: 0, fall: 0,
    bloom: .34, knee: .92, rays: .22, vignette: .4, grain: .022, exposure: 1, blur: .9, dust: .35, shadow: .5, pool: 0, grid: 0, mirror: .3
  },
  /* Black lacquer and gold leaf. For the ego. */
  gold: {
    lamp: false, colours: ['#ffc85a', '#171310', '#d99a3a', '#fff0cf', '#c8472f', '#1d1813', '#ffd77a', '#7a1532', '#f0c98a', '#4a3a22'],
    tint: () => ({ edge: '#0a0603', core: '#3d2208', sky: '#8a6638', ground: '#2a1808', top: '#fff2d2', side: '#ffdca0', rim: '#ffb23e', key: '#fff0d2', sun: '#ff9f2e', hot: '#ffb02e', fill: '#000000', line: '#ffffff' }),
    amount: { sky: .95, ground: .9, top: 3.4, side: 3.2, rim: 2, key: 2.1, sun: .62 },
    rough: .27, metal: .78, coat: .85, film: 0, seam: 0, heat: 1.5, plan: 0, fall: 0,
    bloom: .45, knee: .9, rays: .4, vignette: .55, grain: .026, exposure: 1, blur: 1, dust: .9, shadow: .6, pool: .12, grid: 0, mirror: .42
  },
  /* The engineer's drawing: only edges, on a grid. */
  blueprint: {
    lamp: false, colours: ['#ffffff', '#ffd23d', '#8fc0ff', '#7dffd0', '#ff9a8a', '#5f9bff', '#ffd23d', '#ff9ac4', '#cfe2ff', '#79a9ff'],
    tint: () => ({ edge: '#0a2f8c', core: '#1650c4', sky: '#8fb4ff', ground: '#1c49b0', top: '#ffffff', side: '#ffffff', rim: '#ffffff', key: '#ffffff', sun: '#9cc4ff', hot: '#ffffff', fill: '#0c3a9c', line: '#eaf3ff' }),
    amount: { sky: .6, ground: .5, top: .4, side: .3, rim: .4, key: 1, sun: 0 },
    rough: .9, metal: 0, coat: 0, film: 0, seam: 0, heat: .5, plan: 1, fall: 0,
    bloom: 0, knee: 3, rays: 0, vignette: .16, grain: .012, exposure: 1, blur: 0, dust: 0, shadow: .16, pool: 0, grid: 1, mirror: 0
  },
  /* A bright studio, for people who read contracts. */
  daylight: {
    lamp: false, colours: ['#232a5c', '#ff8a1e', '#2f5bff', '#12b98a', '#f2493d', '#b9c3e6', '#f5a800', '#c02a6d', '#7f97f5', '#cdd5ef'],
    tint: m => ({ edge: mix('#dfe5f3', m.core, .05), core: mix('#ffffff', m.cool, .06), sky: '#ffffff', ground: '#c3cde8', top: '#ffffff', side: '#ffffff', rim: '#ffffff', key: '#fff8ec', sun: '#ffffff', hot: '#ff9a3d', fill: '#000000', line: '#ffffff' }),
    amount: { sky: .72, ground: .62, top: 1.4, side: 1, rim: .8, key: 1.35, sun: 0 },
    rough: .4, metal: 0, coat: .5, film: 0, seam: 0, heat: .5, plan: 0, fall: 0,
    bloom: 0, knee: 3, rays: 0, vignette: .1, grain: .01, exposure: 1, blur: .7, dust: 0, shadow: .2, pool: 0, grid: 0, mirror: .2
  }
};

/* mixes two sRGB hex colours */
function mix(a, b, t) { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), x = p(a), y = p(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); }

/* everything the renderer needs for one scene in one look */
export function dress(look, scene) { const L = LOOKS[look] || LOOKS.blackout, t = L.tint(MOODS[scene] || MOODS.word); return { ...L, ...t, name: look }; }
