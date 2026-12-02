// PASAKJA logo geometry: the front of a tricycle seen from the driver's seat. A white windshield
// frame holds a zigzag road with five stops (Carrascal, Cantilan, Madrid, Carmen, Lanuza); the
// road runs out of the frame toward the handlebar, the headlight cowl and the front wheel below.
//
// Shapes are drawn in "design units" (taken from the approved picture, frame center x = 626) and
// placed on the 1024 × 1024 tile with TRANSFORM. build-logo.mjs turns this into the in-app
// component's shapes, the icons and the brand files.

const f = n => Number(n.toFixed(1));

export const TILE_RADIUS = 224;
export const DESIGN_SCALE = 0.84;
const CX = 626, CY = 612;
export const TRANSFORM = `translate(${f(512 - CX * DESIGN_SCALE)} ${f(512 - CY * DESIGN_SCALE)}) scale(${DESIGN_SCALE})`;
const mirror = x => 2 * CX - x;

// Frame outline: rounded top, straight sides, then the lower corners curve in to a notch and
// flare back out into two pointed wings that sweep down to the front wheel.
const OUT = { left: 231, top: 162, radius: 170, side: 760 };
const NOTCH = [385, 918], WING_TIP = [296, 912], WHEEL_JOIN = [560, 1004];
const outline = [
  `M${OUT.left} ${OUT.top + OUT.radius}`,
  `A${OUT.radius} ${OUT.radius} 0 0 1 ${OUT.left + OUT.radius} ${OUT.top}`,
  `H${mirror(OUT.left + OUT.radius)}`,
  `A${OUT.radius} ${OUT.radius} 0 0 1 ${mirror(OUT.left)} ${OUT.top + OUT.radius}`,
  `V${OUT.side}`,
  `C${mirror(OUT.left)} 850 ${mirror(300)} 900 ${mirror(NOTCH[0])} ${NOTCH[1]}`,
  `L${mirror(WING_TIP[0])} ${WING_TIP[1]}`,
  `L${mirror(WHEEL_JOIN[0])} ${WHEEL_JOIN[1]}`,
  `H${WHEEL_JOIN[0]}`,
  `L${WING_TIP[0]} ${WING_TIP[1]}`,
  `L${NOTCH[0]} ${NOTCH[1]}`,
  `C300 900 ${OUT.left} 850 ${OUT.left} ${OUT.side}Z`,
].join('');

// Windshield opening (a hole in the frame): rounded top, straight sides, a V-shaped bottom that
// stops at the fork under the handlebar. The two orange pockets beside the fork are what is left
// of the V.
const WIN = { left: 322, top: 219, radius: 105, apex: 978, slope: 0.62, fillet: 90 };
const FORK = { left: 536, top: 850 };
const vAt = x => WIN.apex - WIN.slope * Math.abs(x - CX);   // the V's edge at x
const cornerY = vAt(WIN.left);
const dir = [1 / Math.hypot(1, WIN.slope), WIN.slope / Math.hypot(1, WIN.slope)];
const leftFilletEnd = [WIN.left + WIN.fillet * dir[0], cornerY + WIN.fillet * dir[1]];
const opening = [
  `M${WIN.left} ${WIN.top + WIN.radius}`,
  `A${WIN.radius} ${WIN.radius} 0 0 1 ${WIN.left + WIN.radius} ${WIN.top}`,
  `H${mirror(WIN.left + WIN.radius)}`,
  `A${WIN.radius} ${WIN.radius} 0 0 1 ${mirror(WIN.left)} ${WIN.top + WIN.radius}`,
  `V${f(cornerY - WIN.fillet)}`,
  `Q${mirror(WIN.left)} ${f(cornerY)} ${f(mirror(leftFilletEnd[0]))} ${f(leftFilletEnd[1])}`,
  `L${mirror(FORK.left)} ${f(vAt(FORK.left))}`,
  `V${FORK.top}`,
  `H${FORK.left}`,
  `V${f(vAt(FORK.left))}`,
  `L${f(leftFilletEnd[0])} ${f(leftFilletEnd[1])}`,
  `Q${WIN.left} ${f(cornerY)} ${WIN.left} ${f(cornerY - WIN.fillet)}Z`,
].join('');

