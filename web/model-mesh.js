// Y is up. Each quad references shared cube corners; each face owns one atlas tile.
export const faces = [
  [0, 3, 2, 1],
  [4, 5, 6, 7],
  [0, 4, 7, 3],
  [1, 2, 6, 5],
  [0, 1, 5, 4],
  [3, 7, 6, 2],
];
export const edges = faces
  .flatMap(f => f.map((v, i) => [v, f[(i + 1) % 4]].sort((a, b) => a - b)))
  .filter((e, i, all) => all.findIndex(p => p[0] === e[0] && p[1] === e[1]) === i);
export const tile = 32,
  atlasWidth = 3 * tile,
  atlasHeight = 2 * tile;
export function cube(x = 0) {
  return {
    vertices: [
      [-0.5, 0, -0.5],
      [0.5, 0, -0.5],
      [0.5, 1, -0.5],
      [-0.5, 1, -0.5],
      [-0.5, 0, 0.5],
      [0.5, 0, 0.5],
      [0.5, 1, 0.5],
      [-0.5, 1, 0.5],
    ].map(([a, b, c]) => [a + x, b, c]),
    pixels: {},
  };
}
export function meshData(part) {
  const positions = [],
    uvs = [];
  faces.forEach((quad, f) => {
    const col = f % 3,
      row = Math.floor(f / 3);
    for (const corner of [0, 1, 2, 0, 2, 3]) {
      positions.push(...part.vertices[quad[corner]]);
      const u = [0, 1, 1, 0][corner],
        v = [1, 1, 0, 0][corner];
      uvs.push((col + u) / 3, 1 - (row + v) / 2);
    }
  });
  return { positions, uvs };
}
export function texel(face, u, v) {
  const x = tile * (face % 3),
    y = tile * Math.floor(face / 3);
  const clamp = (n, a) => Math.max(a, Math.min(a + tile - 1, n));
  return (
    clamp(Math.floor(u * atlasWidth), x) + atlasWidth * clamp(Math.floor((1 - v) * atlasHeight), y)
  );
}
