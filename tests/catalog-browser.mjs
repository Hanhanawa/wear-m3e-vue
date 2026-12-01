import assert from "node:assert/strict";
import { mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium } from "playwright";

const origin = process.env.WEAR_URL ?? "http://127.0.0.1:4289";
const output = process.env.WEAR_ARTIFACTS ?? "artifacts/catalog";
mkdirSync(output, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.WEAR_CHROMIUM || undefined,
  args: ["--no-sandbox"],
});
console.log(`Catalog Chromium ${browser.version()}`);
const failures = [];

// Exercise public props not exposed by the gallery, using the built package
// and Vue's browser runtime. These routes exist only in this test context.
const componentAssets = {
  "library.js": readFileSync(new URL("../dist/wear-m3e-vue.js", import.meta.url), "utf8"),
  "style.css": readFileSync(new URL("../dist/style.css", import.meta.url), "utf8"),
  "vue.js": readFileSync(createRequire(import.meta.url).resolve("vue/dist/vue.esm-browser.prod.js"), "utf8"),
};

async function setupComponents(components, scale = 1, dir = "ltr", reducedMotion = "reduce") {
  const page = await browser.newPage({
    viewport: { width: 240, height: 240 },
    reducedMotion,
  });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route(`${origin}/__component-test/**`, (route) => {
    const name = new URL(route.request().url()).pathname.split("/").pop();
    return route.fulfill({
      contentType: name === "style.css" ? "text/css" : name ? "text/javascript" : "text/html",
      body: name ? componentAssets[name] : `<!doctype html>
        <style>html,body{margin:0}#host{width:${240 / scale}px;height:${240 / scale}px;transform:scale(${scale});transform-origin:0 0}</style>
        <link rel="stylesheet" href="style.css">
        <script type="importmap">{"imports":{"vue":"./vue.js"}}</script>
        <div id="host"></div>`,
    });
  });
  await page.goto(`${origin}/__component-test/`);
  await page.evaluate(async ({ components, scale, dir }) => {
    const { createApp, h, reactive } = await import("./vue.js");
    const library = await import("./library.js");
    window.components = reactive(components);
    function renderComponent({ name, props, slots }, index) {
      return h(library[name], { ...props, key: index }, Object.fromEntries(
        Object.entries(slots ?? {}).map(([name, value]) =>
          [name, () => typeof value === "string" ? value : value.map(renderComponent)],
        ),
      ));
    }
    createApp({
      render: () => h(library.WearScaffold, { hostScale: scale, dir }, {
        default: () => window.components.map(renderComponent),
      }),
    }).mount("#host");
  }, { components, scale, dir });
  return { page, errors };
}

function near(actual, expected) {
  assert.ok(Math.abs(actual - expected) < 0.1, `expected ${expected}, got ${actual}`);
}

for (const scale of [1, 0.6]) {
  await check(`fish-eye layout, reverse scroll and reduced motion ${scale}`, async () => {
    const { page, errors } = await setupComponents([
      { name: "WearMaterialTheme", slots: { default: [
        { name: "WearList", props: { label: "Transforming rows" }, slots: { default:
          Array.from({ length: 24 }, (_, index) => ({ name: "WearListItem", props: { effect: "surface" }, slots: {
            default: [{ name: "WearButton", slots: { default: `Row ${index}`, detail: index % 3 ? "Detail" : "Longer detail across multiple lines" } }],
          } })),
        } },
      ] } },
    ], scale, "ltr", "no-preference");
    const viewport = page.locator(".wear-list-viewport");
    await page.waitForFunction(() => Number(document.querySelector(".wear-list-item").style.getPropertyValue("--wear-item-scale")) < 1);
    await viewport.evaluate((element) => { element.scrollTop = 220; });
    await page.waitForTimeout(120);
    const geometry = await page.locator(".wear-list-item").evaluateAll((rows) => rows.map((row) => ({
      layout: parseFloat(getComputedStyle(row).height),
      content: row.firstElementChild.offsetHeight,
      scale: Number(row.style.getPropertyValue("--wear-item-scale")),
      top: row.offsetTop,
    })));
    assert.ok(geometry.every((row) => row.scale >= 0.9 && row.scale <= 1));
    assert.ok(geometry.some((row) => row.scale < 0.95));
    assert.ok(geometry.some((row) => row.scale > 0.99));
    for (let index = 0; index < geometry.length; index += 1) {
      const row = geometry[index];
      near(row.layout, Math.max(48 / scale, row.content * row.scale));
      if (index) assert.ok(row.top >= geometry[index - 1].top + geometry[index - 1].layout - 1);
    }
    const settled = await viewport.evaluate((element) => element.scrollTop);
    await page.waitForTimeout(150);
    assert.ok(Math.abs(await viewport.evaluate((element) => element.scrollTop) - settled) < 1, "layout must not drift while idle");
    await viewport.evaluate((element) => { element.scrollTop -= 80; });
    await page.waitForTimeout(120);
    assert.ok(await viewport.evaluate((element) => element.scrollTop) < settled);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.waitForFunction(() => [...document.querySelectorAll(".wear-list-item")].every(row => row.style.getPropertyValue("--wear-item-scale") === "1"));
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.waitForFunction(() => [...document.querySelectorAll(".wear-list-item")].some(row => Number(row.style.getPropertyValue("--wear-item-scale")) < 1));
    await page.evaluate(() => {
      window.components[0].slots.default[0].props.edgeScale = 0.75;
    });
    await page.waitForFunction(() => [...document.querySelectorAll(".wear-list-item")].some(row => Number(row.style.getPropertyValue("--wear-item-scale")) === 0.75));
    assert.deepEqual(errors, []);
    await page.close();
  });
}

await check("edge geometry, content window and continuous collapse", async () => {
  const { page, errors } = await setupComponents([
    { name: "WearEdgeButton", props: { edgeSize: "small", style: { position: "absolute", bottom: "0" } }, slots: { default: "Done" } },
  ], 0.6);
  for (const [size, height] of [["extra-small", 46], ["small", 56], ["medium", 70], ["large", 96]]) {
    await page.evaluate((size) => { window.components[0].props.edgeSize = size; }, size);
    await page.waitForFunction((height) => Math.abs(document.querySelector(".wear-edge-shape").viewBox.baseVal.height - height) < 0.1, height);
    const face = await page.locator(".wear-button-face").boundingBox();
    near(face.height, height);
    near(face.y + face.height, 237);
    const shape = await page.locator(".wear-edge-shape > path").evaluate((path) => {
      const { width, height } = path.ownerSVGElement.viewBox.baseVal;
      const length = path.getTotalLength();
      return Array.from({ length: 41 }, (_, index) => {
        const point = path.getPointAtLength(length * index / 40);
        return Math.hypot(point.x - width / 2, point.y + width - 3 - height - width / 2);
      });
    });
    assert.ok(Math.max(...shape) <= 120.2, `shape outside screen: ${Math.max(...shape)}`);
  }
  await page.evaluate(() => {
    window.components[0].props.style["--wear-edge-distance"] = "125px";
  });
  await page.waitForFunction(() => Number(document.querySelector("button").style.getPropertyValue("--wear-edge-content-alpha")) === 0);
  const opacity = await page.locator("button").evaluate((element) => Number(element.style.getPropertyValue("--wear-edge-alpha")));
  assert.ok(opacity > 0 && opacity < 1);
  await page.evaluate(() => {
    window.components[0].props.edgeSize = "small";
    window.components[0].props.style["--wear-edge-distance"] = "30px";
  });
  await page.waitForFunction(() => Math.abs(document.querySelector(".wear-edge-shape").viewBox.baseVal.height - 38) < 0.1);
  const face = await page.locator(".wear-button-face").boundingBox();
  const label = await page.locator(".wear-button-label").boundingBox();
  near(label.y + label.height / 2, face.y + face.height / 2 - 1);
  await page.evaluate(() => {
    window.components[0].props.style["--wear-edge-distance"] = "1000px";
  });
  await page.waitForFunction(() => document.querySelector("button").dataset.collapsed === "true");
  assert.equal(await page.locator("button").getAttribute("inert"), "");
  assert.equal(await page.evaluate(() => document.elementFromPoint(120, 238)?.closest("button") !== null), false);
  assert.deepEqual(errors, []);
  await page.close();
});

