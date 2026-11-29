export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function normalizedPage(index: number, count: number): number {
  return Number.isFinite(index)
    ? clamp(Math.round(index), 0, Math.max(0, count - 1))
    : 0;
}

export function gestureAxis(
  dx: number,
  dy: number,
  slop: number,
): "x" | "y" | null {
  const x = Math.abs(dx);
  const y = Math.abs(dy);
  if (Math.max(x, y) < slop) return null;
  if (x > y * 1.3) return "x";
  if (y > x * 1.15 || Math.max(x, y) >= slop * 2) return "y";
  return null;
}

export function swipePage(
  dx: number,
  elapsed: number,
  width: number,
  unit: number,
): -1 | 0 | 1 {
  const distance = Math.abs(dx);
  const fling =
    distance >= unit * 24 && distance / Math.max(elapsed, 1) >= unit * 0.35;
  if (!fling && distance < Math.max(unit * 32, width * 0.21)) return 0;
  return dx < 0 ? 1 : -1;
}

interface ItemGeometry {
  center: number;
  height: number;
  width: number;
  diameter: number;
  edgeScale: number;
}

/** CubicBezierEasing with y control points 0 and 1, used by the Wear specs. */
export function wearEasing(progress: number, x1 = 0.3, x2 = 0.7): number {
  const x = clamp(progress, 0, 1);
  if (x === 0 || x === 1) return x;
  let low = 0;
  let high = 1;
  for (let iteration = 0; iteration < 18; iteration += 1) {
    const t = (low + high) / 2;
    const at = 3 * (1 - t) ** 2 * t * x1 + 3 * (1 - t) * t * t * x2 + t ** 3;
    if (at < x) low = t;
    if (at >= x) high = t;
  }
  const t = (low + high) / 2;
  return 3 * (1 - t) * t * t + t ** 3;
}

/** ResponsiveTransformationSpec.kt:480-505; inputs are pre-transform dp. */
export function listTransformation(top: number, height: number, viewport: number, diameter: number, edgeScale?: number) {
  const screen = clamp((diameter - 192) / 48, 0, 1);
  const relativeHeight = height / viewport;
  const minHeight = 0.2 - 0.05 * screen;
  const maxHeight = 0.6 - 0.15 * screen;
  const sizeRatio = clamp((relativeHeight - minHeight) / (maxHeight - minHeight), 0, 1);
  const zone = Math.min(0.35 + 0.05 * screen + 0.2 * sizeRatio, (1 + relativeHeight) / 2);
  const progress = Math.min((top + height) / viewport, 1 - top / viewport) / zone;
  const eased = wearEasing(progress);
  const edge = edgeScale ?? 0.7 - 0.1 * screen;
  const scale = edge + (1 - edge) * eased;
  return { scale, alpha: 0.5 + 0.5 * eased, height: height * scale };
}

export function itemScale({
  center,
  height,
  diameter,
  edgeScale,
}: ItemGeometry): number {
  if (diameter <= 0) return 1;
  return listTransformation(center - height / 2, height, diameter, diameter, edgeScale).scale;
}

/**
 * Dot placement used to live here as `arcPoint(index, count)` on a hard-coded
 * 110 unit radius inside a 240 unit viewBox, which is exactly what made a "6
 * unit" dot become 4.96 dp on a 192 screen and 6.2 dp on a 240 one. It is
 * replaced by `pageIndicatorGeometry` in `src/arcs.ts`, which works in logical
 * dp and derives its radius from the measured screen diameter.
 */
