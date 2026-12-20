"""Build 2024 income and 2025 wealth tables from WID.world bulk releases.

Run python3 scripts/wid.py to fetch the current country ZIP files and validate
the edition. Use --cache DIR to keep and reuse the raw inputs outside the site.
The 2026-12-18 bulk release was retrieved on 2026-12-20. The data belong to
their source. See https://wid.world/codes-dictionary/ and
https://wid.world/data-quality/ for units and concept-specific grades.
"""
import argparse
import csv
import io
import json
import math
import re
import subprocess
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile

OUTPUT = Path(__file__).resolve().parents[1] / 'public/data/wid.json'
URL = 'https://wid.world/bulk_download/WID_fulldataset_{}.zip'
# Coverage requires validated national figures and conversions for both tabs.
# Poland is omitted because its 2025 market rate is carried forward (grade 2).
COUNTRIES = dict(pair.split(':') for pair in """
US:USD CA:CAD GB:GBP MX:MXN IN:INR AU:AUD DE:EUR FR:EUR ES:EUR IT:EUR
JP:JPY CN:CNY BR:BRL KR:KRW ZA:ZAR NZ:NZD ID:IDR SG:SGD PH:PHP NG:NGN
IE:EUR NL:EUR CH:CHF PT:EUR SE:SEK NO:NOK DK:DKK FI:EUR BE:EUR
AT:EUR GR:EUR CZ:CZK HU:HUF RO:RON TR:TRY IL:ILS AE:AED SA:SAR EG:EGP
BD:BDT PK:PKR KE:KES CO:COP CL:CLP PE:PEN TH:THB VN:VND MY:MYR TW:TWD
""".split())
WORLD = ('WO-PPP', 'WO-MER')


def download(cache, code):
    path = cache / f'{code}.zip'
    if not path.exists():
        temp = path.with_suffix('.part')
        subprocess.run(['curl', '-fsSL', '--retry', '3', '--max-time', '120',
                        URL.format(code), '-o', str(temp)], check=True)
        with ZipFile(temp) as z:
            z.getinfo(f'WID_data_{code}.csv')
        temp.replace(path)
        print(f'Fetched {code}', flush=True)
    return path


def fetch(cache):
    cache.mkdir(exist_ok=True, parents=True)
    with ThreadPoolExecutor(max_workers=3) as pool:
        return list(pool.map(lambda code: download(cache, code), (*WORLD, *COUNTRIES)))


PERCENTILES = ('p30p100', 'p50p100', 'p70p100')
INCOME = 'tptinc992j'
WEALTH = 'thweal992j'
PRICE = 'inyixx999i'
MARKET = 'xlcusx999i'
PPP = 'xlcusp999i'
HEADER = b'country;variable;percentile;year;value;age;pop;data_quality'


def metadata(z, code):
    with z.open('WID_countries.csv') as f:
        names = {row['alpha2']: row['shortname'] for row in
                 csv.DictReader(io.TextIOWrapper(f, encoding='utf-8'), delimiter=';')}
    with z.open(f'WID_metadata_{code}.csv') as f:
        rows = {row['variable']: row for row in
                csv.DictReader(io.TextIOWrapper(f, encoding='utf-8'), delimiter=';')
                if row['country'] == code}
    # WO-PPP has no ISO currency in WID metadata. Verify its unit separately
    # against the published PPP rate and the US numeraire.
    currency = {'WO-PPP': '', 'WO-MER': 'USD', **COUNTRIES}[code]
    for var in (INCOME, WEALTH):
        row = rows[var]
        if (row['unit'], row['shorttype'], row['shortpop'], row['shortage']) != (
                currency, 'Threshold', 'equal-split adults', 'Adults'):
            raise ValueError(f'{code} {var}: unexpected units or population')
    return {'US': 'United States', 'KR': 'South Korea', 'VN': 'Vietnam',
            'CZ': 'Czechia', 'TR': 'Türkiye'}.get(code, names[code])


def read(path):
    code = path.stem
    with ZipFile(path) as z:
        name = metadata(z, code)
        with z.open(f'WID_data_{code}.csv') as f:
            values = parse(f, code)
    return name, values


