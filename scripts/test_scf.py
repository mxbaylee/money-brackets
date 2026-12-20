import unittest

if __package__:
    from . import scf
else:
    import scf


class FamilyWeights(unittest.TestCase):
    def test_weighting_and_order(self):
        self.assertEqual(scf.percentiles([(400, 3), (-20, 4), (60, 3)]), [-20, 60, 60])

    def test_weighted_rank_cutoffs_preserve_ties(self):
        cuts = scf.percentiles([(-100, 1), (0, 1), (150, 2)], [(i + .5) / 100 for i in range(100)])
        self.assertEqual(cuts, [-100] * 25 + [0] * 25 + [150] * 50)

    def test_reject_missing_or_nonpositive(self):
        for pairs in [[], [(10, 0)], [(float('nan'), 1)]]:
            with self.assertRaises(ValueError):
                scf.percentiles(pairs)
