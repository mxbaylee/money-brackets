import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { useState } from "react";
import {
  familyRank,
  reliable,
  incomeCuts,
  incomeLabel,
  buckets,
  worldCuts,
  type Mode,
  type SCF,
  type Distribution,
  type estimate,
} from "./statistics.ts";
import {
  difference,
  relativeToMedian,
  multiple,
  scaleFor,
  usd,
} from "./comparisons.ts";
import { US } from "./places.ts";
import "./results.css";

type Area = NonNullable<ReturnType<typeof estimate>> & {
  key: string;
  name: string;
};
type Income = { u: Mode; total: number; rows: Area[]; missing: string[] };
type Wealth = { u: "family"; total: number; bracket: string };
type OnSelect = (index: number) => void;
type Scale = (value: number) => number;
const names = ["Lower", "Middle", "Upper"];
const areaLabel = (row: Area) => (row.key === US ? "the U.S." : row.name);

function Track({
  value,
  scale,
  personal = false,
}: {
  value: number;
  scale: Scale;
  personal?: boolean;
}) {
  const zero = scale(0),
    end = scale(value);
  return (
    <span className="dollarTrack" aria-hidden="true">
      <span
        className={personal ? "personalFill" : "medianFill"}
        style={{
          left: Math.min(zero, end) + "%",
          width: Math.abs(end - zero) + "%",
        }}
      />
      {(zero > 0 || value === 0) && (
        <span className="origin" style={{ left: zero + "%" }} />
      )}
    </span>
  );
}

