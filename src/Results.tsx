import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { useState } from "react";
import {
  familyRank,
  reliable,
  type Median,
  type Mode,
  type SCF,
  type Distribution,
} from "./statistics.ts";
import {
  difference,
  medianLabel,
  relativeToMedian,
  scaleFor,
  usd,
} from "./comparisons.ts";
import { US } from "./places.ts";
import "./results.css";

type Area = {
  key: string;
  name: string;
  bounds: Median;
  b: string;
  reason: string;
};
type Income = { u: Mode; total: number; rows: Area[] };
type Wealth = { u: "family"; total: number; bracket: string };
type OnSelect = (index: number) => void;
function Track({
  bounds,
  scale,
  personal = false,
}: {
  bounds: Median;
  scale: (v: number) => number;
  personal?: boolean;
}) {
  const lo = bounds?.[0],
    hi = bounds?.[1];
  if (lo == null || hi == null) return null;
  const zero = scale(0);
  const start = Math.min(zero, scale(lo)),
    stop = Math.max(zero, scale(hi));
  return (
    <span className="dollarTrack" aria-hidden="true">
      <span
        className={personal ? "personalFill" : "medianFill"}
        style={{ left: start + "%", width: stop - start + "%" }}
      >
        {lo !== hi && (
          <span
            className="striped"
            style={{
              width: (100 * (scale(hi) - scale(lo))) / (stop - start) + "%",
            }}
          />
        )}
      </span>
      {(zero > 0 || hi === 0) && (
        <span className="origin" style={{ left: zero + "%" }} />
      )}
    </span>
  );
}
const areaLabel = (row: Area) => (row.key === US ? "the U.S." : row.name);
function IncomeChart({
  result,
  onSelect,
}: {
  result: Income;
  onSelect: OnSelect;
}) {
  const [index, setIndex] = useState(0);
  const { rows, total, u } = result,
    selected = rows[index],
    national = rows.at(-1)!;
  const individual = u === "individual",
    where = areaLabel(selected);
  const scale = scaleFor(
    total,
    rows.map((r) => r.bounds),
  );
  const gap = difference(total, selected.bounds);
  const stripes = rows.some(
    (r) =>
      r.bounds?.[0] != null &&
      r.bounds[1] != null &&
      r.bounds[0] !== r.bounds[1],
  );
  const nationalGap = difference(total, national.bounds);
  return (
    <div className="comparison">
      <div className="gap resultPad" role="status" aria-atomic="true">
        <h1 id="headline" tabIndex={-1} aria-describedby="sampleSum gapDetail">
          <em>{selected.b}</em> in {where}
          {where.endsWith(".") ? "" : "."}
        </h1>
        <p id="gapDetail">
          <b>{gap.headline}</b>
          {/^[A-Z]/.test(gap.detail) ? ". " : " "}
          {gap.detail}
          {gap.detail.endsWith(".") ? "" : "."}{" "}
          {gap.relative && <b>{gap.relative}.</b>}
        </p>
      </div>
      <div className="resultPad">
        <h2 id="compareTitle">Your income and area medians</h2>
        <p className="chartHelp">
          {individual
            ? "People aged 15+, including those with no income. "
            : ""}
          {rows.length > 1 ? "Select an area to compare your income." : ""}
        </p>
        <div className="barRow">
          <span className="barName">
            <span>You</span>
            <b>{usd(total)}</b>
          </span>
          <Track personal bounds={[total, total]} scale={scale} />
        </div>
        <div id="areas" role="group" aria-labelledby="compareTitle">
          {rows.map((r, i) => (
            <button
              className="barRow"
              key={r.key}
              aria-pressed={index === i}
              onClick={() => {
                setIndex(i);
                onSelect(i);
              }}
            >
              <span className="barName">
                <span>
                  {r.key === US ? "U.S." : r.name}
                  {index === i && (
                    <span className="checkMark" aria-hidden="true">
                      {" "}
                      ✓
                    </span>
                  )}
                </span>
                <b>{medianLabel(r.bounds)}</b>
              </span>
              <Track bounds={r.bounds} scale={scale} />
            </button>
          ))}
        </div>
        {stripes && (
          <p className="chartHelp chartKey">
            <span aria-hidden="true" className="striped" />
            Striped ends show the income range containing the estimated median.
          </p>
        )}
        {total < 0 && (
          <p className="chartHelp">
            The vertical line marks zero. Losses extend to the left.
          </p>
        )}
      </div>
      <div className="resultFoot resultPad">
        <h2>
          {selected.reason
            ? "Why the estimate is uncertain"
            : "How this bracket works"}
        </h2>
        <p id="caution">
          {selected.reason ||
            (selected.b === "Middle"
              ? "The middle bracket covers the middle 40% of " +
                (individual ? "people" : "households") +
                "."
              : `This income falls in the ${selected.b === "Upper" ? "top" : "bottom"} 30% of ${individual ? "people" : "households"} in this comparison.`)}
        </p>
        {selected !== national && (
          <p>
            <b>{national.b} in the U.S.</b>{" "}
            {nationalGap.relative
              ? `Your income is ${nationalGap.relative.toLowerCase()} nationally.`
              : `Estimated national median · ${medianLabel(national.bounds)}.`}
          </p>
        )}
      </div>
    </div>
  );
}