for (const dir of ["ltr", "rtl"]) {
  await check(`pager draws both pages during drag and settles continuously ${dir}`, async () => {
    const { page, errors } = await setupComponents([
      { name: "WearPager", props: { pages: [{ id: "a", label: "First" }, { id: "b", label: "Second" }] }, slots: {
        a: [{ name: "WearAnimatedPage", props: { active: true }, slots: { default: "First" } }],
        b: [{ name: "WearAnimatedPage", props: { active: false }, slots: { default: "Second" } }],
      } },
    ], 1, dir, "no-preference");
    const cdp = await page.context().newCDPSession(page);
    const start = dir === "ltr" ? 180 : 60;
    const end = dir === "ltr" ? 110 : 130;
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: start, y: 120, id: 1 }] });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: end, y: 120, id: 1 }] });
    const states = await page.locator(".wear-pane").evaluateAll((panes) => panes.map((pane) => ({
      scale: Number(pane.style.getPropertyValue("--wear-page-scale")),
      scrim: Number(pane.style.getPropertyValue("--wear-page-scrim")),
      content: getComputedStyle(pane.querySelector(".wear-animated-page")).opacity,
    })));
    assert.ok(states.every((state) => state.scale > 0.55 && state.scale < 1));
    assert.ok(states.every((state) => state.scrim > 0 && state.content === "1"));
    await page.screenshot({ path: join(output, `pager-drag-${dir}.png`) });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchCancel", touchPoints: [] });
    await page.waitForFunction(() => document.querySelector('.wear-pane[data-active="true"]').style.getPropertyValue("--wear-page-scale") === "1");
    assert.equal(await page.locator('.wear-pane[data-active="true"]').getAttribute("aria-label"), "First");
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: start, y: 120, id: 1 }] });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: end, y: 120, id: 1 }] });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await page.waitForFunction(() => document.querySelector('.wear-pane[data-active="true"]').style.getPropertyValue("--wear-page-scale") === "1");
    assert.equal(await page.locator('.wear-pane[data-active="true"]').getAttribute("aria-label"), "Second");
    assert.deepEqual(errors, []);
    await page.close();
  });
}

for (const [scale, dir] of [[1, "ltr"], [0.6, "ltr"], [0.6, "rtl"]]) {
  await check(`horizontal pager follows small held movements before release ${scale} ${dir}`, async () => {
    const { page, frame, errors } = await setup("horizontal", 240, scale, 1, dir);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await frame.locator('.wear-theme[data-reduced-motion="false"]').waitFor();
    const cdp = await page.context().newCDPSession(page);
    const sign = dir === "ltr" ? -1 : 1;
    const start = dir === "ltr" ? 180 : 60;
    const pager = frame.locator(".wear-pager");
    const current = pager.locator('.wear-pane[data-active="true"]');
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchStart", touchPoints: [{ x: start, y: 120, id: 1 }],
    });
    for (const distance of [3, 6, 9, 12]) {
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchMove", touchPoints: [{ x: start + sign * distance, y: 120, id: 1 }],
      });
      await page.evaluate(() => new Promise(requestAnimationFrame));
    }
    await frame.waitForFunction(() => document.querySelector(".wear-pager").dataset.dragging === "true");
    const shift = await current.evaluate((element) => parseFloat(element.style.getPropertyValue("--wear-page-shift")));
    near(shift, sign * 5);
    assert.equal(await current.getAttribute("aria-label"), "First");
    const heldTransform = await current.evaluate((element) => getComputedStyle(element).transform);
    await page.waitForTimeout(100);
    assert.equal(await current.evaluate((element) => getComputedStyle(element).transform), heldTransform);
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove", touchPoints: [{ x: start + sign * 9, y: 120, id: 1 }],
    });
    near(await current.evaluate((element) => parseFloat(element.style.getPropertyValue("--wear-page-shift"))), sign * 3.75);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await frame.waitForFunction(() => document.querySelector('.wear-pane[data-active="true"]').style.getPropertyValue("--wear-page-scale") === "1");
    assert.equal(await current.getAttribute("aria-label"), "First");
    assert.deepEqual(errors, []);
    await page.close();
  });
}

await check("navigation retains outgoing content for entry and return transitions", async () => {
  const { page, errors } = await setupComponents([
    { name: "WearNavigation", props: { modelValue: [{ id: "root", route: "root", label: "Root" }] }, slots: { root: "Root", detail: "Detail" } },
  ], 1, "ltr", "no-preference");
  await page.evaluate(() => {
    const props = window.components[0].props;
    props["onUpdate:modelValue"] = (value) => { props.modelValue = value; };
    props.modelValue.push({ id: "detail", route: "detail", label: "Detail" });
  });
  const entry = page.locator('.wear-navigation-entry[aria-label="Detail"]');
  await entry.waitFor();
  await page.waitForTimeout(100);
  const during = await entry.evaluate((element) => getComputedStyle(element).transform);
  assert.notEqual(during, "none");
  await page.screenshot({ path: join(output, "navigation-enter.png") });
  await page.waitForTimeout(300);
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await page.waitForTimeout(60);
  assert.equal(await entry.count(), 1);
  assert.notEqual(await entry.locator(".wear-dismiss").evaluate((element) => getComputedStyle(element).display), "none");
  assert.equal(await entry.getAttribute("inert"), "");
  await entry.waitFor({ state: "detached" });
  assert.equal(await page.locator('.wear-navigation-entry[data-active="true"]').getAttribute("aria-label"), "Root");
  assert.deepEqual(errors, []);
  await page.close();
});

await check("animated virtual list centers a distant item and keeps its anchor", async () => {
  const { page, frame, errors } = await setup("lazy");
  await frame.evaluate(() => {
    window.resizeErrors = [];
    window.addEventListener("error", (event) => window.resizeErrors.push(event.message));
  });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const jump = frame.getByRole("button", { name: "Jump to record 151" });
  await centered(jump);
  await jump.click();
  const row = frame.getByText("Record 151", { exact: true }).locator("xpath=ancestor::*[contains(@class,'wear-list-item')]");
  await row.waitFor();
  await page.waitForTimeout(200);
  const box = await row.boundingBox();
  const scales = await frame.locator('.wear-virtual-list .wear-list-item').evaluateAll((rows) =>
    rows.map((row) => Number(row.style.getPropertyValue("--wear-item-scale"))),
  );
  assert.ok(scales.every((scale) => scale >= 0.9 && scale <= 1), scales);
  assert.ok(Math.abs(box.y + box.height / 2 - 120) < 3, JSON.stringify(box));
  assert.ok((await frame.locator(".wear-virtual-row").count()) < 30);
  await page.waitForTimeout(100);
  near((await row.boundingBox()).y, box.y);
  assert.deepEqual(await frame.evaluate(() => window.resizeErrors), []);
  assert.deepEqual(errors, []);
  await page.close();
});

for (const [diameter, scale] of [[240, 1], [192, 0.6]]) {
await check(`screen edge fits content and respects its outline ${diameter} ${scale}`, async () => {
  const { page, frame, errors } = await setup("buttons", diameter, scale);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const viewport = frame.locator('.wear-navigation-entry[data-active="true"] .wear-list-viewport');
  const edge = frame.locator('.wear-screen-edge .wear-button');
  assert.equal(await edge.isVisible(), false);
  await viewport.evaluate((element) => { element.scrollTop = element.scrollHeight; });
  await page.waitForTimeout(120);
  near((await edge.boundingBox()).height, 62);
  assert.equal(await edge.evaluate((button) => {
    const rect = button.getBoundingClientRect();
    const unit = parseFloat(getComputedStyle(button).getPropertyValue("--wear-unit"));
    const hit = document.elementFromPoint(rect.left + rect.width * 0.12, rect.top + 21 * unit);
    return button.contains(hit);
  }), false, "the transparent area outside the outline must not intercept clicks");
  await page.screenshot({ path: join(output, "edge-expanded.png") });
  await viewport.evaluate((element) => { element.scrollTop -= 20; });
  await page.waitForTimeout(120);
  const height = (await edge.boundingBox()).height;
  assert.ok(height > 10 && height < 60, `collapsed height ${height}`);
  await viewport.evaluate((element, scale) => {
    element.firstElementChild.style.paddingBottom = `${30 / scale}px`;
    element.scrollTop = element.scrollHeight;
  }, scale);
  await page.waitForTimeout(120);
  const last = await viewport.locator(".wear-list-item").last().boundingBox();
  const button = await edge.boundingBox();
  assert.ok(button.y - last.y - last.height >= 15, "edge button must follow the actual last row even with custom padding");
  near(button.y + button.height, diameter);
  assert.deepEqual(errors, []);
  await page.close();
});
}

await check("slider endpoints, switch stroke, curved dp and complete type roles", async () => {
  const { page, errors } = await setupComponents([
    { name: "WearSlider", props: { label: "Level", modelValue: 0, min: 0, max: 40, step: 10, segmented: true } },
    { name: "WearSwitchButton", props: { modelValue: true }, slots: { default: "Switch" } },
    { name: "WearCurvedBox", props: { size: 24, radius: 60 } },
    { name: "WearText", props: { role: "numeralMedium" }, slots: { default: "42" } },
    { name: "WearTextButton", props: { disabled: true }, slots: { default: "Go" } },
    { name: "WearLevelIndicator", props: { value: 50 } },
  ], 0.6);
  assert.equal(await page.locator(".wear-slider-separator").count(), 3);
  near((await page.locator(".wear-slider-fill").boundingBox()).width, 0);
  await page.evaluate(() => { window.components[0].props.modelValue = 40; });
  near((await page.locator(".wear-slider-fill").boundingBox()).width, (await page.locator(".wear-slider-track").boundingBox()).width);
  assert.equal(await page.locator(".wear-selection-mark svg").evaluate((element) => getComputedStyle(element).strokeWidth), "2px");
  near((await page.locator(".wear-curved-box").boundingBox()).width, 24);
  const numeral = await page.locator(".wear-text").evaluate((element) => ({ size: getComputedStyle(element).fontSize, line: getComputedStyle(element).lineHeight }));
  assert.equal(numeral.size, numeral.line);
  assert.equal(await page.locator('.wear-button:disabled .wear-button-face').evaluate((element) => getComputedStyle(element).backgroundColor), "rgba(0, 0, 0, 0)");
  const radius = await page.locator('.wear-progress[data-variant="level"] path').first().getAttribute("d");
  assert.match(radius, /A115 115/);
  assert.deepEqual(errors, []);
  await page.close();
});

