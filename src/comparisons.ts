const dollars = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});
export function usd(value: number) {
  return dollars.format(value).replace("-", "−");
}
export function relativeToMedian(value: number, median: number) {
  if (median <= 0 || value < 0 || value === median) return "";
  const ratio = value / median;
  if (ratio >= 2) return ratio.toFixed(1) + "× the median";
  const pct = (100 * Math.abs(value - median)) / median;
  if (value > 0 && pct >= 99.5) return "Nearly 100%";
  return (pct < 1 ? "Under 1" : Math.round(pct)) + "%";
}

export function multiple(value: number, median: number) {
  const ratio = value / median;
  if (value < 0) return "Negative income";
  if (value === 0) return "0×";
  if (ratio < 0.005) return "Under 0.01×";
  for (const [cut, label] of [
    [2 / 3, "⅔"],
    [1, "1"],
    [2, "2"],
    [3, "3"],
  ] as const) {
    if (Math.abs(ratio - cut) < Number.EPSILON * 8) return label + "×";
    if (ratio.toFixed(2) === cut.toFixed(2))
      return (ratio < cut ? "Just under " : "Just over ") + label + "×";
  }
  return (
    ratio.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }) + "×"
  );
}
export function difference(value: number, median: number, margin = 0) {
  const delta = Math.round(value * 100) / 100 - median;
  if (!delta || Math.abs(delta) <= margin)
    return {
      headline: delta ? "Close to the median" : "At the median",
      detail: "Estimated median · " + usd(median),
    };
  return {
    headline: usd(Math.abs(delta)),
    detail: (delta > 0 ? "above" : "below") + " the estimated median",
  };
}

// Use a shared linear scale with a visible zero when amounts are negative.
export function scaleFor(value: number, medians: number[]) {
  const start = Math.min(0, value, ...medians),
    end = Math.max(0, value, ...medians);
  return (x: number) => ((x - start) * 100) / (end - start || 1);
}