def parse(stream, code):
    if stream.readline().rstrip() != HEADER:
        raise ValueError(f'{code}: WID data schema changed')
    keys = {(var, p, year) for var, year in ((INCOME, 2024), (WEALTH, 2025))
            for p in PERCENTILES}
    keys.update((var, 'p0p100', year) for var in (PRICE, MARKET, PPP) for year in (2024, 2025))
    # Match a literal country prefix before decoding these large numeric CSVs.
    variables = '|'.join((INCOME, WEALTH, PRICE, MARKET, PPP))
    pattern = f'{code};(?:{variables});p(?:0|30|50|70)p100;202[45];.*'.encode()
    values = {}
    for line in re.findall(pattern, stream.read()):
        _, var, p, year, amount, age, pop, quality = line.decode().strip().split(';')
        key = (var, p, int(year))
        if key not in keys:
            continue
        value = float(amount)
        if (key in values or not math.isfinite(value) or age + pop != key[0][-4:]
                or int(quality) not in range(6)):
            raise ValueError(f'{code}: invalid or duplicate {key}')
        values[key] = (value, int(quality))
    if keys - values.keys():
        raise ValueError(f'{code}: missing {keys - values.keys()}')
    return values


def factor(data, var, year, *, national=False):
    value, quality = data[var, 'p0p100', year]
    if not math.isfinite(value) or value <= 0 or (national and quality < 3):
        raise ValueError(f'Unreliable {var} conversion in {year}')
    return value


def thresholds(data, variable, year, scale):
    amounts, grades = zip(*(data[variable, p, year] for p in PERCENTILES))
    low, median, high = (x * scale for x in amounts)
    if not (all(math.isfinite(x) for x in (low, median, high)) and low < median < high):
        raise ValueError(f'{variable}: invalid distribution')
    if variable == INCOME and min(grades) == 0:
        raise ValueError('Income distribution is an imputed regional average')
    return [low, high], median, min(grades)


def country(code, name, data, ppp, mer):
    def rate(var, year):
        return factor(data, var, year, national=True)

    if (rate(PRICE, 2025) != 1 or factor(ppp, PRICE, 2025) != 1
            or factor(mer, PRICE, 2025) != 1 or factor(ppp, PPP, 2025) != 1
            or factor(mer, MARKET, 2025) != 1):
        raise ValueError(f'{code}: check base year and world units')

    # WID's 2024 thresholds are expressed at 2025 prices. Translating the
    # world threshold to local 2025 units then deflating should agree with
    # deflating in PPP dollars first, then using the 2024 PPP conversion.
    price = rate(PRICE, 2024)
    local_ppp = price * rate(PPP, 2025)
    check = factor(ppp, PRICE, 2024) * rate(PPP, 2024)
    if not math.isclose(local_ppp, check, rel_tol=2e-7):
        raise ValueError(f'{code}: inconsistent PPP conversion')

    def metric(var, year, world, local_scale, world_scale):
        local, median, quality = thresholds(data, var, year, local_scale)
        global_pair, global_median, global_quality = thresholds(world, var, year, world_scale)
        return dict(fx=rate(MARKET, year), country=local, world=global_pair,
                    countryMedian=median, worldMedian=global_median,
                    countryQuality=quality, worldQuality=global_quality)

    return dict(name=name, currency=COUNTRIES[code],
                income=metric(INCOME, 2024, ppp, price, local_ppp),
                wealth=metric(WEALTH, 2025, mer, 1, rate(MARKET, 2025)))


def build(cache):
    ppp_path, mer_path, *paths = fetch(cache)
    # A cache from two different dates must never silently blend releases.
    dates = set()
    for path in (ppp_path, mer_path, *paths):
        with ZipFile(path) as z:
            for kind in ('data', 'metadata'):
                dates.add(z.getinfo(f'WID_{kind}_{path.stem}.csv').date_time[:3])
    if len(dates) != 1:
        raise ValueError(f'Mixed WID bulk release dates: {dates}')
    print('WID bulk data date', *dates)
    _, ppp = read(ppp_path)
    _, mer = read(mer_path)
    rates = {}
    result = {}
    for path in paths:
        code = path.stem
        name, data = read(path)
        entry = country(code, name, data, ppp, mer)
        for metric in ('income', 'wealth'):
            key = (metric, entry['currency'])
            fx = entry[metric]['fx']
            if rates.setdefault(key, fx) != fx:
                raise ValueError(f'{code}: conflicting {key} rates')
        result[code] = entry
    return result


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--cache', type=Path)
    args = cli.parse_args()
    with TemporaryDirectory() as scratch:
        table = build(args.cache or Path(scratch))
    OUTPUT.write_text(json.dumps(table, allow_nan=False, indent=2) + '\n', encoding='utf-8')