await check("navigation can leave edge gestures to the host", async () => {
  const { page, errors } = await setupComponents([
    { name: "WearNavigation", props: {
      modelValue: [{ id: "root", route: "root", label: "Root" }, { id: "detail", route: "detail", label: "Detail" }],
      swipeEnabled: false,
      showBackButton: false,
    }, slots: { root: "Root", detail: "Detail" } },
  ]);
  await page.evaluate(() => {
    window.components[0].props["onUpdate:modelValue"] = (value) => {
      window.components[0].props.modelValue = value;
    };
  });
  await swipe(page, [6, 120], [160, 120]);
  assert.equal(await page.locator(".wear-navigation-entry").count(), 2);
  assert.equal(await page.locator(".wear-dismiss-access").count(), 0);
  await page.locator('.wear-navigation-entry[data-active="true"]').focus();
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => document.querySelectorAll(".wear-navigation-entry").length === 1);
  assert.deepEqual(errors, []);
  await page.close();
});

await check("slow horizontal drag reserves the first cancelable move", async () => {
  const { page, errors } = await setupComponents([
    { name: "WearPager", props: { pages: [{ id: "a", label: "A" }, { id: "b", label: "B" }] }, slots: { a: "A", b: "B" } },
  ], 0.6);
  const reserved = await page.locator(".wear-pager").evaluate((target) => {
    const rect = target.getBoundingClientRect();
    function gesture(dx, dy, edge = false) {
      const x = edge ? rect.left + 1 : rect.left + rect.width / 2;
      const y = rect.top + rect.height / 2;
      const touch = (x, y) => new Touch({ identifier: 1, target, clientX: x, clientY: y });
      target.dispatchEvent(new TouchEvent("touchstart", { bubbles: true, cancelable: true, touches: [touch(x, y)] }));
      const nativeAllowed = target.dispatchEvent(new TouchEvent("touchmove", { bubbles: true, cancelable: true, touches: [touch(x + dx, y + dy)] }));
      target.dispatchEvent(new TouchEvent("touchcancel", { bubbles: true, changedTouches: [touch(x + dx, y + dy)] }));
      return !nativeAllowed;
    }
    return { horizontal: gesture(-6, 0), vertical: gesture(0, 6), unavailable: gesture(6, 0), edge: gesture(-6, 0, true) };
  });
  assert.deepEqual(reserved, { horizontal: true, vertical: false, unavailable: false, edge: false });
  assert.deepEqual(errors, []);
  await page.close();
});

for (const scale of [1, 0.6]) {
  await check(`clock stays inside the screen at host scale ${scale}`, async () => {
    const { page, errors } = await setupComponents([
      { name: "WearTimeText", props: { locale: "en-US" } },
    ], scale);
    const text = page.locator(".wear-time svg text");
    await text.waitFor();
    const box = await text.boundingBox();
    assert.ok(box.y >= 0, `clock top ${box.y}`);
    assert.ok(box.x >= 0 && box.x + box.width <= 240);
    assert.deepEqual(errors, []);
    await page.close();
  });
}

for (const scale of [1, 0.8, 0.6]) {
  await check(`progress dp, dots and resizing at host scale ${scale}`, async () => {
    const { page, errors } = await setupComponents([
      { name: "WearCircularProgressIndicator", props: { size: 80, stroke: 12, value: 65 } },
      { name: "WearLinearProgressIndicator", props: { value: 100 } },
      { name: "WearPageIndicator", props: { count: 4 } },
    ], scale);
    const ring = page.locator('.wear-progress[data-variant="circular"]');
    const box = await ring.boundingBox();
    near(box.width, 80);
    near(box.height, 80);
    near(await ring.locator(".wear-progress-active").evaluate((path) => {
      const matrix = path.getScreenCTM();
      return parseFloat(getComputedStyle(path).strokeWidth) * Math.hypot(matrix.a, matrix.b);
    }), 12);

    const line = page.locator(".wear-progress-line");
    const track = await line.boundingBox();
    const fill = await line.locator(".wear-progress-line-active").boundingBox();
    near(track.width, 236);
    near(fill.width, track.width);
    near(fill.x, track.x);
    assert.equal(await line.locator(".wear-progress-line-dot").count(), 0);

    await page.evaluate(() => {
      window.components[0].props.value = 1;
      window.components[1].props.value = 65;
    });
    const dot = ring.locator(".wear-progress-dot");
    await dot.waitFor();
    const paint = await dot.evaluate((element) => ({
      fill: getComputedStyle(element).fill,
      stroke: getComputedStyle(element).stroke,
      radius: element.r.baseVal.value,
    }));
    assert.notEqual(paint.fill, "none");
    assert.equal(paint.stroke, "none");
    assert.ok(paint.radius > 0 && paint.radius < 1);

    await page.evaluate((scale) => {
      const host = document.querySelector("#host");
      host.style.width = `${192 / scale}px`;
      host.style.height = `${192 / scale}px`;
    }, scale);
    await page.waitForFunction(() => {
      const svg = document.querySelector(".wear-page-indicator");
      return Math.abs(svg.viewBox.baseVal.width - 192) < 0.1;
    });
    const endDot = await line.locator(".wear-progress-line-dot").boundingBox();
    const resized = await line.boundingBox();
    near(resized.width, 188);
    near(resized.x + resized.width - endDot.x - endDot.width, 4);
    assert.deepEqual(errors, []);
    await page.close();
  });
}

for (const dir of ["ltr", "rtl"]) {
  await check(`page and level directions and upright lower text ${dir}`, async () => {
    const { page, errors } = await setupComponents([
      { name: "WearPageIndicator", props: { count: 4, dir } },
      { name: "WearLevelIndicator", props: { value: 65 } },
      { name: "WearCurvedText", props: { text: "Bottom arc", position: "bottom" } },
    ], 1, dir);
    const indicator = page.locator(".wear-page-indicator");
    const coordinates = () => indicator.locator(".wear-page-indicator-dot").evaluateAll((dots) =>
      dots.map((dot) => {
        const point = new DOMPoint(dot.cx.baseVal.value, dot.cy.baseVal.value).matrixTransform(dot.getScreenCTM());
        return { x: point.x, y: point.y };
      }),
    );
    const horizontal = await coordinates();
    assert.equal(horizontal[0].x < horizontal[3].x, dir === "ltr");
    const level = page.locator('.wear-progress[data-variant="level"] .wear-progress-active');
    const side = await level.boundingBox();
    assert.equal(side.x + side.width / 2 < 120, dir === "ltr");

    await page.evaluate(() => {
      window.components[0].props.orientation = "vertical";
      window.components[1].props.side = "end";
    });
    const vertical = await coordinates();
    assert.ok(vertical[0].y < vertical[3].y);
    const otherSide = await level.boundingBox();
    assert.equal(otherSide.x + otherSide.width / 2 < 120, dir === "rtl");
    const rotation = await page.locator(".wear-curved-text text").evaluate((text) =>
      text.getRotationOfChar(Math.floor(text.getNumberOfChars() / 2)),
    );
    assert.ok(Math.abs(((rotation + 540) % 360) - 180) < 20, `glyph rotation ${rotation}`);
    assert.deepEqual(errors, []);
    await page.close();
  });
}

await check("small button faces, disabled slots and explicit type roles", async () => {
  const { page, errors } = await setupComponents([
    { name: "WearIconButton", props: { size: "extra-small" }, slots: { icon: "+" } },
    { name: "WearIconButton", props: { size: "small" }, slots: { icon: "+" } },
    { name: "WearFilledTonalButton", props: { disabled: true }, slots: { default: "Disabled", icon: "+", detail: "Details" } },
    { name: "WearRadioButton", props: { modelValue: true, disabled: true }, slots: { default: "Selected" } },
    { name: "WearText", props: { role: "titleSmall", variant: "display" }, slots: { default: "Title" } },
  ]);
  for (const [size, expected] of [["extra-small", 32], ["small", 48]]) {
    const button = page.locator(`.wear-button[data-size="${size}"]`);
    const target = await button.boundingBox();
    const face = await button.locator(".wear-button-face").boundingBox();
    near(target.width, 48);
    near(target.height, 48);
    near(face.width, expected);
    near(face.height, expected);
    near(face.x + face.width / 2, target.x + target.width / 2);
    near(face.y + face.height / 2, target.y + target.height / 2);
  }
  const button = page.locator(".wear-button:disabled");
  const content = await button.locator(".wear-button-face").evaluate((e) => getComputedStyle(e).color);
  for (const selector of [".wear-button-icon", ".wear-button-detail"])
    assert.equal(await button.locator(selector).evaluate((e) => getComputedStyle(e).color), content);
  assert.equal(await button.locator(".wear-button-detail").evaluate((e) => getComputedStyle(e).opacity), "1");
  const container = await button.locator(".wear-button-face").evaluate((e) => getComputedStyle(e).backgroundColor);
  const radio = await page.locator(".wear-selection-mark").evaluate((e) => ({
    border: getComputedStyle(e).borderColor,
    dot: getComputedStyle(e, "::after").backgroundColor,
  }));
  assert.equal(radio.border, container);
  assert.equal(radio.dot, container);
  const text = await page.locator(".wear-text").evaluate((e) => ({
    size: getComputedStyle(e).fontSize,
    weight: getComputedStyle(e).fontWeight,
  }));
  assert.deepEqual(text, { size: "14px", weight: "550" });
  assert.deepEqual(errors, []);
  await page.close();
});

