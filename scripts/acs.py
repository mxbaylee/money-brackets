"""Build public/data/acs.json from the 2020–24 ACS 5-year detailed tables.

Run python3 scripts/acs.py [--cache PATH]. Inputs are in 2024 dollars.
The first build downloads about 256 MiB. Raw tables stay in the cache.
See https://api.census.gov/data/2024/acs/acs5/groups/{table}.html for cells.
"""
import argparse
import hashlib
import json
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "public/data/acs.json"
SOURCE = ("https://www2.census.gov/programs-surveys/acs/summary_file/"
          "2024/table-based-SF/data/5YRData/")
SHA256 = {
    "B19013": "b25a176b0e6c339b6f3a2a0d3d8446bf06f5f080b4395993ec9a8313efb1c229",
    "B19326": "d5307e46374dd5795f584bb1d9bd625f0d1b3a3f8ca0552c5f8a7b799b98933f",
}
# Keep only whole areas. Drop the variant/component suffix for app IDs.
PREFIX = {"0100000US": "01000US", "0400000US": "04000US", "0500000US": "05000US",
          "1600000US": "16000US", "860Z200US": "86000US"}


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
    # Exclude suppressed and open-ended estimates (negative Census sentinels).
    # A nonpositive denominator at either end cannot support a ratio.
    return [value, margin] if value > margin >= 0 else None


def build(cache):
    cache.mkdir(exist_ok=True, parents=True)
    # First cell in each table is the overall median and its 90% margin of error.
    # Keep both units independent, including areas missing one or both estimates.
    rows = {}
    for index, table in enumerate(("B19013", "B19326")):
        for key, estimates, margins in observations(download(cache, table)):
            row = rows.setdefault(key, [])
            if len(row) != index:
                raise ValueError(f"Unexpected geography {key} in {table}")
            row.append(median(estimates[1], margins[1]))
    if len(rows) != 69377 or any(len(row) != 2 for row in rows.values()):
        raise ValueError("Incomplete geography coverage")
    if not all(rows["01000US"]):
        raise ValueError("Missing national median")
    return {"rows": rows}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, default=ROOT / ".cache/acs")
    parser.add_argument("--output", type=Path, default=OUTPUT)
    args = parser.parse_args()
    data = build(args.cache)
    args.output.parent.mkdir(exist_ok=True, parents=True)
    args.output.write_text(json.dumps(data, separators=(",", ":")) + "\n", encoding="ascii")
    print(f"Wrote {len(data['rows']):,} geographies to {args.output}")