// Frame and opening in one path: draw it with fill-rule="evenodd" so the tile shows through.
export const BODY = `${outline}${opening}`;

// The road: five stops alternating left and right, then a last stretch that runs into the frame.
const STOP_NAMES = ['Carrascal', 'Cantilan', 'Madrid', 'Carmen', 'Lanuza'];
const STOP_POINTS = [[446, 290], [806, 400], [446, 510], [806, 620], [446, 730]];
export const STOPS = STOP_POINTS.map(([x, y], i) => ({ name: STOP_NAMES[i], x, y }));
const ROAD_END = [918, 790];
export const ROAD = 'M' + [...STOP_POINTS, ROAD_END].map(([x, y]) => `${x} ${y}`).join('L');
export const ROAD_WIDTH = 60;
export const SMALL_ROAD_WIDTH = 78;
export const HALO_RADIUS = 46;
export const STOP_RADIUS = 29;
export const SMALL_STOP_RADIUS = 36;

// Handlebar, headlight cowl, mudguard and front wheel.
export const BAR = `M${CX - 142} 840H${CX + 142}`;
export const BAR_WIDTH = 22;
export const SMALL_BAR_WIDTH = 36;
export const COWL = { cx: CX, cy: 846, rx: 86, ry: 47 };
export const MUDGUARD = `M${WHEEL_JOIN[0]} ${WHEEL_JOIN[1]}V918A66 66 0 0 1 ${mirror(WHEEL_JOIN[0])} 918V${WHEEL_JOIN[1]}Z`;
export const WHEEL = { x: CX - 41, y: 864, width: 82, height: 198, rx: 41 };

// Center-line dashes between the stops: the same gap everywhere, clear of each stop's white ring.
// The last stretch (into the frame) has none.
export const DASH_WIDTH = 12;
export function dashes({ gap = 24, dash = 40 } = {}) {
  const paths = [], stretches = [];
  const ring = HALO_RADIUS;
  for (let i = 0; i < STOP_POINTS.length - 1; i++) {
    const [x0, y0] = STOP_POINTS[i], [x1, y1] = STOP_POINTS[i + 1];
    const length = Math.hypot(x1 - x0, y1 - y0);
    const ux = (x1 - x0) / length, uy = (y1 - y0) / length;
    const usable = length - 2 * (ring + gap);
    const count = Math.max(1, Math.round((usable + gap) / (dash + gap)));
    const visible = (usable - (count - 1) * gap) / count;
    for (let k = 0; k < count; k++) {
      const a = ring + gap + k * (visible + gap) + DASH_WIDTH / 2, b = a + visible - DASH_WIDTH;
      paths.push(`M${f(x0 + ux * a)} ${f(y0 + uy * a)}L${f(x0 + ux * b)} ${f(y0 + uy * b)}`);
    }
    stretches.push({ from: STOP_NAMES[i], to: STOP_NAMES[i + 1], count, dash: f(visible) });
  }
  return { paths, stretches };
}

// Tile: a warm orange gradient with two soft waves, as in the approved picture (tile coordinates).
// The light band crosses the middle; the darker one sweeps along the bottom.
export const WAVES = [
  { d: 'M0 610C200 520 380 500 560 430C740 360 880 300 1024 250V470C880 520 740 600 560 640C380 680 200 690 0 760Z', light: true },
  { d: 'M0 820C200 740 400 760 600 820C780 875 900 860 1024 800V1024H0Z', light: false },
];

export const COLORS = {
  // Orange tile, white tricycle, dark-brown stops, rust dashes.
  main: { tileFrom: '#FF9A1F', tileMid: '#F7740F', tileTo: '#E2490C', waveLight: '#FFB347', waveDark: '#C93C08', waveOpacity: 0.22, shape: '#FFFFFF', dash: '#B9481A', stop: '#4A2116', guard: '#B83C0C' },
  // White tile, orange tricycle, white stops and dashes: for orange backgrounds.
  inverse: { tileFrom: '#FFFFFF', tileMid: '#FFFFFF', tileTo: '#FFFFFF', waveLight: '#FFFFFF', waveDark: '#FFFFFF', waveOpacity: 0, shape: '#EE6614', dash: '#FFFFFF', stop: '#FFFFFF', guard: '#B83C0C' },
};