async function setup(
  section,
  diameter = 240,
  scale = 1,
  font = 1,
  dir = "ltr",
) {
  const page = await browser.newPage({
    viewport: { width: diameter, height: diameter },
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: true,
    reducedMotion: "reduce",
  });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route(`${origin}/__catalog-host`, (route) =>
    route.fulfill({
      contentType: "text/html",
      body: `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;overflow:hidden;background:#000}iframe{border:0;width:${diameter / scale}px;height:${diameter / scale}px;transform-origin:0 0;transform:scale(${scale})}</style><iframe title="Watch" src="/?catalog&section=${section}&scale=${scale}&text=${font}&dir=${dir}"></iframe>`,
    }),
  );
  await page.goto(`${origin}/__catalog-host`);
  const frame = page.frames().find((entry) => entry.parentFrame());
  await frame.locator(".wear-navigation-entry[data-active=true]").waitFor();
  return { page, frame, errors };
}

async function centered(locator) {
  await locator.evaluate((element) =>
    element.scrollIntoView({ block: "center", inline: "nearest" }),
  );
}

async function check(name, run) {
  try {
    await run();
    console.log(`PASS ${name}`);
  } catch (error) {
    failures.push(name);
    console.error(`FAIL ${name}\n${error.stack}`);
  }
}

for (const name of ["WearButton", "WearCard", "WearSwitchButton"]) {
  await check(`held press feedback and cancellation ${name}`, async () => {
    const { page, errors } = await setupComponents([{ name, props: { actionable: true, style: 'position:absolute;top:75px;left:35px;width:170px' }, slots: { default: "Hold me" } }], 1, "ltr", "no-preference");
    await page.evaluate(() => { window.clicks = 0; window.components[0].props.onClick = () => window.clicks++; });
    const target = page.getByText("Hold me", { exact: true });
    const box = await target.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(650);
    assert.equal(await page.locator('.wear-press-ripple').count(), 1);
    assert.equal(await page.locator('.wear-press-ripple').evaluate(el => getComputedStyle(el, '::before').opacity), '0.1');
    assert.equal(await page.evaluate(() => window.clicks), 0);
    await page.screenshot({ path: join(output, `press-${name}.png`) });
    await page.mouse.up();
    await page.waitForFunction(() => !document.querySelector('.wear-press-ripple'));
    assert.ok(await page.evaluate(() => window.clicks > 0));
    await page.mouse.down();
    await page.mouse.move(120, 150);
    await page.waitForFunction(() => !document.querySelector('.wear-press-ripple'));
    await page.mouse.up();
    await page.evaluate(() => { window.components[0].props.disabled = true; });
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    assert.equal(await page.locator('.wear-press-ripple').count(), 0);
    await page.mouse.up();
    assert.deepEqual(errors, []);
    await page.close();
  });
}

await check("split feedback stays in its action zone and static cards stay quiet", async () => {
  const { page, errors } = await setupComponents([
    { name: "WearSplitSwitchButton", props: { style: 'position:absolute;top:60px;left:20px;width:200px' }, slots: { default: "Split" } },
    { name: "WearCard", props: { style: 'position:absolute;top:130px;left:20px;width:200px' }, slots: { default: "Static" } },
  ]);
  for (const zone of ['.wear-selection-main', '.wear-selection-end']) {
    const box = await page.locator(zone).boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    assert.equal(await page.locator(`${zone} .wear-press-ripple`).count(), 1);
    await page.mouse.up();
  }
  await page.getByText('Static').hover();
  await page.mouse.down();
  assert.equal(await page.locator('.wear-press-ripple').count(), 0);
  await page.mouse.up();
  assert.deepEqual(errors, []);
  await page.close();
});

await check("picker columns share typography and activate independently", async () => {
  const { page, frame, errors } = await setup('pickers');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const opener = frame.getByRole('button', { name: /^Date/ });
  await centered(opener); await opener.tap();
  const group = frame.locator('.wear-date-picker');
  await group.waitFor();
  await page.waitForTimeout(350);
  assert.equal(await group.locator('[data-read-only="false"]').count(), 1);
  const sizes = await group.locator('[aria-selected=true]').evaluateAll(elements => elements.map(el => getComputedStyle(el).fontSize));
  assert.equal(new Set(sizes).size, 1);
  assert.ok(parseFloat(sizes[0]) >= 30);
  assert.equal(await group.locator('[aria-selected=true]').first().evaluate(el => getComputedStyle(el).backgroundColor), 'rgba(0, 0, 0, 0)');
  const month = group.getByRole('listbox', { name: 'Month' });
  await month.tap();
  assert.equal(await group.locator('[data-read-only="false"]').getAttribute('data-part'), 'month');
  assert.equal(await group.locator('[data-read-only=true] [role=option]:not([aria-selected=true])').first().evaluate(el => getComputedStyle(el).visibility), 'hidden');
  await month.press('ArrowDown');
  await page.waitForTimeout(180);
  const scales = await month.locator('.wear-picker-option').evaluateAll(options => options.map(el => Number(el.style.getPropertyValue('--wear-option-scale'))));
  assert.ok(scales.some(scale => scale >= 0.449 && scale < 0.95));
  assert.ok(scales.some(scale => scale > 0.99));
  await page.screenshot({ path: join(output, 'picker-columns.png') });
  assert.deepEqual(errors, []); await page.close();
});

await check("dialog entry, interrupted exit, native result shapes and phone progress", async () => {
  const { page, errors } = await setupComponents([
    { name: 'WearSuccessConfirmationDialog', props: { modelValue: false, title: 'Saved', duration: 0 } },
  ], 1, 'ltr', 'no-preference');
  await page.evaluate(() => { window.components[0].props.modelValue = true; });
  await page.locator('dialog[open]').waitFor();
  await page.waitForTimeout(50);
  assert.ok(await page.locator('.wear-dialog-content').evaluate(el => Number(getComputedStyle(el).opacity) < 1));
  await page.waitForTimeout(500);
  assert.equal(await page.locator('.wear-confirmation').getAttribute('data-linear'), 'false');
  const hero = await page.locator('.wear-confirmation-hero').boundingBox();
  const icon = await page.locator('.wear-confirmation-icon').boundingBox();
  near(icon.x + icon.width / 2, hero.x + hero.width / 2);
  near(icon.y + icon.height / 2, hero.y + hero.height / 2);
  near(hero.width, 240 * 0.537);
  const shape = await page.locator('.wear-confirmation-shape').evaluate(el => ({width:parseFloat(getComputedStyle(el).width),height:parseFloat(getComputedStyle(el).height)}));
  near(shape.height, 240 * 0.648);
  await page.screenshot({ path: join(output, 'confirmation-success.png') });
  await page.evaluate(() => { window.components[0].props.modelValue = false; });
  await page.waitForTimeout(50);
  assert.equal(await page.locator('dialog[open]').count(), 1);
  await page.evaluate(() => { window.components[0].props.modelValue = true; });
  await page.waitForTimeout(300);
  assert.equal(await page.locator('dialog[open]').count(), 1);
  await page.evaluate(() => { window.components[0] = { name: 'WearOpenOnPhoneDialog', props: { modelValue: true, title: 'Continue on phone', duration: 1200 } }; });
  await page.locator('.wear-phone-progress').waitFor();
  await page.waitForTimeout(300);
  const progress = await page.locator('.wear-phone-progress').getAttribute('aria-valuenow');
  assert.ok(Number(progress) > 0 && Number(progress) < 1, progress);
  await page.screenshot({ path: join(output, 'confirmation-phone.png') });
  await page.waitForFunction(() => document.querySelector('.wear-confirmation')?.dataset.final === 'true');
  await page.locator('dialog[open]').waitFor({state:'hidden'});
  await page.evaluate(() => { window.components[0] = { name: 'WearDialog', props: { modelValue: true, label: 'Settings' }, slots: { default: [{ name: 'WearToggleButton', slots: { default: 'Keep setting' } }] } }; });
  await page.getByRole('button', { name: 'Keep setting' }).click();
  await page.evaluate(() => { window.components[0].props.modelValue = false; });
  await page.locator('dialog[open]').waitFor({state:'hidden'});
  await page.evaluate(() => { window.components[0].props.modelValue = true; });
  assert.equal(await page.getByRole('button', { name: 'Keep setting' }).getAttribute('aria-pressed'), 'true');
  assert.deepEqual(errors, []); await page.close();
});

