"""Check each pinned release in isolation and prepare reviewable data changes."""
import json
import re
import subprocess
import sys
from datetime import date, timedelta, timezone, datetime
from pathlib import Path
from tempfile import TemporaryDirectory

DATA = Path('public/data')
SOURCES = {
    'acs': ('https://www2.census.gov/programs-surveys/acs/summary_file/', '2026-01-29', 15),
    'geo': ('https://www2.census.gov/geo/docs/maps-data/data/', '2020-01-01', 132),
    'scf': ('https://www.federalreserve.gov/econres/scfindex.htm', '2026-10-09', 42),
    'wid': ('https://wid.world/bulk_download/', '2026-12-18', 18),
}


def listing(url):
    return subprocess.check_output(['curl', '-fsSL', '--max-time', '60', '--retry', '3', url]).decode()


def discover(key, url, html):
    if key == 'wid':
        match = re.search(r'WID_fulldataset_WO-PPP.zip</a>.*?(\d{4}-\d\d-\d\d)', html)
        if not match or 'WID_fulldataset_WO-MER.zip' not in html:
            raise ValueError('Missing WID world release')
        return date.fromisoformat(match[1])
    pattern, accepted = {
        'acs': (r'href="(20\d\d)/"', 2024),
        'geo': (r'href="rel(20\d0)/"', 2020),
        'scf': (r'scfp(20\d\d)excel.zip', 2025),
    }[key]
    years = set(map(int, re.findall(pattern, html, re.I)))
    if accepted not in years:
        raise ValueError('Release not found in listing')
    for year in sorted(years, reverse=True):
        if year <= accepted:
            break
        if key == 'acs':
            files = listing(f'{url}{year}/table-based-SF/data/')
            if '5YRData/' not in files:
                if '1YRData/' not in files:
                    raise ValueError('Unexpected ACS release index')
                continue
        raise ValueError(f'New release {year} requires review of the pinned builder')
    return date.fromisoformat(SOURCES[key][1])


def overdue(released, today, months):
    age = (today.year - released.year) * 12 + today.month - released.month
    return age > months or (age == months and today.day >= released.day)


def difference(key, old, new):
    if key == 'scf':
        if new['families'] < old['families'] * .95:
            raise ValueError('SCF family coverage dropped')
        return f"Families {old['families']} → {new['families']}. Cutoffs and median {old['pooled']} → {new['pooled']}."
    if key == 'geo':
        raise ValueError('Review geographic changes and preserve historical place labels')
    if key == 'acs':
        old, new = old['rows'], new['rows']
    if not old.keys() <= new.keys():
        raise ValueError('Lost previously published comparison groups')
    changed = [k for k in new if new[k] != old.get(k)]
    lines = [f'{len(old)} → {len(new)} groups, {len(changed)} changed.']
    for id_ in changed[:5]:
        if key == 'wid' and id_ in old:
            for metric in ('income', 'wealth'):
                for level in ('country', 'world', 'countryMedian', 'worldMedian'):
                    a, b = [v[id_][metric].get(level) for v in (old, new)]
                    if a != b:
                        lines.append(f'{id_} {metric} {level} {a} → {b}')
        elif key == 'acs':
            lines.append(f'{id_} household and individual medians with margins {old.get(id_)} → {new[id_]}')
    return '\n\n'.join(lines)


def check(key, today):
    url, stamp, months = SOURCES[key]
    released = discover(key, url, listing(url))
    if released < date.fromisoformat(stamp) or released > today + timedelta(days=1):
        raise ValueError('Unexpected release date')
    if overdue(released, today, months):
        raise ValueError('Release overdue. Check for a changed publication schedule or location')
    path = DATA / f'{key}.json'
    old = json.loads(path.read_text())
    with TemporaryDirectory() as cache:
        args = [sys.executable, f'scripts/{key}.py']
        if key != 'scf':
            args += ['--cache', cache]
        for attempt in range(2):
            run = subprocess.run(args, timeout=900)
            if not run.returncode:
                break
        run.check_returncode()
    new = json.loads(path.read_text())
    if old != new:
        return difference(key, old, new)
    return ''


def advance(catalog, today):
    year = str(today.year)
    revision = max([int(k.split('.')[1]) for k in catalog['editions'] if k.startswith(year + '.')] or [0]) + 1
    id_ = f'{year}.{revision}'
    catalog['editions'][id_] = dict(catalog['editions'][catalog['current']],
                                    published=str(today), correctedBy=None)
    catalog['current'] = id_


def write(path, value):
    path.write_text(json.dumps(value, indent=2, ensure_ascii=False) + '\n')


def main():
    today = datetime.now(timezone.utc).date()
    status = json.loads((DATA / 'status.json').read_text())
    report = {}
    updates = []
    for key, (url, stamp, _) in SOURCES.items():
        path = DATA / f'{key}.json'
        saved = path.read_bytes()
        result = report[key] = dict(url=url, release=stamp, failure='')
        try:
            diff = check(key, today)
            if diff:
                updates.append(f'## 📊 {key.upper()}\n\n{diff}')
            else:
                path.write_bytes(saved)
            status[key] = str(today)
        except Exception as error:
            path.write_bytes(saved)
            print(key, error, flush=True)
            result['failure'] = str(error)[:350]
    write(DATA / 'status.json', status)
    if updates:
        catalog = json.loads((DATA / 'editions.json').read_text())
        advance(catalog, today)
        write(DATA / 'editions.json', catalog)
    write(Path('monitor-report.json'), dict(sources=report, changes='\n\n'.join(updates)))


if __name__ == '__main__':
    main()
