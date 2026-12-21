/** Inside-bin and exact-boundary classifications are prepared independently. */
export type Mode = "individual" | "household";
type Series = [
  total: number,
  low: number,
  high: number,
  codes: string,
  medianBin: number,
];
export type Row = [
  median: number | null,
  households: Series | null,
  individuals: Series | null,
];
export type ACS = Record<Mode, (number | null)[]> & {
  rows: Record<string, Row>;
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

export function estimate(acs: ACS, key: string, value: number, mode: Mode) {
  const row = acs.rows[key];
  const series = row?.[mode === "household" ? 1 : 2];
  if (!series)
    return {
      b: buckets.X,
      reason:
        "The survey has no usable estimate for this group. Try a wider area.",
    };
  const bins = acs[mode];
  const idx = bins.findLastIndex((v) => v === null || v <= value);
  const code = series[3][2 * idx - (idx > 0 && bins[idx] === value ? 1 : 0)];
  const b = buckets[code.toUpperCase()];
  if (!b) throw Error("Invalid comparison table");
  let reason = "";
  if (!reliable(b)) {
    const lo = bins[idx],
      hi = bins[idx + 1];
    const label = (value: number) => "$" + value.toLocaleString("en-US");
    const group =
      lo == null
        ? "under " + label(hi!)
        : hi == null
          ? "of " + label(lo) + " or more"
          : "from " + label(lo) + " to " + label(hi - 1);
    const cutoff =
      b === buckets.X
        ? "both cutoffs"
        : b === buckets.B
          ? "the cutoff for the top 30%"
          : "the cutoff for the bottom 30%";
    reason =
      code === code.toUpperCase()
        ? `Survey uncertainty reaches ${cutoff}. We can’t assign a single bracket.`
        : `The Census groups incomes ${group} together. That range and its survey uncertainty span ${cutoff}, so we can’t assign a single bracket.`;
  }
  return { b, reason };
}
export type Median = [number | null, number | null] | null;
export function medianBounds(acs: ACS, key: string, mode: Mode): Median {
  const row = acs.rows[key];
  if (!row) return null;
  if (mode === "household" && row[0] != null) return [row[0], row[0]];
  const i = row[mode === "individual" ? 2 : 1]?.[4];
  if (i == null) return null;
  return [acs[mode][i], acs[mode][i + 1] ?? null];
}
export function familyRank(scf: SCF, value: number) {
  return scf.rankCuts.filter((cut) => cut < value).length;
}
export function rangeBins(acs: ACS, key: string, mode: Mode) {
  const series = acs.rows[key]?.[mode === "household" ? 1 : 2];
  if (!series) return null;
  return [series[1], series[2]].map((index) => [
    acs[mode][index],
    acs[mode][index + 1],
  ]);
}
export function bracket(value: number, [low, high]: number[]) {
  if (!Number.isFinite(value) || !Number.isFinite(low) || !(low < high))
    throw Error("Missing or invalid threshold");
  const equal = (cut: number) =>
    Math.abs(value - cut) <= 4 * Number.EPSILON * Math.max(1, Math.abs(cut));
  if (equal(low)) return buckets.A;
  if (equal(high)) return buckets.B;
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