await check("confirmation handoff keeps one modal and restores the original opener", async () => {
  const { page, errors } = await setupComponents([
    { name: "WearButton", props: { style: "position:absolute;top:140px;left:60px;width:280px" }, slots: { default: "Open confirmation" } },
    { name: "WearAlertDialog", props: { modelValue: false, title: "Save changes?" } },
    { name: "WearSuccessConfirmationDialog", props: { modelValue: false, title: "Saved", duration: 0 } },
  ], 0.6, "ltr", "no-preference");
  await page.evaluate(() => {
    const [button, alert, result] = window.components;
    window.confirmations = 0;
    window.cancellations = 0;
    window.modalCounts = [];
    button.props.onClick = () => { alert.props.modelValue = true; };
    alert.props["onUpdate:modelValue"] = value => { alert.props.modelValue = value; };
    alert.props.onConfirm = () => { window.confirmations++; result.props.modelValue = true; };
    alert.props.onCancel = () => { window.cancellations++; };
    result.props["onUpdate:modelValue"] = value => { result.props.modelValue = value; };
    const observe = () => {
      window.modalCounts.push(document.querySelectorAll("dialog:modal").length);
      requestAnimationFrame(observe);
    };
    requestAnimationFrame(observe);
  });
  const opener = page.getByRole("button", { name: "Open confirmation" });
  for (let cycle = 0; cycle < 2; cycle++) {
    await opener.click();
    await page.getByRole("button", { name: "Confirm", exact: true }).click();
    const result = page.getByRole("dialog", { name: "Saved" });
    await result.waitFor();
    assert.equal(await page.locator("dialog[open]").count(), 1);
    await page.waitForTimeout(300);
    assert.equal(await result.evaluate(element => element.contains(document.activeElement)), true);
    await page.screenshot({ path: join(output, "confirmation-handoff.png") });
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => !document.querySelector("dialog[open]"));
    assert.equal(await opener.evaluate(element => element === document.activeElement), true);
  }
  assert.equal(await page.evaluate(() => window.confirmations), 2);
  assert.equal(await page.evaluate(() => window.cancellations), 0);
  assert.ok(await page.evaluate(() => window.modalCounts.every(count => count <= 1)));
  assert.deepEqual(errors, []);
  await page.close();
});

await check("catalog confirmation accepts one click during its exit", async () => {
  const { page, frame, errors } = await setup("dialogs");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const opener = frame.getByRole("button", { name: /^Confirm changes/ });
  await centered(opener);
  await opener.tap();
  const confirm = frame.getByRole("button", { name: "Save changes", exact: true });
  const bounds = await confirm.boundingBox();
  await confirm.tap();
  assert.equal(await frame.locator('dialog[open][data-closing="true"]').getAttribute("inert"), "");
  await page.touchscreen.tap(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  await frame.waitForFunction(() => !document.querySelector("dialog[open]"));
  assert.match(await opener.innerText(), /1 confirmed/);
  assert.equal(await opener.evaluate(element => element === document.activeElement), true);
  await opener.tap();
  await frame.getByRole("dialog", { name: "Save changes?" }).waitFor();
  assert.equal(await frame.locator("dialog[open]").count(), 1);
  assert.deepEqual(errors, []);
  await page.close();
});

await check("icon alert measures natural content when switching between screen sizes", async () => {
  const { page, errors } = await setupComponents([
    { name: "WearAlertDialog", props: { modelValue: true, title: "Give Maps access to your location?" }, slots: { icon: [{ name: "WearIcon", slots: { default: "!" } }] } },
  ]);
  const alert = page.locator(".wear-alert-dialog");
  const titleLabel = page.locator(".wear-dialog-title");
  let initialCompactTitleHeight;
  for (const diameter of [192, 240, 192]) {
    await page.evaluate(diameter => {
      const host = document.querySelector("#host");
      host.style.width = `${diameter}px`;
      host.style.height = `${diameter}px`;
    }, diameter);
    await page.waitForFunction(diameter => {
      const scroll = document.querySelector(".wear-alert-scroll");
      return scroll.clientHeight === diameter && scroll.scrollHeight <= diameter + 1;
    }, diameter);
    assert.equal(await alert.getAttribute("data-scrollable"), "false");
    assert.equal(await alert.locator(".wear-scroll-indicator").count(), 0);
    const title = await titleLabel.boundingBox();
    const lineHeight = await titleLabel.evaluate(el => parseFloat(getComputedStyle(el).lineHeight));
    near(lineHeight, 18);
    // System fonts may wrap this title to two or three lines. Neither should
    // lose text, add overflow, or change the intended title/action spacing.
    const lines = title.height / lineHeight;
    assert.ok(lines >= 2 && lines <= 3, `Unexpected title height: ${title.height}`);
    assert.ok(await titleLabel.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
    if (diameter === 192) {
      if (initialCompactTitleHeight === undefined) initialCompactTitleHeight = title.height;
      near(title.height, initialCompactTitleHeight);
    }
    const dismiss = await page.getByRole("button", { name: "Cancel" }).boundingBox();
    near(dismiss.y - title.y - title.height, 16);
    await page.evaluate(() => {
      document.querySelector(".wear-app").style.setProperty("--wear-font-scale", "2");
    });
    await page.waitForFunction(() => {
      const scroll = document.querySelector(".wear-alert-scroll");
      return scroll.closest(".wear-alert-dialog").dataset.scrollable === "true" &&
        scroll.scrollHeight > scroll.clientHeight + 1;
    });
    assert.equal(await alert.locator(".wear-scroll-indicator").count(), 1);
    await page.evaluate(() => {
      document.querySelector(".wear-app").style.setProperty("--wear-font-scale", "1");
    });
    await page.waitForFunction(() => document.querySelector(".wear-alert-dialog").dataset.scrollable === "false");
  }
  near((await titleLabel.boundingBox()).height, initialCompactTitleHeight);
  const paths = await page.locator(".wear-alert-actions svg").evaluateAll(elements => elements.map(element => ({
    viewBox: element.getAttribute("viewBox"),
    fill: getComputedStyle(element.querySelector("path")).fill,
    stroke: getComputedStyle(element.querySelector("path")).stroke,
  })));
  assert.ok(paths.every(path => path.viewBox === "0 0 960 960" && path.fill !== "none" && path.stroke === "none"));
  assert.deepEqual(errors, []);
  await page.close();
});

await check("location permission reference has one dialog with independent actions", async () => {
  const { page, frame, errors } = await setup("dialogs", 192, 0.6);
  const opener = frame.getByRole("button", { name: "Location access", exact: true });
  for (const label of ["Deny location access", "Allow location access"]) {
    await centered(opener);
    await opener.tap();
    const dialog = frame.getByRole("dialog", { name: "Give Maps access to your location?" });
    await dialog.waitFor();
    assert.equal(await frame.locator("dialog[open]").count(), 1);
    assert.equal(await dialog.locator(".wear-alert-dialog").getAttribute("data-scrollable"), "false");
    assert.equal(await dialog.locator(".wear-dialog-icon svg").count(), 1);
    assert.equal(await dialog.locator(".wear-dialog-body").count(), 0);
    assert.equal(await dialog.evaluate(element => getComputedStyle(element).getPropertyValue("--wear-color-primary").trim()),
      await frame.locator(".wear-app").evaluate(element => getComputedStyle(element).getPropertyValue("--wear-color-primary").trim()));
    await page.screenshot({ path: join(output, "location-permission-reference.png") });
    await dialog.getByRole("button", { name: label }).tap();
    await dialog.waitFor({ state: "hidden" });
    assert.equal(await opener.evaluate(element => document.activeElement === element), true);
  }
  assert.deepEqual(errors, []);
  await page.close();
});

for (const [diameter, scale, font] of [[240, 1, 1], [192, 0.6, 1.5]]) {
  await check(`edge confirmation centers content and keeps its variant through exit ${diameter}`, async () => {
    const { page, frame, errors } = await setup("dialogs", diameter, scale, font);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    const opener = frame.getByRole("button", { name: "Edge confirmation", exact: true });
    await centered(opener);
    await opener.tap();
    const panel = frame.locator('dialog:has(.wear-alert-dialog[data-layout="edge"])');
    const viewport = panel.locator(".wear-list-viewport");
    const button = panel.locator('.wear-screen-edge button');
    await page.waitForTimeout(300);
    if (diameter === 240) {
      const centered = await panel.locator(".wear-list-track").evaluate(track => {
        const message = track.querySelector(".wear-alert-message");
        const style = getComputedStyle(track);
        return {
          start: message.offsetTop - parseFloat(style.paddingTop),
          end: track.clientHeight - parseFloat(style.paddingBottom) - message.offsetTop - message.offsetHeight,
        };
      });
      assert.ok(centered.start > 20);
      assert.ok(Math.abs(centered.start - centered.end) <= 1);
    }
    if (diameter === 192) {
      assert.ok((await button.boundingBox()).height < 12);
      assert.equal(await button.evaluate(element => Number(element.style.getPropertyValue("--wear-edge-content-alpha"))), 0);
      await viewport.evaluate(element => { element.scrollTop = element.scrollHeight; });
      await page.waitForTimeout(120);
      assert.equal(await button.getAttribute("data-collapsed"), null);
      const message = await panel.locator(".wear-alert-message").boundingBox();
      const edge = await button.boundingBox();
      assert.ok(Math.abs(edge.y - message.y - message.height - 4) < 1);
      await viewport.evaluate(element => { element.scrollTop -= 20 / 0.6; });
      await page.waitForTimeout(100);
      const partial = await button.boundingBox();
      assert.ok(partial.height > 45 && partial.height < 65);
      near(partial.y + partial.height, diameter);
      await viewport.evaluate(element => { element.scrollTop = element.scrollHeight; });
      await page.waitForTimeout(100);
    }
    assert.equal(await button.locator(".wear-button-label").count(), 0);
    near((await button.locator(".wear-button-icon").boundingBox()).width, 28);
    near((await button.locator(".wear-button-face").boundingBox()).height, 70);
    near((await button.boundingBox()).y + (await button.boundingBox()).height, diameter);
    await page.screenshot({ path: join(output, `edge-confirmation-${diameter}.png`) });
    await button.tap();
    assert.equal(await panel.locator('.wear-alert-dialog').getAttribute("data-layout"), "edge");
    assert.equal(await panel.locator('.wear-alert-actions').count(), 0);
    assert.equal(await frame.locator("dialog[open]").count(), 1);
    await panel.waitFor({ state: "hidden" });
    assert.equal(await opener.evaluate(element => element === document.activeElement), true);
    await opener.tap();
    await panel.waitFor();
    assert.equal(await panel.locator('.wear-alert-dialog').getAttribute("data-layout"), "edge");
    assert.deepEqual(errors, []);
    await page.close();
  });
}

await check("alert pairs and edge layout retain usable geometry", async () => {
  const { page, errors } = await setupComponents([{ name: 'WearAlertDialog', props: {modelValue:true, title:'Save changes?'}, slots:{default:'Apply these settings to this watch.'}}], 0.6);
  const cancel = page.getByRole('button',{name:'Cancel'});
  const confirm = page.getByRole('button',{name:'Confirm'});
  const left = await cancel.boundingBox(), right = await confirm.boundingBox();
  assert.ok(left.x + left.width / 2 < right.x + right.width / 2);
  near(left.width,60); near(left.height,60);
  const message = await page.locator('.wear-alert-message').boundingBox();
  near(left.y - message.y - message.height, 16);
  near(await confirm.locator('.wear-button-face').evaluate(el => parseFloat(getComputedStyle(el).borderTopLeftRadius) * 0.6), 27);
  await page.screenshot({path:join(output,'alert-pair.png')});
  await page.evaluate(() => { window.components[0].props.edge = true; });
  const edge = page.locator('.wear-screen-edge');
  await edge.waitFor();
  await page.locator('.wear-alert-scroll .wear-list-viewport').evaluate(el => {el.scrollTop=el.scrollHeight;});
  await page.waitForTimeout(150);
  const edgeBox = await edge.boundingBox();
  near(edgeBox.x,0); near(edgeBox.width,240); near(edgeBox.y + edgeBox.height,240);
  assert.equal(await page.locator('.wear-alert-scroll [data-shape=edge]').count(),0);
  await page.screenshot({path:join(output,'alert-edge.png')});
  assert.deepEqual(errors, []); await page.close();
});

for (const dir of ['ltr','rtl']) {
  await check(`reveal follows held input, cancels and commits full swipe ${dir}`, async () => {
    const { page, errors } = await setupComponents([{name:'WearSwipeToReveal',props:{primaryLabel:'Delete',secondaryLabel:'Archive',style:'position:absolute;top:75px;left:20px;width:200px'},slots:{default:[{name:'WearTitleCard',slots:{title:'Message'}}]}}],1,dir,'no-preference');
    await page.evaluate(() => {window.actions=0;window.components[0].props.onPrimary=()=>{window.actions++;window.components[0].props.undone=true;};});
    const cdp=await page.context().newCDPSession(page);
    const start=dir==='ltr'?210:30, sign=dir==='ltr'?-1:1;
    const touch=async(type,x)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:x===undefined?[]:[{x,y:100,id:1}]});
    await touch('touchStart',start);await touch('touchMove',start+sign*14);await page.waitForTimeout(60);
    const first=await page.locator('.wear-reveal-content').evaluate(el=>new DOMMatrix(getComputedStyle(el).transform).m41);
    assert.ok(Math.abs(first)>=10, String(first));
    await touch('touchCancel'); await page.waitForTimeout(300);
    assert.equal(await page.locator('.wear-reveal').getAttribute('data-open'),'false');
    await touch('touchStart',start);await touch('touchMove',start+sign*100);await page.waitForTimeout(80);
    await page.screenshot({path:join(output,`reveal-held-${dir}.png`)});
    await touch('touchEnd');await page.waitForTimeout(300);
    assert.equal(await page.locator('.wear-reveal').getAttribute('data-open'),'true');
    assert.equal(await page.evaluate(()=>window.actions),0);
    await touch('touchStart',start);await touch('touchMove',start+sign*100);await touch('touchEnd');
    await page.getByRole('button',{name:'Undo'}).waitFor();
    assert.equal(await page.evaluate(()=>window.actions),1);
    assert.deepEqual(errors, []);await page.close();
  });
}

