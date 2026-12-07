import type { ChoiceItem } from "./types.ts";
export function availableSelection(
  items: ChoiceItem[],
  availableIds: Set<string>,
): ChoiceItem[] {
  return items
    .filter((entry) => availableIds.has(entry.itemId))
    .map(({ itemId, quantity, serving }) => ({ itemId, quantity, serving }));
}
