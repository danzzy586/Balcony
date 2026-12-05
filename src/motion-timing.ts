// Build tools may shorten 360ms to .36s; Web Animations always expects milliseconds.
export function motionMilliseconds(value: string, fallback = 360) {
  const match = value.trim().match(/^(\d*\.?\d+)\s*(ms|s)$/);
  if (!match) return fallback;
  const duration = Number(match[1]) * (match[2] === "s" ? 1000 : 1);
  return duration > 0 && Number.isFinite(duration) ? duration : fallback;
}
