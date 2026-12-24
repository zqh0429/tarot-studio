// Keep the original fan when its exposed card edges are wide enough.
// Otherwise fold the deck back and forth, keeping the shuffled order intact.
export function cardPath(w, count, coarse) {
  if (count === 78) return null;
  if (!w || w >= count * (coarse ? 14 : 7) + 64) return null;

  const rows = Math.max(2, Math.min(5, Math.ceil(count / Math.max(12, Math.floor((w - 54) / 18)))));
  const width = Math.min(65, w * .16, 226 / rows);
  const height = width * 31 / 18;
  const pitch = height + 11;
  const points = [];
  for (let r = 0; r < rows; r++) {
    const end = Math.round((r + 1) * count / rows);
    const first = points.length;
    const dir = r % 2 ? -1 : 1;
    for (let i = first; i < end; i++) {
      const t = (i - first) / (end - first - 1);
      const u = dir * (2 * t - 1);
      const bend = height * .105;
      const span = w - width * 1.85;
      const x = w / 2 + u * span / 2 + dir * width * .13;
      const y = 26 + height * .62 + r * pitch + dir * bend * Math.sin(Math.PI * u);
      const angle = Math.atan(dir * 2 * Math.PI * bend * Math.cos(Math.PI * u) / span);
      points.push({ x, y, angle });
    }
  }
  return { width, height, points, extent: 32 + rows * pitch };
}

export function nearestCard(path, x, y, skip = []) {
  let best = -1, distance = Infinity;
  path.points.forEach((p, i) => {
    const dx = x - p.x, dy = y - p.y;
    if (Math.abs(dy) > path.height * .65 || Math.abs(dx) > path.width * .82 || skip.includes(i)) return;
    const d = dx * dx + dy * dy;
    if (d < distance) { distance = d; best = i; }
  });
  return best;
}

export function stackedDeck(w) {
  const width = Math.min(122, w * .31);
  const height = width * 31 / 18;
  const points = Array.from({length:78}, (_,i) => {
    const t = i / 77 - .5;
    return {x:w/2 + t*width*.17, y:height*.65 - t*10, angle:t*.22};
  });
  return {stack:true, width, height, points, extent:height*1.3};
}