function Marker({ position, label }: { position: number; label?: string }) {
  const left = Math.max(0, Math.min(100, position));
  return (
    <div className="rankFlag" aria-hidden="true">
      <div
        className="littleCoin"
        style={{ left: `clamp(26px, ${left}%, 100% - 26px)` }}
      >
        <svg viewBox="0 0 330 300">
          <use href="#coin" />
        </svg>
      </div>
      {label && (
        <span
          style={{
            left: `clamp(min(50%, 6.75em), ${left}%, 100% - min(50%, 6.75em))`,
          }}
        >
          {label}
        </span>
      )}
      <i style={{ left: left + "%" }} />
    </div>
  );
}
function WealthBands({ bracket }: { bracket: string }) {
  return (
    <div className="bracketBands">
      {names.map((name, i) => (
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
  );
}

function IncomeMap({
  total,
  median,
  margin = 0,
  b,
  format = (n) => usd(Math.round(n)),
}: {
  total: number;
  median: number;
  margin?: number;
  b: string;
  format?: (v: number) => string;
}) {
  const [lower, upper] = incomeCuts(median);
  const uncertain = !reliable(b);
  const bands =
    b === buckets.X
      ? [0, 1]
      : b === buckets.A
        ? [0]
        : b === buckets.B
          ? [1]
          : [];
  const pos = (n: number) =>
    Math.max(0, Math.min(100, ((n / median) * 100) / 3));
  return (
    <div className="incomeMap">
      <h2>
        {total < 0
          ? "Your income is below zero"
          : multiple(total, median) + " the estimated median"}
      </h2>
      <div aria-hidden="true">
        <Marker position={pos(total)} />
        <div className="bracketBands incomeBands">
          {names.map((name) => (
            <div key={name} className={b === name ? "activeBand" : ""}>
              {name}
            </div>
          ))}
          {bands.map((i) => {
            const start = pos(incomeCuts(median - margin)[i]),
              end = pos(incomeCuts(median + margin)[i]);
            return (
              <span
                key={i}
                className="striped"
                style={{ left: start + "%", width: end - start + "%" }}
              />
            );
          })}
        </div>
        <div className="ruler">
          <span>0</span>
          <span>1× median</span>
          <span>2×</span>
          <span>3×+</span>
        </div>
      </div>
      <p>
        Middle income runs from about{" "}
        <b>
          {format(lower)} to {format(upper)}
        </b>
        .
      </p>
      <p className="chartHelp">
        That’s two-thirds to twice the median.{" "}
        {margin > 0 && `Survey margin for the median ±${format(margin)}. `}
        {uncertain && "Stripes show where the cutoff could fall. "}
        {total > 3 * median
          ? "Your amount is beyond the right edge."
          : total < 0
            ? "The scale starts at zero."
            : ""}
      </p>
    </div>
  );
}

function Uncertainty({ row }: { row: Area }) {
  const { median, margin, b, point } = row;
  if (reliable(b)) return null;
  if (b === buckets.X)
    return (
      <p className="caution">
        The survey margin spans both cutoffs. All three brackets are possible.
      </p>
    );
  const i = b === buckets.A ? 0 : 1;
  const low = incomeCuts(median - margin)[i],
    high = incomeCuts(median + margin)[i];
  return (
    <p className="caution">
      The best estimate is <b>{point.toLowerCase()}</b>. The cutoff could fall
      between about {usd(Math.round(low))} and {usd(Math.round(high))}, so
      either {b.toLowerCase()} is possible.
    </p>
  );
}

function IncomeChart({
  result,
  onSelect,
}: {
  result: Income;
  onSelect: OnSelect;
}) {
  const [index, setIndex] = useState(0);
  const { rows, total, u, missing } = result,
    selected = rows[index],
    national = rows.at(-1)!;
  const { median, margin, b } = selected,
    where = areaLabel(selected);
  const scale = scaleFor(
    total,
    rows.map((r) => r.median),
  );
  const gap = difference(total, median, margin);
  const relative = relativeToMedian(total, median);
  const nearMedian = Math.abs(total - median) <= margin;
  return (
    <div className="comparison incomeChart">
      <div className="gap resultPad" role="status" aria-atomic="true">
        {missing.length > 0 && (
          <p className="chartHelp" id="missingArea">
            No usable median for {new Intl.ListFormat("en").format(missing)}.
            Showing available areas.
          </p>
        )}
        <h1
          id="headline"
          tabIndex={-1}
          aria-describedby={
            (missing.length ? "missingArea " : "") +
            "sampleSum gapDetail incomePosition"
          }
        >
          {b === buckets.A || b === buckets.B ? (
            <>
              Near the <em>{b === buckets.A ? "lower" : "upper"}</em> cutoff
            </>
          ) : (
            <em>{incomeLabel(b)}</em>
          )}{" "}
          in {where}
          {where.endsWith(".") ? "" : "."}
        </h1>
        <p id="gapDetail">
          {nearMedian ? (
            <>
              <b>{gap.headline}.</b>{" "}
              {Math.abs(total - median) >= 0.005
                ? usd(Math.abs(total - median)) +
                  (total > median ? " above" : " below") +
                  " the estimated " +
                  usd(median) +
                  ", within the survey margin."
                : "Estimated median · " + usd(median) + "."}
            </>
          ) : (
            <>
              <b>
                {gap.headline}
                {relative.endsWith("%") && ` (${relative.toLowerCase()})`}
              </b>{" "}
              {gap.detail} of {usd(median)}.
            </>
          )}
        </p>
        <div id="incomePosition">
          <Uncertainty row={selected} />
          <IncomeMap total={total} median={median} margin={margin} b={b} />
        </div>
        {selected !== national && (
          <p className="national">
            <b>{incomeLabel(national.b)} in the U.S.</b>{" "}
            {total >= 0 &&
              `Your income is ${multiple(total, national.median).toLowerCase()} the national median.`}
          </p>
        )}
      </div>
      <div className="resultPad">
        <h2 id="compareTitle">Your income and area medians</h2>
        <p className="chartHelp">
          {u === "individual"
            ? "People aged 15+ with income. "
            : "Households of all sizes. "}
          {rows.length > 1 && "Select an area to change the comparison."}
        </p>
        <div className="barRow">
          <span className="barName">
            <span>You</span>
            <b>{usd(total)}</b>
          </span>
          <Track value={total} scale={scale} personal />
        </div>
        <div id="areas" role="group" aria-labelledby="compareTitle">
          {rows.map((r, i) => (
            <button
              key={r.key}
              className="barRow"
              aria-pressed={i === index}
              onClick={() => {
                setIndex(i);
                onSelect(i);
              }}
            >
              <span className="barName">
                <span>
                  {r.key === US ? "U.S." : r.name}
                  {index === i && <span aria-hidden="true"> ✓</span>}
                </span>
                <b>{usd(r.median)}</b>
              </span>
              <Track value={r.median} scale={scale} />
              <span className="chartHelp">
                {incomeLabel(r.b)} · {multiple(total, r.median)}
              </span>
            </button>
          ))}
        </div>
        {total < 0 && (
          <p className="chartHelp">
            The vertical line marks zero. Losses extend to the left.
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
  const gap = difference(total, mid),
    middle = bracket === "Middle";
  const direction =
    Math.round(total * 100) === mid * 100
      ? "at"
      : total < mid
        ? "below"
        : "above";
  const scale = scaleFor(total, [low, mid, high]);
  const moneyRows: [string, number, boolean][] = [
    ["You", total, true],
    ["Middle starts near", low, false],
    ["Median", mid, false],
    ["Upper starts near", high, false],
  ];
  return (
    <div className="comparison wealthChart">
      <div className="resultPad">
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
          <Marker position={rank} label={`You · ${rankLabel} percentile`} />
          <WealthBands bracket={bracket} />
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
        <h2>U.S. family net worth in dollars</h2>
        <div className="moneyRows">
          {moneyRows.map(([name, value, you]) => (
            <div key={name} className="barRow">
              <span className="barName">
                <span>{name}</span>
                <b>{usd(value)}</b>
              </span>
              <Track value={value} scale={scale} personal={you} />
            </div>
          ))}
        </div>
        <p>
          Your net worth is{" "}
          <b>
            {direction === "at"
              ? "at the median"
              : gap.headline + " " + direction + " the median"}
          </b>
          .{" "}
          {total < 0
            ? "Debts exceed assets. The vertical line marks zero."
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
  wealth: boolean;
  base: Distribution;
  per: number;
  // Units of the residence currency per unit of the entered currency.
  rate: number;
  country: string;
  code: string;
  rows: { k: "n" | "w"; b: string }[];
};

function WorldChart({
  base,
  per,
  rate,
  country,
  code,
  rows,
  wealth,
}: WorldResult) {
  const [picked, pick] = useState<"n" | "w">("w");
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
    const [low, high] = worldCuts(base, side, wealth).map((cut) => cut / rate);
    return { k, label: k === "n" ? country : "World", b, median, low, high };
  });
  const scale = scaleFor(
    per,
    comparisons.map(({ median }) => median),
  );
  const active =
    comparisons.find((item) => item.k === picked) ?? comparisons[0];
  return (
    <>
      <section className="adultMap">
        <div className="resultTag">
          {active.label} · {active.b}
        </div>
        {wealth ? (
          <>
            <WealthBands bracket={active.b} />
            <p className="chartHelp">
              The middle 40% of adults have about {format(active.low)} to{" "}
              {format(active.high)} each.
            </p>
          </>
        ) : (
          <IncomeMap
            total={per}
            median={active.median}
            b={active.b}
            format={(value) => format(Math.round(value))}
          />
        )}
      </section>
      <h2>How your share compares</h2>
      <p className="chartHelp">
        Estimated medians for adults aged 20+ · {code}.{" "}
        {rows.length > 1 && "Select a median to see its bracket chart."}
      </p>
      <div className="barRow">
        <span className="barName">
          <span>You</span>
          <b>{format(per)}</b>
        </span>
        <Track personal value={per} scale={scale} />
      </div>
      {comparisons.map(({ label, b, median }, i) => {
        const delta = per - median;
        const relative = wealth
          ? relativeToMedian(per, median)
          : per >= 0
            ? multiple(per, median) + " the median"
            : "";
        return (
          <button
            type="button"
            className="barRow"
            key={label}
            aria-pressed={active === comparisons[i]}
            onClick={() => pick(comparisons[i].k)}
          >
            <span className="barName">
              <span>{label} median</span>
              <b>{format(median)}</b>
            </span>
            <Track value={median} scale={scale} />
            <span className="chartHelp">
              <b>{b}</b> ·{" "}
              {Math.abs(delta) < 0.005 ? (
                "At the median"
              ) : (
                <>
                  {format(Math.abs(delta))} {delta > 0 ? "above" : "below"}
                  {relative && ` (${relative})`}
                </>
              )}
            </span>
          </button>
        );
      })}
      {per < 0 && (
        <p className="chartHelp">
          The vertical line marks zero. Negative amounts extend to the left.
        </p>
      )}
      <details>
        <summary>See middle bracket ranges</summary>
        <p>
          {wealth
            ? "The middle 40% of adults fall between these estimated cutoffs."
            : "Income cutoffs use two-thirds and twice the median per adult."}
        </p>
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
