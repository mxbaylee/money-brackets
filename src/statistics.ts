export type Mode = "individual" | "household";
type SurveyMedian = [median: number, margin: number] | null;
export type ACS = {
  rows: Record<string, [household: SurveyMedian, individual: SurveyMedian]>;
};
export type SCF = {
  year: number;
  pooled: number[];
  implicates: number[][];
  rankCuts: number[];
};
export type Distribution = {
  countryMedian: number;
  worldMedian: number;
  fx: number;
  country: number[];
  world: number[];
  countryQuality: number;
  worldQuality: number;
};
export type Countries = Record<
  string,
  { name: string; currency: string; income: Distribution; wealth: Distribution }
>;
export const buckets: Record<string, string> = {
  L: "Lower",
  M: "Middle",
  U: "Upper",
  A: "Lower or middle",
  B: "Middle or upper",
  X: "Insufficient detail",
};
export const reliable = (b: string) => ["Lower", "Middle", "Upper"].includes(b);

export function surveyMedian(acs: ACS, key: string, mode: Mode) {
  return acs.rows[key]?.[mode === "household" ? 0 : 1] ?? null;
}

// Both boundaries belong to the middle. Allow only floating point noise in
// conversions, never round the income or median before classifying.
export function incomeCuts(median: number): [number, number] {
  if (!(median > 0 && Number.isFinite(median)))
    throw Error("Missing income median");
  return [(2 * median) / 3, 2 * median];
}
function atCut(value: number, cut: number) {
  return (
    Math.abs(value - cut) <= 4 * Number.EPSILON * Math.max(1, Math.abs(cut))
  );
}
export function incomeTier(value: number, median: number) {
  if (!Number.isFinite(value)) throw Error("Invalid income");
  const [low, high] = incomeCuts(median);
  if (value < low && !atCut(value, low)) return buckets.L;
  if (value > high && !atCut(value, high)) return buckets.U;
  return buckets.M;
}
export function estimate(acs: ACS, key: string, value: number, mode: Mode) {
  const pair = surveyMedian(acs, key, mode);
  if (!pair) return null;
  const [median, margin] = pair;
  const point = incomeTier(value, median);
  const low = incomeTier(value, median + margin),
    high = incomeTier(value, median - margin);
  // Keep uncertainty in the shared label as well as on screen.
  const b =
    low === high
      ? point
      : low === buckets.M
        ? buckets.B
        : high === buckets.M
          ? buckets.A
          : buckets.X;
  return { b, point, median, margin };
}
export function incomeLabel(b: string) {
  if (b === buckets.A) return "Near the lower cutoff";
  if (b === buckets.B) return "Near the upper cutoff";
  if (b === buckets.X) return "Uncertain bracket";
  return b;
}

export function worldCuts(
  base: Distribution,
  side: "country" | "world",
  wealth: boolean,
) {
  return wealth ? base[side] : incomeCuts(base[`${side}Median`]);
}
export function worldBracket(
  value: number,
  base: Distribution,
  side: "country" | "world",
  wealth: boolean,
) {
  return wealth
    ? bracket(value, base[side])
    : incomeTier(value, base[`${side}Median`]);
}

export function familyRank(scf: SCF, value: number) {
  return scf.rankCuts.filter((cut) => cut < value).length;
}
export function bracket(value: number, [low, high]: number[]) {
  if (!Number.isFinite(value) || !Number.isFinite(low) || !(low < high))
    throw Error("Missing or invalid threshold");
  if (atCut(value, low)) return buckets.A;
  if (atCut(value, high)) return buckets.B;
  return value < low ? buckets.L : value < high ? buckets.M : buckets.U;
}
export function familyBracket(scf: SCF, value: number) {
  const lows = scf.implicates.map((v) => v[0]),
    highs = scf.implicates.map((v) => v[2]);
  if (value < Math.min(...lows)) return buckets.L;
  if (value <= Math.max(...lows)) return buckets.A;
  if (value < Math.min(...highs)) return buckets.M;
  if (value <= Math.max(...highs)) return buckets.B;
  return buckets.U;
}
export function parseValue(v: string) {
  const s = v.trim().replace(/^−/, "-");
  if (!/^[+-]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?$/.test(s)) return null;
  const n = Number(s.replaceAll(",", ""));
  return Number.isFinite(n) && Math.abs(n) < 1e14 ? n : null;
}
