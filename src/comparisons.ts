import type { Median } from "./statistics.ts";

const dollars = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});
export function usd(value: number) {
  return dollars.format(value).replace("-", "−");
}
function compact(value: number) {
  return value >= 1000 && value % 1000 === 0
    ? "$" + (value / 1000).toLocaleString("en-US") + "k"
    : usd(value);
}
export function medianLabel(bounds: Median) {
  if (!bounds) return "Unavailable";
  const [lo, hi] = bounds;
  if (lo == null) return hi == null ? "Unavailable" : "Under " + usd(hi);
  if (hi == null) return usd(lo) + " or more";
  return lo === hi ? usd(lo) : compact(lo) + "–" + compact(hi);
}
export function relativeToMedian(value: number, median: number) {
  if (median <= 0 || value < 0 || value === median) return "";
  const ratio = value / median;
  if (ratio >= 2) return ratio.toFixed(1) + "× the median";
  const pct = (100 * Math.abs(value - median)) / median;
  return (pct < 1 ? "Under 1" : Math.round(pct)) + "%";
}
// Compare against both ends of a grouped median. No midpoint interpolation.
export function difference(value: number, bounds: Median) {
  const lo = bounds?.[0],
    hi = bounds?.[1];
  const v = Math.round(value * 100) / 100;
  if (lo == null || hi == null) {
    if (lo != null && v < lo)
      return {
        headline: "At least " + usd(lo - v),
        detail: "below the estimated median of " + medianLabel(bounds),
      };
    if (hi != null && v > hi)
      return {
        headline: "Over " + usd(v - hi),
        detail: "above the estimated median, which is below " + usd(hi),
      };
    return bounds
      ? {
          headline: "Median range",
          detail: medianLabel(bounds) + ". The survey leaves one end open.",
        }
      : {
          headline: "Median unavailable",
          detail: "There’s no usable median estimate for this group.",
        };
  }
  if (v >= lo && v <= hi)
    return {
      headline: lo === hi ? "At the median" : "Within the median range",
      detail: "Estimated median · " + medianLabel(bounds),
    };
  const above = v > hi;
  const min = above ? v - hi : lo - v,
    max = above ? v - lo : hi - v;
  const headline = lo === hi ? usd(min) : compact(min) + "–" + compact(max);
  const direction = above ? "above" : "below";
  let relative = "";
  if (lo > 0 && v >= 0) {
    if (lo === hi) {
      relative = relativeToMedian(v, lo);
      if (relative.endsWith("%")) relative += " " + direction + " the median";
    } else if (above && v / hi >= 1.1) {
      const first = +(v / hi).toFixed(1),
        last = +(v / lo).toFixed(1);
      relative = (first === last ? first : first + "–" + last) + "× the median";
    }
  }
  return { headline, detail: direction + " the estimated median", relative };
}

// All bars share one linear dollar axis. Negative entries extend left of zero.
export function scaleFor(value: number, medians: Median[]) {
  const ends = medians.flatMap((m) =>
    m?.[0] != null && m[1] != null ? [m[1]] : [],
  );
  const start = Math.min(0, value),
    end = Math.max(0, value, ...ends);
  return (x: number) => ((x - start) * 100) / (end - start || 1);
}
