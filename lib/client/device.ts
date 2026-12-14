/** Whether this is a phone or tablet, and so needs on-screen driving buttons. */
import { useSyncExternalStore } from "react";

/** Touch buttons only appear on windows smaller than this in both directions. */
export const SCREEN_LIMIT = 1440;

/** By what the browser says it is, so touch screen computers are not counted. */
export function isMobileDevice(userAgent: string, maxTouchPoints: number): boolean {
  if (/Android|iPhone|iPad|iPod/i.test(userAgent)) return true;
  // iPadOS calls itself a Mac, but Macs have no touch screen.
  return /Macintosh/.test(userAgent) && maxTouchPoints > 1;
}

/** "rotate" asks the player to turn the device: racing is landscape only. */
export type TouchLayout = "none" | "landscape" | "rotate";

export function touchLayout(mobile: boolean, width: number, height: number): TouchLayout {
  if (!mobile || width >= SCREEN_LIMIT || height >= SCREEN_LIMIT) return "none";
  return height > width ? "rotate" : "landscape";
}

function subscribe(listener: () => void) {
  window.addEventListener("resize", listener);
  return () => window.removeEventListener("resize", listener);
}

const readLayout = () =>
  touchLayout(
    isMobileDevice(navigator.userAgent, navigator.maxTouchPoints),
    window.innerWidth,
    window.innerHeight,
  );

/** "none" while rendering on the server. */
export function useTouchLayout(): TouchLayout {
  return useSyncExternalStore(subscribe, readLayout, () => "none" as const);
}

/** The window size as "width x height", for placing the touch buttons. */
export function useWindowSize(): { width: number; height: number } {
  const size = useSyncExternalStore(
    subscribe,
    () => `${window.innerWidth}x${window.innerHeight}`,
    () => "0x0",
  );
  const [width, height] = size.split("x").map(Number);
  return { width, height };
}
