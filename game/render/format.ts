/** 83456 becomes "1:23.456". */
export function formatTime(ms: number): string {
  const minutes = Math.floor(ms / 60000);
  const seconds = Math.floor((ms % 60000) / 1000);
  const millis = ms % 1000;
  return `${minutes}:${String(seconds).padStart(2, "0")}.${String(millis).padStart(3, "0")}`;
}

/**
 * 4399 metres becomes "4.3 km". Cut off, not rounded, so it never says there is
 * further to go than there is.
 */
export function formatDistance(metres: number): string {
  return `${(Math.floor(Math.max(0, metres) / 100) / 10).toFixed(1)} km`;
}
