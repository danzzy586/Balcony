import test from "node:test";
import assert from "node:assert/strict";
import { choiceSwipe } from "../src/interaction.ts";

test("Плашка 101 открывается только после горизонтального свайпа на 60% своей ширины", () => {
  for (const width of [294, 358, 448]) {
    assert.equal(choiceSwipe(width, width * 0.59, 0).complete, false);
    assert.equal(choiceSwipe(width, width * 0.6, 0).complete, true);
    assert.equal(choiceSwipe(width, width * 0.8, width).complete, false);
    assert.equal(choiceSwipe(width, -width, 0).complete, false);
    assert.equal(choiceSwipe(width, width * 0.9, 0).pull, width / 2);
  }
});