function ordinal(n: number) {
  const suffix =
    n >= 11 && n <= 13
      ? "th"
      : ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ||
        "th";
  return n + suffix;
}
function WealthChart({ result, scf }: { result: Wealth; scf: SCF }) {
  const { total, bracket } = result;
  const [low, mid, high] = scf.pooled;
  const rank = familyRank(scf, total),
    uncertain = !reliable(bracket);
  const rankText =
    rank === 0
      ? "Less than 1% of"
      : rank === 100
        ? "Over 99% of"
        : `About ${rank} in 100`;
  const rankLabel =
    rank === 0
      ? "Below 1st"
      : rank === 100
        ? "Above 99th"
        : "≈" + ordinal(rank);
  const gap = difference(total, [mid, mid]),
    middle = bracket === "Middle";
  const direction =
    Math.round(total * 100) === mid * 100
      ? "at"
      : total < mid
        ? "below"
        : "above";
  const moneyRows: [string, number, boolean][] = [
    ["Middle starts near", low, false],
    ["You", total, true],
    ["Median", mid, false],
    ["Upper starts near", high, false],
  ];
  return (
    <div className="comparison wealthChart">
      <div className="resultPad">
        <div className="resultTag">U.S. family net worth</div>
        <h1
          id="headline"
          tabIndex={-1}
          aria-describedby="sampleSum wealthSummary"
        >
          <em>{bracket}</em> bracket, {direction} the median.
        </h1>
        <p id="wealthSummary">
          <b>{rankText} U.S. families</b> have less net worth than your{" "}
          {usd(total)}. The estimated median is {usd(mid)}.
        </p>
        <div className="bracketMap">
          <div className="rankFlag" aria-hidden="true">
            <div
              className="littleCoin"
              style={{ left: Math.min(91, Math.max(9, rank)) + "%" }}
            >
              <svg viewBox="0 0 330 300">
                <use href="#coin" />
              </svg>
            </div>
            <span
              style={{
                left: `clamp(min(50%, 6.75em), ${rank}%, 100% - min(50%, 6.75em))`,
              }}
            >
              You · {rankLabel} percentile
            </span>
            <i style={{ left: rank + "%" }} />
          </div>
          <div className="bracketBands">
            {["Lower", "Middle", "Upper"].map((name, i) => (
              <div
                key={name}
                className={
                  bracket.toLowerCase().includes(name.toLowerCase())
                    ? "activeBand"
                    : ""
                }
              >
                {name}
                <small>{i === 1 ? 40 : 30}%</small>
              </div>
            ))}
          </div>
          <div className="midLabel">Median · {usd(mid)}</div>
        </div>
        <div className="wealthWhy">
          <h2>
            {uncertain
              ? "Why two possible brackets?"
              : middle
                ? "How can that be middle?"
                : "How the brackets work"}
          </h2>
          <p>
            {uncertain
              ? "The survey’s five estimates disagree about the cutoff near your amount, so either bracket is possible."
              : "Line up 100 families by net worth. Families 31 through 70 are in the middle. The median sits between families 50 and 51."}
          </p>
        </div>
      </div>
      <div className="resultFoot resultPad">
        <h2>U.S. family net worth</h2>
        <dl className="moneyRows">
          {moneyRows
            .sort((a, b) => a[1] - b[1])
            .map(([name, value, you]) => (
              <div key={name} className={you ? "youRow" : ""}>
                <dt>{name}</dt>
                <dd>{usd(value)}</dd>
              </div>
            ))}
        </dl>
        <p>
          Your net worth is{" "}
          <b>
            {direction === "at"
              ? "at the median"
              : gap.headline + " " + direction + " the median"}
          </b>
          .{" "}
          {total < 0
            ? "Negative net worth means debts exceed assets."
            : middle && direction !== "at"
              ? `That puts you in the ${total < mid ? "lower" : "upper"} half of the middle bracket.`
              : ""}
        </p>
        <p className="chartHelp">
          Ranks are rounded estimates for U.S. families. The survey doesn’t
          measure wealth by ZIP area.
        </p>
      </div>
    </div>
  );
}
export function mountResults(
  target: HTMLElement,
  scf: SCF,
  onSelect: OnSelect,
) {
  const root = createRoot(target);
  return (result: Income | Wealth | null) =>
    flushSync(() =>
      root.render(
        result === null ? null : result.u === "family" ? (
          <WealthChart result={result} scf={scf} />
        ) : (
          <IncomeChart result={result} onSelect={onSelect} />
        ),
      ),
    );
}

