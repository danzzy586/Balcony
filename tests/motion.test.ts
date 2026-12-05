import test from "node:test";
import assert from "node:assert/strict";
import { motionMilliseconds } from "../src/motion-timing.ts";

test("Сборка CSS не меняет фактическую длительность перехода экрана", () => {
  assert.equal(motionMilliseconds("360ms"), 360);
  assert.equal(motionMilliseconds(".36s"), 360);
  assert.equal(motionMilliseconds(" 0.36s "), 360);
  assert.equal(motionMilliseconds("200ms"), 200);
  assert.equal(motionMilliseconds(""), 360);
  assert.equal(motionMilliseconds("0s"), 360);
  assert.equal(motionMilliseconds("not-a-duration"), 360);
});
