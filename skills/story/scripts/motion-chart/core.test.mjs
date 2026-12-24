import { test } from "node:test";
import assert from "node:assert/strict";
import { motionChart, card, inZone, percent } from "./core.mjs";

const spec = { title: "T", subtitle: "S", source: "Source: test", groups: [{ name: "g", color: "#1d4ed8" }], x: { domain: [0, 100], ticks: [0, 50], label: "X" }, y: { domain: [0, 10], ticks: [0, 5], label: "Y" }, zones: [{ name: "Low", x: [null, 50], y: [null, 5], at: "top-left" }], labels: { A: { side: "right" }, B: { side: "right" } } };
const data = { times: [2000, 2001, 2002], projectionFrom: 2002, items: [{ id: "a", name: "A", group: "g", x: [10, 60, 70], y: [1, 2, 3], size: [300, 100, 100] }, { id: "b", name: "B", group: "g", x: [90, 90, null], y: [8, 8, null], size: [100, 100, null] }] };

test("tallies use whole years and share of size", () => {
  const c = motionChart(data, spec);
  assert.deepEqual(c.tally(2000), [75]);
  assert.deepEqual(c.tally(2000.6), [75]); // never interpolated
  assert.deepEqual(c.tally(2001), [0]);
});
test("values glide between years; a missing value draws no bubble", () => {
  const c = motionChart(data, spec), L = { w: 400, h: 300, left: 20, right: 10, top: 20, bottom: 30, t: { tick: 12, label: 13, axis: 12, zone: 12 } };
  assert.equal(c.values(data.items[0], 2000.5).x, 35);
  assert.equal((c.plot(2001, L).match(/<circle/g) ?? []).length, 2);
  assert.equal((c.plot(2002, L).match(/<circle/g) ?? []).length, 1);
  assert.match(c.plot(2002, L), /fill-opacity="0.18"/); // projection: outline
  assert.doesNotMatch(card(c, spec, 2000.3), /NaN|undefined|Infinity/);
});
test("zone bounds are [from, to) and unknown groups or labels are errors", () => {
  assert.equal(inZone({ x: [65, null], y: [null, 3] }, 65, 2.99), true);
  assert.equal(inZone({ x: [65, null], y: [null, 3] }, 65, 3), false);
  assert.equal(percent(0.4), "&lt;1%");
  assert.throws(() => motionChart({ ...data, items: [{ ...data.items[0], group: "zz" }] }, spec), /no colour/);
});
test("a readout gives one item's own numbers, in whole years", () => {
  const c = motionChart(data, { ...spec, readout: { item: "A", rows: [{ field: "x", suffix: "%", lines: ["of", "it"] }] } });
  assert.equal(c.readout(2000.6).rows[0].num, "10%");
  assert.equal(c.readout(2002, "b").rows[0].num, "–");
  assert.match(card(c, { ...spec, readout: {} }, 2001), /60%/);
  assert.equal(motionChart(data, spec).readout(2000), null);
});
test("a readout can follow two items, each with its own row", () => {
  const c = motionChart(data, { ...spec, readout: { item: "A", with: ["B"], name: "Now", rows: [{ field: "x", item: "A", lines: ["a"] }, { field: "x", item: "B", lines: ["b"] }], picked: [{ field: "y", lines: ["y"] }] } });
  const r = c.readout(2001);
  assert.deepEqual([r.ids, r.name, r.rows.map((x) => x.num)], [["a", "b"], "Now", ["60", "90"]]);
  const p = c.readout(2001, "b"); // the reader's own choice
  assert.deepEqual([p.ids, p.name, p.rows.map((x) => x.num)], [["b"], "B", ["8"]]);
  assert.throws(() => motionChart(data, { ...spec, readout: { item: "A", with: ["Z"], rows: [] } }).readout(2001), /no item called "Z"/);
});