// Full SVG for icons and brand files.
//   theme: 'main' | 'inverse' | 'badge' (one-color white silhouette, no tile)
//   detail: 'full' (dashes, rings) | 'small' (thicker road and bar, bigger stops, no dashes)
//   tile: 'rounded' | 'square' | 'none';  scale: shrink or grow the drawing inside the tile
export function markSvg({ theme = 'main', detail = 'full', tile = 'rounded', size = 1024, scale = 1, id = 'pk' } = {}) {
  const badge = theme === 'badge';
  const c = badge ? { ...COLORS.main, shape: '#FFFFFF' } : COLORS[theme];
  const small = detail === 'small';
  const parts = [];
  parts.push(`<path d="${BODY}" fill="${c.shape}" fill-rule="evenodd"/>`);
  parts.push(`<path d="${ROAD}" fill="none" stroke="${c.shape}" stroke-width="${small ? SMALL_ROAD_WIDTH : ROAD_WIDTH}" stroke-linecap="round" stroke-linejoin="round"/>`);
  if (!small) parts.push(`<g fill="${c.shape}">${STOPS.map(s => `<circle cx="${s.x}" cy="${s.y}" r="${HALO_RADIUS}"/>`).join('')}</g>`);
  if (!small && !badge) parts.push(`<g fill="none" stroke="${c.dash}" stroke-width="${DASH_WIDTH}" stroke-linecap="round">${dashes().paths.map(d => `<path d="${d}"/>`).join('')}</g>`);
  if (!badge) parts.push(`<g fill="${c.stop}">${STOPS.map(s => `<circle cx="${s.x}" cy="${s.y}" r="${small ? SMALL_STOP_RADIUS : STOP_RADIUS}"/>`).join('')}</g>`);
  parts.push(`<path d="${BAR}" stroke="${c.shape}" stroke-width="${small ? SMALL_BAR_WIDTH : BAR_WIDTH}" stroke-linecap="round"/>`);
  parts.push(`<ellipse cx="${COWL.cx}" cy="${COWL.cy}" rx="${COWL.rx}" ry="${COWL.ry}" fill="${c.shape}"/>`);
  if (!badge) parts.push(`<path d="${MUDGUARD}" fill="${c.guard}"/>`);
  parts.push(`<rect x="${WHEEL.x}" y="${WHEEL.y}" width="${WHEEL.width}" height="${WHEEL.height}" rx="${WHEEL.rx}" fill="${c.shape}"/>`);

  const rx = tile === 'rounded' ? TILE_RADIUS : 0;
  let back = '', defs = '';
  if (tile !== 'none' && !badge) {
    defs = `<defs><linearGradient id="${id}-tile" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c.tileFrom}"/><stop offset=".5" stop-color="${c.tileMid}"/><stop offset="1" stop-color="${c.tileTo}"/></linearGradient><clipPath id="${id}-clip"><rect width="1024" height="1024" rx="${rx}"/></clipPath></defs>`;
    back = `<rect width="1024" height="1024" rx="${rx}" fill="url(#${id}-tile)"/>`;
    if (!small && c.waveOpacity > 0) back += `<g clip-path="url(#${id}-clip)" fill-opacity="${c.waveOpacity}">${WAVES.map(w => `<path d="${w.d}" fill="${w.light ? c.waveLight : c.waveDark}"/>`).join('')}</g>`;
  }
  const zoom = scale === 1 ? '' : ` transform="translate(512 512) scale(${scale}) translate(-512 -512)"`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 1024 1024"><title>PASAKJA</title>${defs}${back}<g${zoom}><g transform="${TRANSFORM}">${parts.join('')}</g></g></svg>`;
}
