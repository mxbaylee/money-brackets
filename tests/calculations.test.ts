import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  bracket,
  estimate,
  familyBracket,
  parseValue,
  type ACS,
  type Countries,
} from "../src/statistics.ts";
import {
  related,
  createIndex,
  DAYTON,
  SEATTLE,
  US,
  type Geo,
} from "../src/places.ts";

const data = (name: string) =>
  JSON.parse(readFileSync("public/data/" + name + ".json", "utf8"));
const acs: ACS = data("acs"),
  geo: Geo = data("geo"),
  wid: Countries = data("wid");
test("parse signed numbers without merging ambiguous separators", () => {
  for (const [input, expected] of [
    ["0", 0],
    ["−12,500.25", -12500.25],
    ["1,20", null],
    ["", null],
    ["1e7", null],
    ["Infinity", null],
    ["12.223", null],
  ] as const)
    assert.equal(parseValue(input), expected);
});
test("same income, different comparison groups", () => {
  const rows = related(geo, DAYTON, { county: "05000US39113" }).order;
  assert.deepEqual(
    rows.map((k) => estimate(acs, k, 105000, "household").b),
    ["Upper", "Middle or upper", "Middle or upper", "Middle"],
  );
  assert.equal(estimate(acs, SEATTLE, 150000, "household").b, "Middle");
  assert.equal(estimate(acs, US, 150000, "household").b, "Upper");
  assert.equal(
    estimate(acs, "86000US98004", 250000, "household").b,
    "Middle or upper",
  );
  assert.equal(
    estimate(acs, "absent", 0, "individual").b,
    "Insufficient detail",
  );
});
test("search, accented aliases and geographic ambiguity", () => {
  const i = createIndex(geo, wid);
  assert.equal(i.search("México")[0], "MX");
  assert.equal(i.search("98103")[0], SEATTLE);
  assert.ok(i.search("Dayton OH").includes(DAYTON));
  assert.ok(i.search("Montgomery County OH").includes("05000US39113"));
  assert.deepEqual(related(geo, DAYTON).order, [DAYTON, "04000US39", US]);
  assert.ok(related(geo, "86000US42223").states.length > 1);
  assert.deepEqual(related(geo, SEATTLE, { place: "16000US5363000" }).order, [
    SEATTLE,
    "16000US5363000",
    "05000US53033",
    "04000US53",
    US,
  ]);
});
test("survey sensitivity, negative wealth and exact cutoffs", () => {
  const scf = data("scf");
  assert.equal(familyBracket(scf, -15000), "Lower");
  assert.equal(familyBracket(scf, 55200), "Lower or middle");
  assert.equal(familyBracket(scf, 225000), "Middle");
  assert.equal(familyBracket(scf, 596000), "Middle or upper");
  assert.equal(bracket(300, [300, 700]), "Lower or middle");
  assert.equal(bracket(700, [300, 700]), "Middle or upper");
});
test("consistent per-adult thresholds in the same currency", () => {
  for (const c of Object.values(wid)) {
    for (const m of [c.income, c.wealth]) {
      assert.ok(m.fx > 0);
      assert.ok(m.world[1] > m.world[0]);
      assert.equal(bracket(80000 / 2, m.world), bracket(40000, m.world));
    }
  }
  assert.equal(bracket(52500, wid.US.income.country), "Middle");
  assert.equal(bracket(52500, wid.US.income.world), "Upper");
});
test("converted thresholds tolerate machine roundoff", () => {
  const low = 25815.6;
  assert.equal(bracket(25815.599999999995, [low, 100000]), "Lower or middle");
  assert.equal(bracket(low - 0.01, [low, 100000]), "Lower");
});

test("one place can cover all or part of a ZIP area", () => {
  const full = related(geo, "86000US98122");
  assert.deepEqual(full.places, []);
  assert.deepEqual(full.order, [
    "86000US98122",
    "16000US5363000",
    "05000US53033",
    "04000US53",
    US,
  ]);
  const partial = related(geo, "86000US98065");
  assert.deepEqual(partial.places, ["16000US5365205"]);
  assert.ok(!partial.order.includes(partial.places[0]));
  assert.ok(
    related(geo, "86000US98065", { place: partial.places[0] }).order.includes(
      partial.places[0],
    ),
  );
});
