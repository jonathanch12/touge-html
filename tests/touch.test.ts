import { describe, expect, it } from "vitest";
import { NO_INPUT } from "@/game/core/car";
import { createTouchInput, mergeInput, slideTo } from "@/game/input/touch";
import { hudLayout, hudScale, touchButtons } from "@/game/render/layout";
import { isMobileDevice, touchLayout } from "@/lib/client/device";

describe("touch input", () => {
  it("reads the held controls", () => {
    const touch = createTouchInput();
    expect(touch.read()).toEqual(NO_INPUT);
    touch.hold(1, "up");
    touch.hold(2, "left");
    touch.hold(3, "drift");
    expect(touch.read()).toEqual({
      throttle: true,
      brake: false,
      handbrake: true,
      steer: -1,
    });
    touch.clear();
    expect(touch.read()).toEqual(NO_INPUT);
  });

  it("keeps a control while another finger is still on it", () => {
    const touch = createTouchInput();
    touch.hold(1, "down");
    touch.hold(2, "down");
    touch.release(1);
    expect(touch.read().brake).toBe(true);
    touch.release(2);
    expect(touch.read().brake).toBe(false);
  });

  it("lets a finger slide between left and right only", () => {
    expect(slideTo("left", "right")).toBe("right");
    expect(slideTo("right", "left")).toBe("left");
    expect(slideTo("left", null)).toBe("left");
    expect(slideTo("left", "up")).toBe("left");
    expect(slideTo("up", "down")).toBe("up");
  });

  it("merges with the keyboard", () => {
    const left = { ...NO_INPUT, steer: -1 };
    const right = { ...NO_INPUT, steer: 1, throttle: true };
    expect(mergeInput(left, right)).toEqual({ ...NO_INPUT, throttle: true });
    expect(mergeInput(left, left).steer).toBe(-1);
    expect(mergeInput(NO_INPUT, right)).toEqual(right);
  });
});

describe("mobile detection", () => {
  const agents = {
    iphone: "Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X)",
    android: "Mozilla/5.0 (Linux; Android 16; Pixel 10)",
    mac: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)",
    windows: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
  };

  it("counts phones and tablets, never desktops", () => {
    expect(isMobileDevice(agents.iphone, 5)).toBe(true);
    expect(isMobileDevice(agents.android, 5)).toBe(true);
    // an iPad says it is a Mac, but has a touch screen
    expect(isMobileDevice(agents.mac, 5)).toBe(true);
    expect(isMobileDevice(agents.mac, 0)).toBe(false);
    expect(isMobileDevice(agents.windows, 10)).toBe(false);
  });

  it("shows buttons only on windows under 1440 by 1440", () => {
    expect(touchLayout(true, 844, 390)).toBe("landscape");
    expect(touchLayout(true, 390, 844)).toBe("rotate");
    expect(touchLayout(true, 1440, 900)).toBe("none");
    expect(touchLayout(true, 900, 1440)).toBe("none");
    expect(touchLayout(false, 844, 390)).toBe("none");
  });
});

describe("touch layout", () => {
  const screens = [
    [568, 320],
    [667, 375],
    [844, 390],
    [1180, 820],
    [1366, 1024],
  ];

  it.each(screens)("has no overlaps at %i x %i", (width, height) => {
    const buttons = touchButtons(width, height);
    const hud = hudLayout(width, height, true);
    const scale = hudScale(width, height);
    const box = (x: number, y: number, w: number, h: number) => ({ x, y, w, h });
    /** A HUD box in screen pixels, from virtual ones. */
    const drawn = (x: number, y: number, w: number, h: number) =>
      box(x * scale, y * scale, w * scale, h * scale);

    const boxes = {
      ...Object.fromEntries(
        Object.entries(buttons).map(([name, b]) => [name, box(b.x, b.y, b.size, b.size)]),
      ),
      details: drawn(16, 16, 250, 106),
      // at its tallest, with three section times
      times: drawn(hud.w / 2 - 115, 16, 230, 152),
      player: drawn(hud.w - 226, 16, 210, 72),
      // the minimap with the distance label above it
      map: drawn(hud.map.x, hud.map.y - 48, hud.map.size, hud.map.size + 48),
      speedo: drawn(
        hud.speedo.x - hud.speedo.radius,
        hud.speedo.y - hud.speedo.radius,
        hud.speedo.radius * 2,
        hud.speedo.radius * 2,
      ),
      pedals: drawn(hud.pedals.x, hud.pedals.y, hud.pedals.width, hud.pedals.height),
    };
    const entries = Object.entries(boxes);
    const overlaps = entries.flatMap(([a, p], i) =>
      entries
        .slice(i + 1)
        .filter(
          ([, q]) =>
            p.x < q.x + q.w && q.x < p.x + p.w && p.y < q.y + q.h && q.y < p.y + p.h,
        )
        .map(([b]) => `${a} / ${b}`),
    );
    expect(overlaps).toEqual([]);
    for (const [, p] of entries) {
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.y).toBeGreaterThanOrEqual(0);
      expect(p.x + p.w).toBeLessThanOrEqual(width);
      expect(p.y + p.h).toBeLessThanOrEqual(height);
    }
  });

  it.each(screens)("has no overlaps in VS Bot mode at %i x %i", (width, height) => {
    const buttons = touchButtons(width, height, true);
    const hud = hudLayout(width, height, true, true);
    const scale = hudScale(width, height);
    const box = (x: number, y: number, w: number, h: number) => ({ x, y, w, h });
    const drawn = (x: number, y: number, w: number, h: number) =>
      box(x * scale, y * scale, w * scale, h * scale);

    const boxes = {
      ...Object.fromEntries(
        Object.entries(buttons).map(([name, b]) => [name, box(b.x, b.y, b.size, b.size)]),
      ),
      details: drawn(16, 16, 250, 106),
      times: drawn(hud.w / 2 - 115, 16, 230, 152),
      player: drawn(hud.w - 226, 16, 210, 72),
      bot: drawn(hud.w - 226, 96, 210, 72),
      map: drawn(hud.map.x, hud.map.y - 48, hud.map.size, hud.map.size + 48),
      speedo: drawn(
        hud.speedo.x - hud.speedo.radius,
        hud.speedo.y - hud.speedo.radius,
        hud.speedo.radius * 2,
        hud.speedo.radius * 2,
      ),
      pedals: drawn(hud.pedals.x, hud.pedals.y, hud.pedals.width, hud.pedals.height),
    };
    const entries = Object.entries(boxes);
    const overlaps = entries.flatMap(([a, p], i) =>
      entries
        .slice(i + 1)
        .filter(
          ([, q]) =>
            p.x < q.x + q.w && q.x < p.x + p.w && p.y < q.y + q.h && q.y < p.y + p.h,
        )
        .map(([b]) => `${a} / ${b}`),
    );
    expect(overlaps).toEqual([]);
    for (const [, p] of entries) {
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.y).toBeGreaterThanOrEqual(0);
      expect(p.x + p.w).toBeLessThanOrEqual(width);
      expect(p.y + p.h).toBeLessThanOrEqual(height);
    }
  });

  it("is full size where there is room", () => {
    expect(touchButtons(844, 390).up.size).toBe(72);
    expect(touchButtons(667, 375).up.size).toBeLessThan(72);
  });

  it("leaves the desktop HUD where it was", () => {
    const hud = hudLayout(1280, 720, false);
    expect(hud.map).toEqual({ x: 16, y: 504, size: 200 });
    expect(hud.speedo).toEqual({ x: 1169, y: 609, radius: 95 });
  });
});
