const EPS = 1e-6;

export const rectPointsFromCorners = (p1, p2) => {
  const minX = Math.min(p1.x, p2.x);
  const maxX = Math.max(p1.x, p2.x);
  const minY = Math.min(p1.y, p2.y);
  const maxY = Math.max(p1.y, p2.y);
  return [
    { x: Number(minX.toFixed(2)), y: Number(minY.toFixed(2)) },
    { x: Number(maxX.toFixed(2)), y: Number(minY.toFixed(2)) },
    { x: Number(maxX.toFixed(2)), y: Number(maxY.toFixed(2)) },
    { x: Number(minX.toFixed(2)), y: Number(maxY.toFixed(2)) },
  ];
};

export const getBoundaryCenter = (points = []) => {
  if (!points.length) return { x: 50, y: 50 };
  const sum = points.reduce(
    (acc, p) => ({ x: acc.x + p.x, y: acc.y + p.y }),
    { x: 0, y: 0 }
  );
  return { x: sum.x / points.length, y: sum.y / points.length };
};

export const polygonArea = (points = []) => {
  if (!Array.isArray(points) || points.length < 3) return 0;
  let area = 0;
  for (let i = 0; i < points.length; i++) {
    const j = (i + 1) % points.length;
    area += points[i].x * points[j].y - points[j].x * points[i].y;
  }
  return Math.abs(area) / 2;
};

const distToSegment = (p, a, b) => {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
};

export const pointInPolygon = (pt, polygon = []) => {
  if (!Array.isArray(polygon) || polygon.length < 3) return false;
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i];
    const b = polygon[(i + 1) % polygon.length];
    if (distToSegment(pt, a, b) <= 0.15) return true;
  }
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x;
    const yi = polygon[i].y;
    const xj = polygon[j].x;
    const yj = polygon[j].y;
    const intersect =
      yi > pt.y !== yj > pt.y &&
      pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
};

const orient = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);

const properSegmentsCross = (a1, a2, b1, b2) => {
  const o1 = orient(a1, a2, b1);
  const o2 = orient(a1, a2, b2);
  const o3 = orient(b1, b2, a1);
  const o4 = orient(b1, b2, a2);
  return (
    ((o1 > EPS && o2 < -EPS) || (o1 < -EPS && o2 > EPS)) &&
    ((o3 > EPS && o4 < -EPS) || (o3 < -EPS && o4 > EPS))
  );
};

export const isPolygonInsideParent = (childPoints = [], parentPoints = []) => {
  if (childPoints.length < 3 || parentPoints.length < 3) return false;
  for (const pt of childPoints) {
    if (!pointInPolygon(pt, parentPoints)) return false;
  }
  for (let i = 0; i < childPoints.length; i++) {
    const c1 = childPoints[i];
    const c2 = childPoints[(i + 1) % childPoints.length];
    const mid = { x: (c1.x + c2.x) / 2, y: (c1.y + c2.y) / 2 };
    if (!pointInPolygon(mid, parentPoints)) return false;
    for (let j = 0; j < parentPoints.length; j++) {
      const p1 = parentPoints[j];
      const p2 = parentPoints[(j + 1) % parentPoints.length];
      if (properSegmentsCross(c1, c2, p1, p2)) return false;
    }
  }
  return true;
};

const clipPolygonHalfPlane = (polygon, lineA, lineB, keepSign) => {
  const side = (pt) =>
    keepSign * ((lineB.x - lineA.x) * (pt.y - lineA.y) - (lineB.y - lineA.y) * (pt.x - lineA.x));

  const intersect = (p1, p2) => {
    const d1 = side(p1);
    const d2 = side(p2);
    const denom = d1 - d2;
    if (Math.abs(denom) < EPS) return p1;
    const t = d1 / denom;
    return {
      x: Number((p1.x + t * (p2.x - p1.x)).toFixed(2)),
      y: Number((p1.y + t * (p2.y - p1.y)).toFixed(2)),
    };
  };

  const output = [];
  for (let i = 0; i < polygon.length; i++) {
    const curr = polygon[i];
    const prev = polygon[(i + polygon.length - 1) % polygon.length];
    const currIn = side(curr) >= -EPS;
    const prevIn = side(prev) >= -EPS;

    if (currIn) {
      if (!prevIn) output.push(intersect(prev, curr));
      output.push({ x: Number(curr.x.toFixed(2)), y: Number(curr.y.toFixed(2)) });
    } else if (prevIn) {
      output.push(intersect(prev, curr));
    }
  }

  // Deduplicate consecutive near-identical points
  const deduped = [];
  for (const pt of output) {
    const last = deduped[deduped.length - 1];
    if (!last || Math.hypot(pt.x - last.x, pt.y - last.y) > 0.05) {
      deduped.push(pt);
    }
  }
  if (
    deduped.length > 2 &&
    Math.hypot(deduped[0].x - deduped[deduped.length - 1].x, deduped[0].y - deduped[deduped.length - 1].y) <= 0.05
  ) {
    deduped.pop();
  }
  return deduped;
};

export const splitPolygonByLine = (polygon = [], lineA, lineB) => {
  if (!Array.isArray(polygon) || polygon.length < 3) return null;
  if (Math.hypot(lineB.x - lineA.x, lineB.y - lineA.y) < 0.5) return null;

  const left = clipPolygonHalfPlane(polygon, lineA, lineB, 1);
  const right = clipPolygonHalfPlane(polygon, lineA, lineB, -1);

  if (left.length < 3 || right.length < 3) return null;
  if (polygonArea(left) < 0.1 || polygonArea(right) < 0.1) return null;

  return [left, right];
};

export const translatePoints = (points = [], dx = 0, dy = 0) => {
  if (!points.length) return points;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  const clampedDx = Math.max(-minX, Math.min(100 - maxX, dx));
  const clampedDy = Math.max(-minY, Math.min(100 - maxY, dy));
  return points.map((p) => ({
    x: Number((p.x + clampedDx).toFixed(2)),
    y: Number((p.y + clampedDy).toFixed(2)),
  }));
};
