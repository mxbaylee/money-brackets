"""Build public/data/acs.json from the 2020–24 ACS 5-year detailed tables.

Run python3 scripts/acs.py [--cache PATH]. Inputs are in 2024 dollars.
The first build downloads about 256 MiB. Raw tables stay in the cache.
See https://api.census.gov/data/2024/acs/acs5/groups/{table}.html for cells.
"""
import argparse
import hashlib
import json
import math
import subprocess
from itertools import accumulate
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "public/data/acs.json"
SOURCE = ("https://www2.census.gov/programs-surveys/acs/summary_file/"
          "2024/table-based-SF/data/5YRData/")
SHA256 = {
    "B19013": "b25a176b0e6c339b6f3a2a0d3d8446bf06f5f080b4395993ec9a8313efb1c229",
    "B19001": "1af421b3b9d0f85dbd938cd518ad5d01c693fa2870f24e1089552ea5c1e6683f",
    "B19325": "5c95f4d484a9a15ec387ff05637b51ec17433573fcfa99cc4a973ca6f7e35eaa",
}
# Keep only whole areas. Drop the variant/component suffix for app IDs.
PREFIX = {"0100000US": "01000US", "0400000US": "04000US", "0500000US": "05000US",
          "1600000US": "16000US", "860Z200US": "86000US"}
HOUSEHOLD = [None, 10000, 15000, 20000, 25000, 30000, 35000, 40000,
             45000, 50000, 60000, 75000, 100000, 125000, 150000, 200000]
INDIVIDUAL = [None, *range(2500, 25001, 2500), 30000, 35000, 40000, 45000,
              50000, 55000, 65000, 75000, 100000]
# B19325 covers everyone 15+. Combine the four sex/work groups. Zero income
# belongs with losses and $1–2,499. Skip each "with income" subtotal.
NO_INCOME = (4, 27, 51, 74)
HOUSEHOLD_CELLS = [(i,) for i in range(2, 18)]
PERSON_CELLS = [tuple(n + offset for n in NO_INCOME) for offset in range(2, 22)]
PERSON_CELLS[0] += NO_INCOME
CONTROLLED = -555555555


def download(cache, table):
    path = cache / f"acsdt5y2024-{table.lower()}.dat"
    source = path if path.exists() else path.with_suffix(".part")
    if source != path:
        subprocess.run(["curl", "-fsSL", "--retry", "3", "--max-time", "300",
                        "-o", str(source), SOURCE + path.name], check=True)
    digest = hashlib.sha256()
    with source.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1 << 20), b""):
            digest.update(chunk)
    if digest.hexdigest() != SHA256[table]:
        raise ValueError(f"Unexpected {source} checksum. Check the Census release.")
    if source != path:
        source.replace(path)
    return path


def observations(path):
    with path.open(encoding="ascii") as stream:
        next(stream)  # Checksummed tables contain alternating estimates and MOEs.
        for line in stream:
            prefix = PREFIX.get(line[:9])
            if prefix:
                geo, values = line.rstrip().split("|", 1)
                cells = list(map(int, values.split("|")))
                yield prefix + geo[9:], [0, *cells[::2]], [0, *cells[1::2]]


def median(value, margin):
    # Open-ended medians use sentinel dollar values and a negative MOE.
    return value if value > 0 and margin >= 0 else None


def proportion_margin(numerator, variance, total, total_margin):
    """Approximate ACS 90% MOE for a subset proportion, in fractional units.

    Sum squared cell MOEs, subtract the denominator term for a proportion,
    and use the ratio formula if the radicand goes negative. See
    https://www2.census.gov/programs-surveys/acs/tech_docs/statistical_testing/2021_Instructions_for_Stat_Testing_ACS.pdf
    """
    term = (numerator / total * total_margin) ** 2
    return math.sqrt(variance - term if variance >= term else variance + term) / total


def level(share):
    return 0 if share < 0.30 else 1 if share < 0.70 else 2


def classify(counts, variances, total, total_margin):
    """Return [published total, p30 bin, p70 bin, bracket codes, median bin].

    Code 2*i covers bin i's interior. Code 2*i-1 covers the exact start
    of bin i>0. l/m/u are lower/middle/upper, a and b span adjacent pairs,
    x spans all three. Uppercase means only survey uncertainty made the
    classification ambiguous.
    """
    size = len(counts)
    sums = list(accumulate(counts, initial=0))
    squared = list(accumulate(variances, initial=0))
    # Published totals and summed cells can differ slightly due to rounding.
    center = [min(1, n / total) for n in sums[:-1]] + [1.0]
    lower, upper = center.copy(), center.copy()
    for i in range(1, size):
        # Aggregate fewer bins by using the upper tail for later boundaries.
        count, variance = sums[i], squared[i]
        if i > size / 2:
            count, variance = sums[-1] - count, squared[-1] - variance
        error = proportion_margin(count, variance, total, total_margin)
        lower[i] -= error
        upper[i] += error

    # Widen inconsistent bounds so possible ranks never fall as income rises.
    for i in range(size - 1, 0, -1):
        lower[i] = min(lower[i], lower[i + 1])
    for i in range(1, size):
        upper[i] = max(upper[i], upper[i - 1])

    def code(left, right):
        label = ("lax", "-mb", "--u")[level(lower[left])][level(upper[right])]
        if label in "abx" and level(center[left]) == level(center[right]):
            return label.upper()
        return label

    codes = "".join(code((i + 1) // 2, i // 2 + 1) for i in range(2 * size - 1))
    cuts = [next(i for i, v in enumerate(center[1:]) if v >= q) for q in (0.3, 0.7)]
    middle = next(i for i, v in enumerate(center[1:]) if v >= 0.5)
    return [total, *cuts, codes, middle]


def distribution(estimates, margins, groups):
    if estimates[1] <= 0 or min(estimates) < 0:
        return None
    errors = [0 if m == CONTROLLED else m for m in margins]
    if min(errors) < 0:
        return None
    counts = [sum(estimates[j] for j in group) for group in groups]
    variances = [sum(errors[j] ** 2 for j in group) for group in groups]
    if abs(sum(counts) - estimates[1]) > sum(map(len, groups)) / 2 + 1:
        raise ValueError("Grouped counts disagree with published total")
    return classify(counts, variances, estimates[1], errors[1])


def build(cache):
    cache.mkdir(exist_ok=True, parents=True)
    rows = {key: [median(e[1], m[1])] for key, e, m in observations(download(cache, "B19013"))}
    for index, (table, groups) in enumerate([("B19001", HOUSEHOLD_CELLS),
                                            ("B19325", PERSON_CELLS)], start=1):
        for key, estimates, margins in observations(download(cache, table)):
            if len(rows[key]) != index:
                raise ValueError(f"Unexpected geography {key} in {table}")
            rows[key].append(distribution(estimates, margins, groups))
    if len(rows) != 69377 or any(len(row) != 3 for row in rows.values()):
        raise ValueError("Incomplete geography coverage")
    return {"household": HOUSEHOLD, "individual": INDIVIDUAL, "rows": rows}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, default=ROOT / ".cache/acs")
    parser.add_argument("--output", type=Path, default=OUTPUT)
    args = parser.parse_args()
    data = build(args.cache)
    args.output.parent.mkdir(exist_ok=True, parents=True)
    args.output.write_text(json.dumps(data, separators=(",", ":")) + "\n", encoding="ascii")
    print(f"Wrote {len(data['rows']):,} geographies to {args.output}")