await check('refresh arrow, threshold, cancellation and in-place exit',async()=>{
 const {page,errors}=await setupComponents([{name:'WearPullToRefresh',props:{modelValue:false}}],1,'ltr','no-preference');
 await page.evaluate(()=>{window.count=0;const props=window.components[0].props;props['onUpdate:modelValue']=value=>props.modelValue=value;props.onRefresh=()=>window.count++;});
 const cdp=await page.context().newCDPSession(page);
 const touch=async(type,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:y===undefined?[]:[{x:120,y,id:1}]});
 await touch('touchStart',65);await touch('touchMove',115);await page.waitForTimeout(70);
 assert.equal(await page.locator('.wear-refresh-progress>svg').evaluate(el=>getComputedStyle(el).opacity),'0.3');
 await touch('touchCancel');await page.waitForTimeout(700);assert.equal(await page.evaluate(()=>window.count),0);
 await touch('touchStart',65);await touch('touchMove',160);await page.waitForTimeout(70);
 await page.screenshot({path:join(output,'refresh-held.png')});await touch('touchEnd');
 await page.getByRole('progressbar',{name:'Refreshing'}).waitFor();await page.waitForTimeout(700);
 assert.equal(await page.evaluate(()=>window.count),1);
 const before=await page.locator('.wear-refresh-progress').boundingBox();near(before.y+before.height/2,48);
 await page.evaluate(()=>{window.components[0].props.modelValue=false;});await page.waitForTimeout(80);
 assert.equal(await page.locator('.wear-refresh-progress').getAttribute('data-exiting'),'true');
 const after=await page.locator('.wear-refresh-progress').boundingBox();near(after.y+after.height/2,48);
 await page.waitForTimeout(300);assert.equal(await page.getByRole('progressbar').count(),0);
 assert.deepEqual(errors, []);await page.close();
});

for (const diameter of [192, 240]) {
  await check(`catalog preserves progress sizes at ${diameter}dp`, async () => {
    const { page, frame, errors } = await setup("progress", diameter);
    for (const [label, size] of [["Activity", 80], ["Daily goals", 80], ["Loading activity", 24]]) {
      const box = await frame.getByRole("progressbar", { name: label, exact: true }).boundingBox();
      near(box.width, size);
      near(box.height, size);
    }
    assert.deepEqual(errors, []);
    await page.close();
  });
}

async function swipe(page, from, to) {
  const session = await page.context().newCDPSession(page);
  await session.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: from[0], y: from[1], id: 1 }],
  });
  for (let step = 1; step <= 10; step++) {
    await session.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [
        {
          x: from[0] + ((to[0] - from[0]) * step) / 10,
          y: from[1] + ((to[1] - from[1]) * step) / 10,
          id: 1,
        },
      ],
    });
  }
  await session.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await session.detach();
}

for (const [diameter, scale, font, dir] of [
  [192, 1, 1, "ltr"],
  [240, 1, 1, "ltr"],
  [192, 0.6, 1.35, "ltr"],
  [240, 0.8, 1.35, "rtl"],
]) {
  await check(`selection ${diameter} ${scale} ${font} ${dir}`, async () => {
    const { page, frame, errors } = await setup(
      "selection",
      diameter,
      scale,
      font,
      dir,
    );
    const notification = frame.getByRole("switch", {
      name: "Notifications",
      exact: true,
    });
    await centered(notification);
    await notification.uncheck();
    assert.equal(await notification.isChecked(), false);
    const box = await notification.boundingBox();
    assert.ok(
      box.width >= 47.5 && box.height >= 47.5,
      `physical target ${box.width} × ${box.height}`,
    );
    await notification.focus();
    await page.keyboard.press("Space");
    assert.equal(await notification.isChecked(), true);
    const main = frame.getByRole("button", { name: /Connectivity/ });
    await centered(main);
    await main.tap();
    const toggle = frame.getByRole("switch", { name: "Enable connectivity" });
    assert.equal(await toggle.isChecked(), false);
    assert.match(await main.innerText(), /1 details opened/);
    await toggle.check();
    assert.match(await main.innerText(), /1 details opened/);
    const checkbox = frame.getByRole("checkbox", {
      name: "Sync over Wi-Fi",
      exact: true,
    });
    await centered(checkbox);
    await checkbox.check();
    assert.equal(await checkbox.isChecked(), true);
    assert.equal(
      await frame
        .getByRole("checkbox", { name: "Disabled check" })
        .isDisabled(),
      true,
    );
    const mixed = frame.getByRole("checkbox", { name: "Mixed selection" });
    assert.equal(
      await mixed.evaluate((element) => element.indeterminate),
      true,
    );
    const radio = frame.getByRole("radio", {
      name: "Performance",
      exact: true,
    });
    await centered(radio);
    await radio.check();
    assert.equal(
      await frame
        .getByRole("radio", { name: "Balanced", exact: true })
        .isChecked(),
      false,
    );
    assert.equal(await radio.isChecked(), true);
    await centered(notification);
    await page.screenshot({
      path: join(output, `selection-${diameter}-${scale}-${dir}.png`),
    });
    assert.deepEqual(errors, []);
    await page.close();
  });
}

