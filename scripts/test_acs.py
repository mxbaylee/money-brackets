"""Offline checks for the two Census medians and their sampling margins."""
import json
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

if __package__:
    from . import acs
else:
    import acs


class ACSMethods(unittest.TestCase):
    def test_sentinels_and_unsafe_denominators(self):
        for value, margin in [(250001, -333333333), (-666666666, -222222222),
                              (0, 1), (-2, 0), (10, 10), (10, 11)]:
            self.assertIsNone(acs.median(value, margin))
        self.assertEqual(acs.median(100, 0), [100, 0])

    def test_read_estimate_and_margin(self):
        with TemporaryDirectory() as cache:
            path = Path(cache) / 'input.dat'
            path.write_text('header\n860Z200US00001|25000|321|22000|700\n')
            self.assertEqual(list(acs.observations(path)),
                             [('86000US00001', [0, 25000, 22000], [0, 321, 700])])

    def test_checksum_rejects_changed_table(self):
        with TemporaryDirectory() as cache:
            path = Path(cache) / 'acsdt5y2024-b19326.dat'
            path.write_text('changed')
            with self.assertRaisesRegex(ValueError, 'checksum'):
                acs.download(Path(cache), 'B19326')

    def test_duplicate_geography(self):
        row = ('01000US', [0, 60000], [0, 100])
        with TemporaryDirectory() as cache, patch.object(acs, 'download'), \
                patch.object(acs, 'observations', return_value=[row, row]):
            with self.assertRaisesRegex(ValueError, 'Unexpected geography'):
                acs.build(Path(cache))


class ACSRelease(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.rows = json.loads(acs.OUTPUT.read_text())["rows"]

    def test_geography_index_matches(self):
        index = json.loads(acs.OUTPUT.with_name("geo.json").read_text())
        self.assertSetEqual(set(self.rows), {"01000US"}.union(*index.values()))

    def test_census_benchmarks(self):
        self.assertEqual(self.rows["01000US"], [[80734, 166], [41221, 97]])
        self.assertEqual(self.rows["86000US98122"], [[106886, 9522], [67079, 3052]])
        self.assertEqual(self.rows["16000US3921000"][0][0], 45247)
        self.assertEqual(self.rows["16000US5363000"][1][0], 71400)

    def test_coverage(self):
        for i, expected in enumerate([61928, 64760]):
            valid = [pair[i] for pair in self.rows.values() if pair[i]]
            self.assertEqual(len(valid), expected)
            self.assertTrue(all(amount > margin >= 0 for amount, margin in valid))


if __name__ == "__main__":
    unittest.main()
