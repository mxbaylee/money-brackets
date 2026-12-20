"""Generate family net worth thresholds from the Federal Reserve public extract."""
from __future__ import annotations

import argparse
import csv
import io
import json
import math
import subprocess
import zipfile
from pathlib import Path

YEAR = 2025
URL = f"https://www.federalreserve.gov/econres/files/scfp{YEAR}excel.zip"
OUTPUT = Path(__file__).resolve().parents[1] / 'public/data/scf.json'


def percentiles(pairs, probabilities=(0.3, 0.5, 0.7)):
    if not pairs or any(w <= 0 or not math.isfinite(w) or not math.isfinite(v) for v, w in pairs):
        raise ValueError("Invalid observations or weights")
    total = math.fsum(w for _, w in pairs)
    result = []
    cumulative = 0
    for value, weight in sorted(pairs):
        cumulative += weight
        while len(result) < len(probabilities) and cumulative >= total * probabilities[len(result)]:
            result.append(value)
    return result


def summarize(raw):
    by_family = {}
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        with z.open(f'SCFP{YEAR}.csv') as stream:
            for row in csv.DictReader(io.TextIOWrapper(stream, encoding='utf-8-sig')):
                family, record = int(row['YY1']), int(row['Y1'])
                imp = record % 10
                group = by_family.setdefault(family, {})
                if record // 10 != family or imp not in range(1, 6) or imp in group:
                    raise ValueError("Unexpected family identifiers")
                group[imp] = (float(row['NETWORTH']), float(row['WGT']))
    if len(by_family) < 3000 or any(len(group) != 5 for group in by_family.values()):
        raise ValueError("Incomplete imputation groups")
    all_pairs = [pair for group in by_family.values() for pair in group.values()]
    pooled = percentiles(all_pairs)
    # The number of half-point thresholds strictly below an amount is the
    # rounded weighted percentage with less wealth. Keep repeated cutoffs for ties.
    rank_cuts = percentiles(all_pairs, [(i + .5) / 100 for i in range(100)])
    runs = [percentiles([group[i] for group in by_family.values()]) for i in range(1, 6)]
    if not 0 < pooled[0] < pooled[1] < pooled[2]:
        raise ValueError("Inconsistent cutoffs")
    return dict(year=YEAR, families=len(by_family), pooled=pooled, implicates=runs, rankCuts=rank_cuts)


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--input', type=Path)
    args = cli.parse_args()
    content = args.input.read_bytes() if args.input else subprocess.check_output(
        ['curl', '-fsSL', '--retry', '3', '--max-time', '90', URL])
    OUTPUT.write_text(json.dumps(summarize(content), indent=2) + '\n')
