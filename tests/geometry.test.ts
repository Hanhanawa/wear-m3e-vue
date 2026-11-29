import { strict as assert } from "node:assert";
import { test } from "node:test";
import {
  gestureAxis,
  itemScale,
  listTransformation,
  normalizedPage,
  swipePage,
} from "../src/geometry.ts";
import { edgeGeometry, edgeSizes } from "../src/edge.ts";

test("normalizes controlled indices against the current page count", () => {
  assert.equal(normalizedPage(7, 4), 3);
  assert.equal(normalizedPage(-2, 4), 0);
  assert.equal(normalizedPage(Infinity, 4), 0);
  assert.equal(normalizedPage(2, 0), 0);
});

test("vertical and diagonal drags stay with the web scroller", () => {
  assert.equal(gestureAxis(2, 4, 8), null);
  assert.equal(gestureAxis(6, 30, 8), "y");
  assert.equal(gestureAxis(18, 18, 8), "y");
  assert.equal(gestureAxis(25, 5, 8), "x");
  assert.equal(gestureAxis(-25, 5, 8), "x");
});

test("a page settles on a single qualified swipe, with a host-scale-aware physical threshold", () => {
  assert.equal(swipePage(-12, 25, 192, 1), 0);
  assert.equal(swipePage(-31, 500, 192, 1), 0);
  assert.equal(swipePage(-31, 72, 192, 1), 1);
  assert.equal(swipePage(90, 400, 192, 1), -1);
  assert.equal(swipePage(-31, 72, 320, 1 / 0.6), 0);
  assert.equal(swipePage(-72, 300, 320, 1 / 0.6), 1);
});

test("centered medium rows remain full size, edge rows scale symmetrically", () => {
  for (const diameter of [192, 240]) {
    const effects = {
      height: 48,
      width: diameter * 0.84,
      diameter,
      edgeScale: 0.73,
    };
    const center = itemScale({ ...effects, center: diameter / 2 });
    assert.equal(center, 1);
    const leading = itemScale({ ...effects, center: diameter * 0.15 });
    assert.equal(leading, itemScale({ ...effects, center: diameter * 0.85 }));
    assert.ok(leading >= 0.5 && leading < center);
  }
});

test("list transformations use Wear edge values and transformed height", () => {
  for (const [diameter, edge] of [[192, 0.7], [240, 0.6]]) {
    const top = listTransformation(-52, 52, diameter, diameter);
    const bottom = listTransformation(diameter, 52, diameter, diameter);
    assert.deepEqual(top, bottom);
    assert.equal(top.scale, edge);
    assert.equal(top.alpha, 0.5);
    assert.equal(top.height, 52 * edge);
    const middle = listTransformation((diameter - 52) / 2, 52, diameter, diameter);
    assert.deepEqual(middle, { scale: 1, alpha: 1, height: 52 });
    const entering = listTransformation(-26, 52, diameter, diameter);
    assert.ok(entering.height > top.height && entering.height < middle.height);
  }
});

test("edge buttons retain a usable content window and fade before collapsing", () => {
  for (const width of [192, 240]) {
    for (const height of Object.values(edgeSizes)) {
      const geometry = edgeGeometry(width, height);
      assert.ok(geometry.contentWidth > 40);
      assert.equal(geometry.contentLeft * 2 + geometry.contentWidth, width);
      assert.equal(geometry.containerAlpha, 1);
      assert.equal(geometry.contentAlpha, 1);
      assert.ok(!geometry.path.includes("NaN"));
    }
    const collapsing = edgeGeometry(width, 20);
    assert.ok(collapsing.containerAlpha > 0 && collapsing.containerAlpha < 1);
    assert.equal(collapsing.contentAlpha, 0);
    assert.equal(edgeGeometry(width, 4).containerAlpha, 0);
    assert.equal(edgeGeometry(width, 0).path, "");
  }
});

// Dot placement moved out of geometry.ts into src/arcs.ts, where it is
// computed in logical dp from the measured screen diameter. The old
// `arcPoint(index, count)` test pinned coordinates in a fixed 240 unit space;
// `tests/arcs.test.ts` now pins the dp contract instead.
