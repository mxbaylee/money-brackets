"""Check the immutable edition tags present in a full GitHub Actions checkout."""
import json
import re
import subprocess
from pathlib import Path


def git(*args):
    return subprocess.check_output(['git', *args], text=True).strip()


def validate():
    path = 'public/data/editions.json'
    catalog = json.loads(Path(path).read_text())
    current = catalog['current']
    if not re.fullmatch(r'[0-9]{4}\.[1-9][0-9]{0,2}', current):
        raise ValueError('Invalid edition identifier')
    tags = git('tag', '--list', 'data-*').splitlines()
    for tag in tags:
        key = tag.removeprefix('data-')
        archived = json.loads(git('show', tag + ':' + path))
        if archived['current'] != key:
            raise ValueError(f'{tag} points to a different edition')
        for field in ('income', 'wealth', 'published', 'acs', 'method'):
            if archived['editions'][key][field] != catalog['editions'][key][field]:
                raise ValueError(f'{tag} changed {field}')
        if key == current:
            changes = git('diff', '--name-only', tag, 'HEAD', '--',
                          *[f'public/data/{key}.json' for key in ('acs', 'geo', 'scf', 'wid')])
            if changes:
                raise ValueError('Publish changed tables in a new edition: ' + changes)
    if any('data-' + key not in tags for key in catalog['editions'] if key != current):
        raise ValueError('An archived edition has no permanent tag')
    print(current)


if __name__ == '__main__':
    validate()