await check("selection rows stay borderless for touch, mouse and keyboard focus", async () => {
  const { page, frame, errors } = await setup("selection");
  for (const control of [
    frame.getByRole("switch", { name: "Notifications", exact: true }),
    frame.getByRole("checkbox", { name: "Sync over Wi-Fi", exact: true }),
    frame.getByRole("switch", { name: "Enable connectivity", exact: true }),
  ]) {
    await centered(control);
    for (const action of [() => control.tap(), () => control.click()]) {
      await action();
      const outlines = await control.evaluate((input) => {
        const row = input.closest(".wear-selection");
        return [row, row.querySelector(".wear-selection-end")]
          .map((element) => getComputedStyle(element).outlineStyle);
      });
      assert.deepEqual(outlines, ["none", "none"]);
    }
    await page.keyboard.press("Tab");
    await control.focus();
    assert.deepEqual(await control.evaluate((input) => {
      const row = input.closest(".wear-selection");
      return [row, row.querySelector(".wear-selection-end")]
        .map((element) => getComputedStyle(element).outlineStyle);
    }), ["none", "none"]);
    const checked = await control.isChecked();
    await page.keyboard.press("Space");
    assert.equal(await control.isChecked(), !checked);
  }
  assert.deepEqual(errors, []);
  await page.close();
});

await check("buttons and edge slot", async () => {
  const { page, frame, errors } = await setup("buttons");
  const button = frame.getByRole("button", { name: /Start workout/ });
  await centered(button);
  await button.tap();
  assert.match(await button.innerText(), /1 activities started/);
  await page.keyboard.press("Tab");
  await button.focus();
  assert.equal(await button.evaluate((element) => getComputedStyle(element).outlineStyle), "none");
  await page.keyboard.press("Enter");
  assert.match(await button.innerText(), /2 activities started/);
  assert.equal(
    await frame.getByRole("button", { name: "Unavailable" }).isDisabled(),
    true,
  );
  const favorite = frame.getByRole("button", { name: "Favorite" });
  await centered(favorite);
  await favorite.tap();
  assert.equal(await favorite.getAttribute("aria-pressed"), "true");
  assert.equal(
    await frame
      .locator(".wear-screen-edge .wear-button[data-shape=edge]")
      .count(),
    1,
  );
  assert.deepEqual(errors, []);
  await page.close();
});

await check("range clamping and rotary input", async () => {
  const { page, frame, errors } = await setup("slider");
  const slider = frame.getByRole("slider", { name: "Volume" });
  await centered(slider);
  await slider.focus();
  await page.keyboard.press("ArrowRight");
  assert.equal(await slider.inputValue(), "50");
  await slider.evaluate((element) =>
    element.dispatchEvent(
      new CustomEvent("wear-rotary", {
        detail: { delta: 1 },
        bubbles: true,
        cancelable: true,
      }),
    ),
  );
  assert.equal(await slider.inputValue(), "60");
  await page.keyboard.press("End");
  assert.equal(await slider.inputValue(), "100");
  assert.equal(
    await frame
      .locator(".wear-slider")
      .first()
      .getByRole("button", { name: "Increase" })
      .isDisabled(),
    true,
  );
  const stepper = frame.getByRole("group", { name: "Repetitions" });
  await centered(stepper);
  await stepper.focus();
  await page.keyboard.press("End");
  assert.equal(
    await stepper.getByRole("button", { name: "Increase" }).isDisabled(),
    true,
  );
  assert.deepEqual(errors, []);
  await page.close();
});

await check("range icons, rapid steps and hold-to-repeat", async () => {
  const { page, frame, errors } = await setup("slider", 240, 0.8, 1.35, "rtl");
  const sliders = frame.locator(".wear-slider");
  const slider = sliders.first();
  const volume = slider.getByRole("slider");
  const stepper = frame.getByRole("group", { name: "Repetitions" });

  for (const control of [slider, stepper]) {
    for (const name of ["Increase", "Decrease"]) {
      const button = control.getByRole("button", { name });
      await centered(button);
      const [target, icon] = await Promise.all([
        button.boundingBox(),
        button.locator("svg").boundingBox(),
      ]);
      assert.ok(Math.abs(target.x + target.width / 2 - icon.x - icon.width / 2) < 1);
      assert.ok(Math.abs(target.y + target.height / 2 - icon.y - icon.height / 2) < 1);
    }
  }

  await centered(slider);
  const plus = slider.getByRole("button", { name: "Increase" });
  await plus.dblclick();
  assert.equal(await volume.inputValue(), "60");
  await plus.evaluate((button) => {
    button.click();
    button.click();
  });
  assert.equal(await volume.inputValue(), "80");
  const track = slider.locator(".wear-slider-track");
  await track.tap({ position: { x: 4, y: 4 } });
  assert.equal(await volume.inputValue(), "80");

  await stepper.evaluate((group) => {
    const [plus, minus] = group.querySelectorAll("button");
    plus.click();
    minus.click();
    minus.click();
  });
  assert.match(await stepper.locator("output").innerText(), /^2/);

  const minus = slider.getByRole("button", { name: "Decrease" });
  await centered(minus);
  const box = await minus.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.clock.install();
  await page.clock.pauseAt(Date.now() + 200);
  await page.mouse.down();
  await page.clock.runFor(499);
  assert.equal(await volume.inputValue(), "80");
  await page.clock.runFor(61);
  assert.equal(await volume.inputValue(), "60");
  await page.mouse.up();
  await page.clock.runFor(120);
  assert.equal(await volume.inputValue(), "60");
  assert.deepEqual(errors, []);
  await page.close();
});

for (const diameter of [192, 240]) {
  await check(`dialogs focus and geometry ${diameter}`, async () => {
    const { page, frame, errors } = await setup("dialogs", diameter, 0.8, 1.35);
    const opener = frame.getByRole("button", { name: /Confirm changes/ });
    await centered(opener);
    await opener.tap();
    const panel = frame.getByRole("dialog", { name: "Save changes?" });
    await panel.waitFor();
    const box = await panel.boundingBox();
    assert.ok(
      Math.abs(box.width - diameter) < 1 && Math.abs(box.height - diameter) < 1,
      `dialog ${JSON.stringify(box)}`,
    );
    if (diameter === 192) {
      assert.equal(await panel.locator('.wear-alert-dialog').getAttribute('data-scrollable'), 'true');
      await panel.locator('.wear-alert-scroll').evaluate(element => { element.scrollTop = element.scrollHeight; });
      await page.waitForTimeout(80);
      const dismiss = await panel.getByRole('button', { name: 'Cancel' }).boundingBox();
      assert.ok(dismiss.y > box.y && dismiss.y + dismiss.height < box.y + box.height - 20);
      await page.screenshot({ path: join(output, 'alert-scrolled-192.png') });
    }
    const confirm = panel.getByRole("button", { name: "Save changes" });
    await centered(confirm);
    await confirm.tap();
    await panel.waitFor({ state: "hidden" });
    assert.match(await opener.innerText(), /1 confirmed/);
    assert.equal(
      await opener.evaluate((element) => document.activeElement === element),
      true,
    );
    await opener.tap();
    await page.keyboard.press("Escape");
    await panel.waitFor({ state: "hidden" });
    const phone = frame.getByRole("button", {
      name: "Open on phone",
      exact: true,
    });
    await centered(phone);
    await phone.tap();
    const phonePanel = frame.getByRole("dialog", { name: "Continue on phone" });
    await phonePanel.waitFor();
    await page.screenshot({ path: join(output, `dialog-${diameter}.png`) });
    await page.keyboard.press("Escape");
    await phonePanel.waitFor({ state: "hidden" });
    assert.deepEqual(errors, []);
    await page.close();
  });
}

