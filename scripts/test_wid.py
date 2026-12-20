"""Offline checks against WID.world's December 18, 2026 bulk release."""
import io
import json
import math
import unittest

if __package__:
    from . import wid
else:
    import wid


class WIDMethods(unittest.TestCase):
    def test_missing_invalid_and_duplicate_observations(self):
        header = wid.HEADER + b'\n'
        row = b'US;tptinc992j;p30p100;2024;100;992;j;4\n'
        for payload, reason in [(row, 'schema'), (header + row, 'missing'),
                                (header + row * 2, 'duplicate'),
                                (header + row.replace(b';992;', b';999;'), 'invalid'),
                                (header + row.replace(b';100;', b';nan;'), 'invalid')]:
            with self.assertRaisesRegex(ValueError, reason):
                wid.parse(io.BytesIO(payload), 'US')

    def test_reject_unreliable_conversions(self):
        for observation in [(0, 5), (2, 1), (float('inf'), 4)]:
            with self.assertRaises(ValueError):
                wid.factor({(wid.PPP, 'p0p100', 2025): observation}, wid.PPP, 2025, national=True)

    def test_price_year_and_ppp_cross_check(self):
        # Invented base-year dollars, local units and annual conversion factors.
        data = {(var, 'p0p100', year): (value, 5)
                for var, pair in ((wid.PRICE, [0.8, 1]),
                                  (wid.PPP, [4, 5]), (wid.MARKET, [7, 8]))
                for year, value in zip((2024, 2025), pair)}
        for var, year in ((wid.INCOME, 2024), (wid.WEALTH, 2025)):
            for p, amount in zip(wid.PERCENTILES, (10, 20, 30)):
                data[var, p, year] = amount, 4
        world = {k: (1, 0) if k[1] == 'p0p100' else v for k, v in data.items()}
        row = wid.country('CA', 'Canada', data, world, world)
        self.assertEqual(row['income']['country'], [8, 24])
        self.assertEqual(row['income']['world'], [40, 120])
        self.assertEqual(row['wealth']['country'], [10, 30])
        self.assertEqual(row['wealth']['world'], [80, 240])
        for var, year, reason in [(wid.PPP, 2024, 'inconsistent'), (wid.PRICE, 2025, 'base year')]:
            broken = {**data, (var, 'p0p100', year): (99, 5)}
            with self.assertRaisesRegex(ValueError, reason):
                wid.country('CA', 'Canada', broken, world, world)

    def test_thresholds_preserve_negative_wealth_and_check_grades(self):
        def sample(var, values):
            return {(var, p, 2025): (v, 0) for p, v in zip(wid.PERCENTILES, values)}

        wealth = sample(wid.WEALTH, [-1, 2, 3])
        self.assertEqual(wid.thresholds(wealth, wid.WEALTH, 2025, 4), ([-4, 12], 8, 0))
        with self.assertRaisesRegex(ValueError, 'regional average'):
            wid.thresholds(sample(wid.INCOME, [1, 2, 3]), wid.INCOME, 2025, 1)
        with self.assertRaisesRegex(ValueError, 'distribution'):
            wid.thresholds(sample(wid.WEALTH, [1, 2, 2]), wid.WEALTH, 2025, 1)


class WIDRelease(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.table = json.loads(wid.OUTPUT.read_text(encoding='utf-8'))

    def test_all_residences_and_currencies(self):
        self.assertEqual({k: row['currency'] for k, row in self.table.items()}, wid.COUNTRIES)
        for row in self.table.values():
            self.assertTrue(row['name'])
            for metric in ('income', 'wealth'):
                data = row[metric]
                self.assertTrue(math.isfinite(data['fx']) and data['fx'] > 0)
                for region in ('country', 'world'):
                    low, high = data[region]
                    self.assertTrue(low < data[region + 'Median'] < high)
                    self.assertIn(data[region + 'Quality'], range(1 if metric == 'income' else 0, 6))
            for value, usd in zip(row['wealth']['world'], [3608.5, 30522.2]):
                self.assertAlmostEqual(value / row['wealth']['fx'], usd)
            self.assertEqual(row['wealth']['worldQuality'], 0)
            self.assertEqual(row['income']['worldQuality'], 1)

    def test_canada_uses_ppp_for_world_income_only(self):
        ca = self.table['CA']
        self.assertAlmostEqual(ca['income']['country'][0], 37526.3 * 0.9751049876213074)
        self.assertAlmostEqual(ca['income']['worldMedian'],
                               11982.9 * 1.147119164466858 * 0.9751049876213074)
        self.assertAlmostEqual(ca['income']['fx'], 1.369359731674194)
        self.assertEqual(ca['wealth']['country'], [29788.7, 448588.7])
        self.assertAlmostEqual(ca['wealth']['worldMedian'], 11166.5 * 1.360676050186157)