type WorldResult = {
  base: Distribution;
  per: number;
  // Units of the residence currency per unit of the entered currency.
  rate: number;
  country: string;
  code: string;
  rows: { k: "n" | "w"; b: string }[];
};

function WorldChart({ base, per, rate, country, code, rows }: WorldResult) {
  if (!rows.length)
    return <p>We don’t have a verified conversion for this comparison.</p>;
  const currency = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: code,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const format = (v: number) =>
    currency.format(v).replace(/\.00$/, "").replace("-", "−");
  const comparisons = rows.map(({ k, b }) => {
    const side = k === "n" ? "country" : "world";
    const median = base[`${side}Median`] / rate;
    const [low, high] = base[side].map((cut) => cut / rate);
    return { label: k === "n" ? country : "World", b, median, low, high };
  });
  const scale = scaleFor(
    per,
    comparisons.map(({ median }) => [median, median]),
  );
  return (
    <>
      <h2>How your share compares</h2>
      <p className="chartHelp">
        Estimated medians for adults aged 20+ · {code}
      </p>
      <div className="barRow">
        <span className="barName">
          <span>You</span>
          <b>{format(per)}</b>
        </span>
        <Track personal bounds={[per, per]} scale={scale} />
      </div>
      {comparisons.map(({ label, b, median }) => {
        const delta = per - median;
        const relative = relativeToMedian(per, median);
        return (
          <div className="barRow" key={label}>
            <span className="barName">
              <span>{label} median</span>
              <b>{format(median)}</b>
            </span>
            <Track bounds={[median, median]} scale={scale} />
            <p className="chartHelp">
              <b>{b}</b> ·{" "}
              {Math.abs(delta) < 0.005 ? (
                "At the median"
              ) : (
                <>
                  {format(Math.abs(delta))} {delta > 0 ? "above" : "below"}
                  {relative && ` (${relative})`}
                </>
              )}
            </p>
          </div>
        );
      })}
      {per < 0 && (
        <p className="chartHelp">
          The vertical line marks zero. Negative amounts extend to the left.
        </p>
      )}
      <details>
        <summary>See middle bracket ranges</summary>
        <p>The middle 40% of adults fall between these estimated cutoffs.</p>
        {comparisons.map(({ label, low, high }) => (
          <p key={label}>
            <b>{label}</b> · {format(low)} to {format(high)}
          </p>
        ))}
        {rows.some(({ b }) => !reliable(b)) && (
          <p>At a cutoff, either neighboring bracket is possible.</p>
        )}
      </details>
    </>
  );
}

export function mountWorld(target: HTMLElement) {
  const root = createRoot(target);
  return (result: WorldResult | null) =>
    flushSync(() => root.render(result && <WorldChart {...result} />));
}
