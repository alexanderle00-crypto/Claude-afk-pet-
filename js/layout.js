// The floor plan. One unit is one "art pixel"; the apartment is 2220 x 480 of them.
export const H = 480;          // height of the scene
export const F = 356;          // where the wall meets the floor
export const LANE = 441;       // where feet go when walking around
export const BW = 1126;        // bedroom width, including the dividing wall
export const KX = 1126;        // kitchen + living room starts here
export const W = 2220;
export const ROOMS = [
  { id: 'bedroom', x: 0, w: BW },
  { id: 'living', x: KX, w: W - KX },
];
export const WALLS = {
  cream: ['#e6cfae', '#e5d1b0'], sage: ['#b9b998', '#c0c0a2'],
  clay: ['#cf9f82', '#d5b393'], dusk: ['#a3a6b4', '#b3b4bb'],
};
export const RUGS = { cream: ['#ead9bb', '#b9795a'], rust: ['#b8694a', '#ecd2a8'], olive: ['#8c8a5e', '#ead7b0'] };
export const BLANKETS = { oat: ['#ecdcc0', '#c08a62'], olive: ['#95946a', '#e6d9b6'], plum: ['#93677a', '#ecd1bd'], navy: ['#5f6d8a', '#e4d6bd'] };

/** Window glass. The painters leave real holes here and the city shows through. */
export const WINDOWS = [
  { room: 0, x: 520, y: 62, w: 182, h: 214, cols: 2, rows: 3 },
  { room: 1, x: KX + 472, y: 104, w: 142, h: 158, cols: 2, rows: 2 },
];

/** Fairy light strings: anchor points with a droop between each pair. */
export const FAIRY = [
  { room: 0, pts: [[470, 38], [612, 30], [742, 40], [868, 30], [990, 42], [1096, 32]], sag: 26 },
  { room: 1, pts: [[KX + 640, 60], [KX + 760, 48], [KX + 880, 58], [KX + 1000, 46], [KX + 1090, 60]], sag: 20 },
];
export function fairyBulbs() {
  const out = [];
  FAIRY.forEach((s) => {
    for (let i = 0; i < s.pts.length - 1; i++) {
      const [ax, ay] = s.pts[i], [bx, by] = s.pts[i + 1];
      for (let n = 0; n < 7; n++) {
        const t = (n + 0.5) / 7;
        out.push({ room: s.room, x: ax + (bx - ax) * t, y: ay + (by - ay) * t + s.sag * 4 * t * (1 - t) + 5, i: out.length });
      }
    }
  });
  return out;
}

/** Lamps. Each has a level that eases up and down; r is reach, c is colour. */
export const LAMPS = {
  desk: { room: 0, x: 338, y: 262, r: 240, c: '#ffb066', p: 0.9, hit: [308, 226, 60, 100] },
  bedside: { room: 0, x: 1056, y: 284, r: 280, c: '#ffa55c', p: 0.85, hit: [1030, 250, 54, 72] },
  fairy: { room: 0, r: 150, c: '#ffbe78', p: 0.24, hit: [745, 34, 340, 34] },
  pendant: { room: 1, x: KX + 543, y: 92, r: 340, c: '#ffab63', p: 0.78, hit: [KX + 508, 40, 70, 58] },
  floor: { room: 1, x: KX + 672, y: 196, r: 330, c: '#ffa860', p: 0.8, hit: [KX + 641, 160, 62, 160] },
  shelf: { room: 1, x: KX + 250, y: 240, r: 210, c: '#ffc988', p: 0.75, hit: [KX + 120, 224, 220, 14] },
};

/**
 * Places the character can be. lane = where to stand on the floor before
 * stepping up; x,y = where it ends up; face = which way it looks.
 */
export const SPOTS = {
  desk: { room: 0, lane: 322, x: 232, y: 405, sit: 1, back: 1, face: 0 },
  shelf: { room: 0, lane: 446, x: 446, y: 412, back: 0.85, face: 0 },
  window: { room: 0, lane: 611, x: 611, y: 344, back: 1, face: 0 },
  windowSit: { room: 0, lane: 640, x: 640, y: 345, sit: 1, face: -0.35 },
  bedSit: { room: 0, lane: 800, x: 800, y: 342, sit: 1, face: 0.1 },
  bed: { room: 0, lane: 840, x: 938, y: 343, bed: 1, face: -0.15 },
  rug: { room: 0, lane: 700, x: 700, y: 441, face: 0 },
  mirror: { room: 0, lane: 345, x: 345, y: 432, face: 0.5 },
  fridge: { room: 1, lane: KX + 150, x: KX + 150, y: 420, face: -0.85 },
  stool: { room: 1, lane: KX + 252, x: KX + 252, y: 381, face: -0.7 },
  sink: { room: 1, lane: KX + 405, x: KX + 405, y: 416, back: 0.9, face: 0 },
  table: { room: 1, lane: KX + 492, x: KX + 492, y: 356, sit: 1, face: 0.75 },
  sofa: { room: 1, lane: KX + 806, x: KX + 806, y: 357, sit: 1, face: 0.55 },
  sofaL: { room: 1, lane: KX + 742, x: KX + 746, y: 357, sit: 1, face: 0.2 },
  tv: { room: 1, lane: KX + 925, x: KX + 925, y: 436, face: 0.7 },
  living: { room: 1, lane: KX + 640, x: KX + 640, y: 441, face: 0 },
};
