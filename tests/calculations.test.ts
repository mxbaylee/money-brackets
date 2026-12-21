import {
  difference,
  multiple,
  relativeToMedian,
  scaleFor,
} from "../src/comparisons.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  bracket,
  estimate,
  familyBracket,
  familyRank,
  surveyMedian,
  incomeTier,
  incomeCuts,
  incomeLabel,
  worldBracket,
  worldCuts,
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
    rows.map((k) => estimate(acs, k, 105000, "household")!.b),
    ["Upper", "Middle", "Middle", "Middle"],
  );
  assert.equal(estimate(acs, SEATTLE, 150000, "household")?.b, "Middle");
  assert.equal(estimate(acs, US, 150000, "household")?.b, "Middle");
  assert.equal(estimate(acs, "absent", 0, "individual"), null);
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
  assert.equal(worldBracket(52500, wid.US.income, "country", false), "Middle");
  assert.equal(worldBracket(95000, wid.US.income, "country", false), "Middle");
  assert.equal(worldBracket(24000, wid.US.income, "world", false), "Upper");
  assert.equal(worldBracket(52500, wid.US.wealth, "country", true), "Middle");
  for (const c of Object.values(wid))
    for (const side of ["world", "country"] as const) {
      const m =
        side === "world" ? c.income.worldMedian : c.income.countryMedian;
      assert.deepEqual(worldCuts(c.income, side, false), incomeCuts(m));
      assert.deepEqual(worldCuts(c.wealth, side, true), c.wealth[side]);
    }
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

test("income tiers include both endpoints and honor cents before rounding", () => {
  assert.deepEqual(incomeCuts(60000), [40000, 120000]);
  assert.deepEqual(
    [-100, 0, 39999.99, 40000, 120000, 120000.01].map((x) =>
      incomeTier(x, 60000),
    ),
    ["Lower", "Lower", "Lower", "Middle", "Middle", "Upper"],
  );
  assert.equal(incomeTier(44719.33, 67079), "Lower");
  assert.equal(incomeTier(44719.34, 67079), "Middle");
  assert.throws(() => incomeTier(1, 0));
  assert.equal(relativeToMedian(134000, 67079), "Nearly 100%");
  assert.equal(relativeToMedian(0, 67079), "100%");
  assert.equal(multiple(134000, 67079), "Just under 2×");
  assert.equal(multiple(120000, 60000), "2×");
  assert.equal(multiple(120000.01, 60000), "Just over 2×");
});
test("individual and household medians, margins and nearby cutoffs", () => {
  const key = "86000US98122";
  assert.deepEqual(surveyMedian(acs, key, "individual"), [67079, 3052]);
  assert.deepEqual(surveyMedian(acs, key, "household"), [106886, 9522]);
  assert.deepEqual(
    [100000, 105000, 134000, 135000, 500000].map(
      (x) => estimate(acs, key, x, "individual")!.b,
    ),
    ["Middle", "Middle", "Middle or upper", "Middle or upper", "Upper"],
  );
  assert.equal(estimate(acs, key, 134000, "individual")!.point, "Middle");
  assert.equal(estimate(acs, key, 135000, "individual")!.point, "Upper");
  assert.equal(estimate(acs, US, 105000, "individual")!.b, "Upper");
  assert.equal(
    incomeLabel(estimate(acs, key, 44000, "individual")!.b),
    "Near the lower cutoff",
  );
  assert.equal(
    estimate({ rows: { x: [null, [100, 90]] } }, "x", 110, "individual")?.b,
    "Insufficient detail",
  );
  assert.equal(
    difference(105000, 106886, 9522).headline,
    "Close to the median",
  );
  assert.equal(difference(105000, 67079, 3052).headline, "$37,921");
  assert.equal(difference(216099.999, 216100).headline, "At the median");
});
test("negative values share one zero with positive medians", () => {
  const scale = scaleFor(-10000, [40000, 90000]);
  assert.deepEqual([-10000, 0, 40000, 90000].map(scale), [0, 10, 50, 100]);
  assert.equal(scaleFor(0, [])(0), 0);
});
test("SCF weighted rank counts families with less and preserves ties", () => {
  const scf = data("scf");
  assert.equal(scf.rankCuts.length, 100);
  assert.equal(familyRank(scf, 105000), 38);
  assert.equal(familyRank(scf, 216100), 50);
  assert.equal(familyRank(scf, -1000000), 0);
  assert.equal(familyRank(scf, 100000000), 100);
  assert.equal(familyRank({ ...scf, rankCuts: [-10, 0, 0, 10] }, 0), 1);
});