await check("picker disabled options and calendar rollover", async () => {
  const { page, frame, errors } = await setup("pickers", 240);
  const amount = frame.getByRole("listbox", { name: "Amount" });
  await centered(amount);
  await amount.focus();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  assert.equal(
    await amount
      .getByRole("option", { name: "5", exact: true })
      .getAttribute("aria-selected"),
    "true",
  );
  const opener = frame.getByRole("button", { name: /^Date/ });
  await centered(opener);
  await opener.tap();
  const month = frame.getByRole("listbox", { name: "Month" });
  await month.focus();
  await page.keyboard.press("ArrowDown");
  const day = frame.getByRole("listbox", { name: "Day" });
  assert.equal(
    await day
      .getByRole("option", { name: "29", exact: true })
      .getAttribute("aria-selected"),
    "true",
  );
  const year = frame.getByRole("listbox", { name: "Year" });
  await year.focus();
  await page.keyboard.press("ArrowDown");
  assert.equal(
    await day
      .getByRole("option", { name: "28", exact: true })
      .getAttribute("aria-selected"),
    "true",
  );
  await page.screenshot({ path: join(output, "date-picker.png") });
  const done = frame.getByRole("dialog").getByRole("button", { name: "Done" });
  await centered(done);
  await done.tap();
  assert.match(await opener.innerText(), /2025-02-28/);
  const time = frame.getByRole("button", { name: /^Time 23/ });
  await centered(time);
  await time.tap();
  const hour = frame.getByRole("listbox", { name: "Hour" });
  await hour.focus();
  await page.keyboard.press("Home");
  await page.keyboard.press("ArrowRight");
  assert.equal(
    await frame
      .getByRole("listbox", { name: "Minute" })
      .evaluate((element) => element === document.activeElement),
    true,
  );
  await page.keyboard.press("ArrowDown");
  await centered(done);
  await done.tap();
  assert.match(
    await frame.getByRole("button", { name: /^Time/ }).innerText(),
    /00:59:30/,
  );
  assert.deepEqual(errors, []);
  await page.close();
});

await check("compact picker screen at 192dp and large text", async () => {
  const { page, frame, errors } = await setup("pickers", 192, 0.6, 1.5);
  const opener = frame.getByRole("button", { name: /^Date/ });
  await centered(opener);
  await opener.tap();
  const panel = frame.getByRole("dialog");
  const widths = await panel
    .getByRole("option", { selected: true })
    .evaluateAll((elements) =>
      elements.map((element) => ({
        client: element.clientWidth,
        content: element.scrollWidth,
      })),
    );
  assert.ok(
    widths.every((width) => width.content <= width.client + 1),
    JSON.stringify(widths),
  );
  const done = panel.getByRole("button", { name: "Done" });
  await centered(done);
  await done.tap();
  await panel.waitFor({ state: "hidden" });
  const duration = frame.getByRole("button", { name: /^Duration/ });
  await centered(duration);
  await duration.tap();
  const hours = frame.getByRole("listbox", { name: "Hours" });
  await hours.focus();
  await page.keyboard.press("Home");
  await centered(done);
  await done.tap();
  assert.match(await duration.innerText(), /61 seconds/);
  assert.deepEqual(errors, []);
  await page.close();
});

for (const section of ["horizontal", "vertical"]) {
  await check(`${section} touch paging and back`, async () => {
    const { page, frame, errors } = await setup(section);
    await swipe(
      page,
      section === "horizontal" ? [180, 120] : [120, 180],
      section === "horizontal" ? [70, 120] : [120, 70],
    );
    await frame
      .locator('.wear-pane[data-active=true][aria-label="Second"]')
      .waitFor();
    const pager = frame.getByRole("region", {
      name: `${section[0].toUpperCase()}${section.slice(1)} catalog`,
    });
    await pager.focus();
    await page.keyboard.press(
      section === "horizontal" ? "ArrowRight" : "ArrowDown",
    );
    await frame
      .locator('.wear-pane[data-active=true][aria-label="Third"]')
      .waitFor();
    await page.screenshot({ path: join(output, `${section}-pager.png`) });
    await frame.getByRole("button", { name: "Back", exact: true }).tap();
    await frame.getByRole("heading", { name: "Wear M3E" }).waitFor();
    assert.deepEqual(errors, []);
    await page.close();
  });
}

await check("virtual list and measured row heights", async () => {
  const { page, frame, errors } = await setup("lazy");
  assert.ok((await frame.locator(".wear-virtual-row").count()) < 30);
  const jump = frame.getByRole("button", { name: "Jump to record 151" });
  await centered(jump);
  await jump.tap();
  await frame.getByText("Record 151", { exact: true }).waitFor();
  assert.ok((await frame.locator(".wear-virtual-row").count()) < 30);
  await page.screenshot({ path: join(output, "virtual-list.png") });
  assert.deepEqual(errors, []);
  await page.close();
});

await check(
  "reveal actions undo expandable refresh and host gestures",
  async () => {
    const { page, frame, errors } = await setup("gestures");
    const actions = frame.getByRole("button", { name: "Actions", exact: true });
    await centered(actions);
    await actions.tap();
    await frame.getByRole("button", { name: "Delete", exact: true }).tap();
    await frame.getByRole("button", { name: "Undo", exact: true }).tap();
    const expand = frame.getByRole("button", { name: "Show activity details" });
    await centered(expand);
    await expand.tap();
    assert.equal(await expand.getAttribute("aria-expanded"), "true");
    const refresh = frame.getByRole("button", { name: /^Refresh data/ });
    await centered(refresh);
    await refresh.tap();
    await frame.getByText("1 updates", { exact: true }).waitFor();
    const gesture = frame.getByRole("button", { name: /^Simulate gesture/ });
    await centered(gesture);
    await gesture.tap();
    assert.match(await gesture.innerText(), /1 received/);
    assert.deepEqual(errors, []);
    await page.close();
  },
);

await check("touch reveal and edge dismiss", async () => {
  const { page, frame, errors } = await setup("gestures");
  const reveal = frame.locator(".wear-reveal");
  await centered(reveal);
  const box = await reveal.boundingBox();
  await swipe(
    page,
    [box.x + box.width * 0.75, box.y + box.height / 2],
    [box.x + box.width * 0.25, box.y + box.height / 2],
  );
  await frame.locator('.wear-reveal[data-open="true"]').waitFor();
  await frame.getByRole("button", { name: "Close actions" }).tap();
  await swipe(page, [6, 120], [130, 120]);
  await frame.getByRole("heading", { name: "Wear M3E", exact: true }).waitFor();
  assert.deepEqual(errors, []);
  await page.close();
});

await check("reveal keeps a single row and keyboard actions in RTL", async () => {
  const { page, frame, errors } = await setup("gestures", 192, 0.8, 1.35, "rtl");
  const actions = frame.getByRole("button", { name: "Actions", exact: true });
  const reveal = frame.locator(".wear-reveal");
  await centered(actions);
  const closed = await reveal.boundingBox();
  assert.equal(await frame.getByRole("button", { name: "Delete" }).count(), 0);
  await actions.focus();
  await page.keyboard.press("Enter");
  const close = frame.getByRole("button", { name: "Close actions" });
  const archive = frame.getByRole("button", { name: "Archive" });
  const remove = frame.getByRole("button", { name: "Delete" });
  const [opened, closeBox, archiveBox, removeBox] = await Promise.all(
    [reveal, close, archive, remove].map((locator) => locator.boundingBox()),
  );
  assert.equal(opened.height, closed.height);
  assert.ok(removeBox.x < archiveBox.x && archiveBox.x < closeBox.x);
  for (const box of [closeBox, archiveBox, removeBox]) {
    assert.ok(box.width >= 47.5 && box.height >= 47.5);
    assert.ok(Math.abs(box.y + box.height / 2 - opened.y - opened.height / 2) < 1);
  }
  await archive.focus();
  await page.keyboard.press("Escape");
  assert.equal(await actions.getAttribute("aria-expanded"), "false");
  assert.equal(await actions.evaluate((button) => document.activeElement === button), true);
  assert.deepEqual(errors, []);
  await page.close();
});

await check("pull-to-refresh is centered at watch scale and only fires past the threshold", async () => {
  const { page, frame, errors } = await setup("gestures", 192, 0.6, 1.35, "rtl");
  const refresh = frame.getByRole("button", { name: /^Refresh data/ });
  await swipe(page, [96, 66], [96, 120]);
  assert.match(await refresh.innerText(), /0 updates/);
  await swipe(page, [96, 66], [96, 150]);
  const progress = frame.getByRole("progressbar", { name: "Refreshing" });
  await progress.waitFor();
  const box = await progress.boundingBox();
  assert.ok(Math.abs(box.x + box.width / 2 - 96) < 1);
  assert.ok(Math.abs(box.y + box.height / 2 - 48) < 1);
  await frame.getByText("1 updates", { exact: true }).waitFor();
  assert.equal(await progress.count(), 0);
  assert.deepEqual(errors, []);
  await page.close();
});

await check("ambient makes controls inert and pauses animation", async () => {
  const { page, frame, errors } = await setup("type");
  const preview = frame.getByRole("button", { name: "Preview ambient" });
  await centered(preview);
  await preview.tap();
  assert.equal(
    await frame.locator(".wear-app-content").getAttribute("inert"),
    "",
  );
  assert.equal(
    await frame.locator(".wear-app").getAttribute("data-ambient"),
    "true",
  );
  await frame.locator('.wear-app[data-ambient="false"]').waitFor();
  assert.deepEqual(errors, []);
  await page.close();
});

for (const section of ["buttons", "cards", "progress", "pickers", "type"]) {
  await check(`render ${section}`, async () => {
    const { page, frame, errors } = await setup(section, 192);
    assert.equal(
      await frame
        .locator(".wear-frame")
        .evaluate((element) => element.scrollWidth > element.clientWidth),
      false,
    );
    await page.screenshot({ path: join(output, `${section}-192.png`) });
    assert.deepEqual(errors, []);
    await page.close();
  });
}

await browser.close();
assert.deepEqual(failures, [], `Failed catalog checks: ${failures.join(", ")}`);
