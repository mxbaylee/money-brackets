"""Build the browser's geography index from the 2024 ACS and 2020 Census.

ZCTA links mean positive land overlap, never residence or a mailing address.
All identifiers use the same normalized summary-level prefixes as income rows.
"""

import argparse
import csv
import hashlib
import json
import shutil
import tempfile
from collections import defaultdict
from pathlib import Path
from urllib.request import urlopen

OUTPUT = Path(__file__).resolve().parents[1] / "public/data/geo.json"
ACS = "https://www2.census.gov/programs-surveys/acs/summary_file/2024/table-based-SF/documentation/"
REL = "https://www2.census.gov/geo/docs/maps-data/data/rel2020/zcta520/"
SOURCES = {
    "geo": (ACS + "Geos20245YR.txt",
            "b87a1d1a4db9f826d0d133d20cbf7d011932f9ec2cfa74eacf8c9cf387aea344"),
    "county": (REL + "tab20_zcta520_county20_natl.txt",
               "3ed41278d637dc249e0323306f68be8a6c234e3090f4de88ef328dee71aeaaaf"),
    "place": (REL + "tab20_zcta520_place20_natl.txt",
              "698a5dad71ed419411677d0ffd8ecd9331067f59c472cdd239b92c12f698285d"),
    "cousub": (REL + "tab20_zcta520_cousub20_natl.txt",
               "406d2f1b11692a185e930e53f63a68951e5b64dbb7b0cf201a934a8e54aee27b"),
}


def source(cache, url, expected):
    path = cache / url.rsplit("/", 1)[1]
    candidate = path if path.exists() else path.with_suffix(".part")
    if candidate != path:
        with urlopen(url, timeout=120) as response, candidate.open("wb") as out:
            shutil.copyfileobj(response, out)
    digest = hashlib.sha256()
    with candidate.open("rb") as data:
        for block in iter(lambda: data.read(1024 * 1024), b""):
            digest.update(block)
    if digest.hexdigest() != expected:
        raise ValueError(f"Unexpected Census file. Verify or refresh {candidate}")
    if candidate != path:
        candidate.replace(path)
    return path


def overlaps(path, kind):
    with path.open(encoding="utf-8-sig", newline="") as data:
        for row in csv.DictReader(data, delimiter="|"):
            code = row["GEOID_ZCTA5_20"]
            area = row[f"GEOID_{kind.upper()}_20"]
            if code and area and int(row["AREALAND_PART"]) > 0:
                full_land = int(row["AREALAND_PART"]) == int(row["AREALAND_ZCTA5_20"])
                yield "86000US" + code, area, row[f"NAMELSAD_{kind.upper()}_20"], full_land


def build(files):
    states, counties, places, zctas = {}, {}, {}, {}
    place_counties = defaultdict(set)
    ct_towns = {}
    with files["geo"].open(encoding="utf-8-sig", newline="") as data:
        rows = csv.reader(data, delimiter="|")
        columns = next(rows)
        for values in rows:
            level, component = values[2:4]
            if component != "00" or level not in {"040", "050", "060", "155", "160", "860"}:
                continue
            row = dict(zip(columns, values))
            state, name = row["STATE"], row["NAME"]
            county = "05000US" + state + row["COUNTY"]
            place = "16000US" + state + row["PLACE"]
            if level == "040":
                states["04000US" + state] = [name, row["STUSAB"]]
            elif level == "050":
                counties[county] = name.rsplit(", ", 1)[0]
            elif level == "060" and state == "09" and row["COUSUB"] != "00000":
                # Connecticut replaced counties with planning regions in 2022.
                # Its 169 towns retain their state-unique codes and names.
                key = (row["COUSUB"], name.split(", ", 1)[0])
                if key in ct_towns:
                    raise ValueError(f"Ambiguous Connecticut town {key}")
                ct_towns[key] = county
            elif level == "155":
                place_counties[place].add(county)
            elif level == "160":
                places[place] = [name.rsplit(", ", 1)[0], []]
            elif level == "860":
                zctas["86000US" + row["ZCTA5"]] = [set(), set()]

    for place, record in places.items():
        record[1] = sorted(place_counties[place])
        if not record[1] or not place_counties[place] <= counties.keys():
            raise ValueError(f"Missing ACS county relationship for {place}")

    for zcta, code, _, _ in overlaps(files["county"], "county"):
        if zcta in zctas and not code.startswith("09"):
            zctas[zcta][0].add("05000US" + code)
    for zcta, code, name, _ in overlaps(files["cousub"], "cousub"):
        if zcta in zctas and code.startswith("09"):
            zctas[zcta][0].add(ct_towns[code[5:], name])
    # A single listed place can still leave unincorporated land outside it.
    contained = set()
    for zcta, code, _, full_land in overlaps(files["place"], "place"):
        # A few 2020 place codes no longer exist. Never guess a replacement.
        place = "16000US" + code
        # Two historical links have no common county in the current ACS.
        if zcta in zctas and place in places and zctas[zcta][0] & place_counties[place]:
            zctas[zcta][1].add(place)
            if full_land:
                contained.add(zcta)
    for zcta, (county_ids, place_ids) in zctas.items():
        if not county_ids or not county_ids <= counties.keys():
            raise ValueError(f"Unresolved county for {zcta}")
        state_ids = {"04000US" + code[7:9] for code in county_ids}
        zctas[zcta] = [sorted(county_ids), sorted(place_ids), sorted(state_ids)]
        if zcta in contained and len(place_ids) == 1:
            zctas[zcta].append(True)

    return dict(states=states, counties=counties, places=places, zctas=zctas)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, help="Reuse downloaded Census files")
    parser.add_argument("--output", type=Path, default=OUTPUT)
    args = parser.parse_args()
    with tempfile.TemporaryDirectory() as tmp:
        cache = args.cache or Path(tmp)
        cache.mkdir(parents=True, exist_ok=True)
        index = build({key: source(cache, *spec) for key, spec in SOURCES.items()})
    args.output.parent.mkdir(parents=True, exist_ok=True)
    with args.output.open("w", encoding="utf-8") as out:
        json.dump(index, out, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
        out.write("\n")
    print({key: len(rows) for key, rows in index.items()})


if __name__ == "__main__":
    main()
