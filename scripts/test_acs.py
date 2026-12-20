"""Offline checks for the ACS preparation code and the shipped release."""
import json
import math
import unittest

if __package__:
    from . import acs
else:
    import acs


class ACSMethods(unittest.TestCase):
    def test_exact_cut_and_inside_band(self):
        # The first band reaches 30%. At the next band's start the rank
        # is exactly 30%, but inside it the rank could reach 70%.
        self.assertEqual(acs.classify([30, 40, 30], [0] * 3, 100, 0),
                         [100, 0, 1, "ambuu", 1])
        self.assertEqual(acs.classify([30, 40, 30], [1] * 3, 100, 0)[3], "aAxBB")

    def test_proportion_and_negative_radicand(self):
        self.assertAlmostEqual(acs.proportion_margin(50, 25, 100, 6), 0.04)
        self.assertAlmostEqual(acs.proportion_margin(50, 4, 100, 6), math.sqrt(13) / 100)

    def test_noisy_bounds_cannot_reverse_the_order(self):
        # One unusually uncertain cell would push the lower bound back down.
        codes = acs.classify([40, 1, 1, 18, 40], [0, 2500, 0, 0, 0], 100, 0)[3]
        bounds = {"l": (0, 0), "a": (0, 1), "x": (0, 2),
                  "m": (1, 1), "b": (1, 2), "u": (2, 2)}
        for side in zip(*(bounds[code] for code in codes.lower())):
            self.assertEqual(list(side), sorted(side))

    def test_unusable_and_controlled_estimates(self):
        groups = [(2,), (3,)]
        self.assertIsNone(acs.distribution([0] * 4, [0] * 4, groups))
        self.assertIsNone(acs.distribution([0, 10, 4, 6], [0, -222222222, 0, 0], groups))
        self.assertEqual(acs.distribution([0, 10, 4, 6], [0, acs.CONTROLLED, 0, 0], groups),
                         [10, 0, 1, "amb", 1])
        self.assertIsNone(acs.median(250001, -333333333))
        self.assertIsNone(acs.median(-666666666, -222222222))

    def test_grouping_includes_zero_excludes_subtotals(self):
        cells = [j for group in acs.PERSON_CELLS for j in group]
        self.assertEqual(len(set(cells)), 84)
        self.assertEqual(set(acs.PERSON_CELLS[0]), {4, 6, 27, 29, 51, 53, 74, 76})
        self.assertEqual(acs.PERSON_CELLS[-1], (25, 48, 72, 95))
        self.assertTrue(set(cells).isdisjoint({1, 2, 3, 5, 26, 28, 49, 50, 52, 73, 75}))


class ACSRelease(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.rows = json.loads(acs.OUTPUT.read_text())["rows"]

    def test_geography_index_matches(self):
        index = json.loads(acs.OUTPUT.with_name("geo.json").read_text())
        self.assertSetEqual(set(self.rows), {"01000US"}.union(*index.values()))

    def test_census_benchmarks(self):
        median, household, person = self.rows["01000US"]
        self.assertEqual((median, household[0], person[0]), (80734, 129227496, 274596963))
        self.assertEqual(self.rows["16000US3921000"][0], 45247)
        self.assertEqual(self.rows["05000US39113"][0], 66139)
        self.assertEqual(self.rows["04000US39"][0], 71389)
        self.assertEqual(self.rows["86000US98103"][0], 131154)

    def test_individual_median_bins(self):
        for key, low, high in [('86000US98122', 55000, 65000), ('01000US', 30000, 35000)]:
            i = self.rows[key][2][4]
            self.assertEqual(acs.INDIVIDUAL[i:i + 2], [low, high])
        for _, household, person in self.rows.values():
            for series in (household, person):
                if series:
                    self.assertTrue(series[1] <= series[4] <= series[2])

    def test_open_top_band_and_exact_boundary(self):
        # Bellevue's ZIP area puts more than 30% of households in the open
        # top band. Distinguish its boundary from the interior.
        self.assertEqual(self.rows["86000US98004"][1][3][-2:], "mb")
        self.assertEqual(self.rows["01000US"][1][3][-2:], "uu")
        at_150k = 2 * acs.HOUSEHOLD.index(150000) - 1
        for key in ("86000US98103", "16000US5363000", "05000US53033"):
            self.assertEqual(self.rows[key][1][3][at_150k], "m")


if __name__ == "__main__":
    unittest.main()
