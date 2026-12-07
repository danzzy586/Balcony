export const UNDO_DURATION_MS = 5000;

export function choiceSwipe(width: number, dx: number, dy: number) {
  return {
    pull: Math.min(Math.max(0, dx), width),
    complete: dx >= width * 0.6 && dx > Math.abs(dy) * 1.3,
  };
}
