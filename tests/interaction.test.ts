import test from "node:test";
import assert from "node:assert/strict";
import { choiceSwipe } from "../src/interaction.ts";
import { availableSelection } from "../shared/selection.ts";

test("Плашка 101 открывается только после горизонтального свайпа на 60% своей ширины", () => {
  for (const width of [294, 358, 448]) {
    assert.equal(choiceSwipe(width, width * 0.59, 0).complete, false);
    assert.equal(choiceSwipe(width, width * 0.6, 0).complete, true);
    assert.equal(choiceSwipe(width, width * 0.8, width).complete, false);
    assert.equal(choiceSwipe(width, -width, 0).complete, false);
    assert.equal(choiceSwipe(width, width * 0.9, 0).pull, width * 0.9);
    assert.equal(choiceSwipe(width, width * 1.2, 0).pull, width);
  }
});

test("Повтор демозаказа использует доступные позиции и не передаёт исторические цены в запрос подборки", () => {
  const snapshot = [
    {
      itemId: "wine-6",
      quantity: 2,
      serving: "glass" as const,
      name: "Рислинг",
      unitPrice: 950,
    },
    {
      itemId: "dish-14",
      quantity: 1,
      serving: "portion" as const,
      name: "Чурчхела",
      unitPrice: 450,
    },
  ];
  assert.deepEqual(availableSelection(snapshot, new Set(["wine-6"])), [
    { itemId: "wine-6", quantity: 2, serving: "glass" },
  ]);
});
