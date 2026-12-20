from datetime import date
from unittest import TestCase
from unittest.mock import patch

from monitor import advance, difference, discover, overdue


class ReleaseChecks(TestCase):
    @patch('monitor.listing', return_value='1YRData/')
    def test_one_year_does_not_trigger_upgrade(self, listing):
        index = 'href="2024/" href="2025/"'
        discover('acs', '', index)
        listing.return_value = '5YRData/'
        with self.assertRaisesRegex(ValueError, 'New release'):
            discover('acs', '', index)

    def test_bad_or_displaced_listing(self):
        for key in ['acs', 'geo', 'wid', 'scf']:
            with self.assertRaises(ValueError):
                discover(key, '', '<html>Error</html>')

    def test_stale_by_release_date(self):
        start = date(2020, 12, 20)
        self.assertFalse(overdue(start, date(2022, 3, 19), 15))
        self.assertTrue(overdue(start, date(2022, 3, 20), 15))

    def test_coverage_loss(self):
        with self.assertRaises(ValueError):
            difference('wid', {'MX': {}}, {})

    def test_preserve_edition(self):
        data = dict(current='2026.1', editions={'2026.1': dict(published='2026-05-01')})
        advance(data, date(2026, 6, 1))
        self.assertEqual(data['current'], '2026.2')
        advance(data, date(2027, 1, 1))
        self.assertEqual(data['current'], '2027.1')
        self.assertEqual(data['editions']['2026.1']['published'], '2026-05-01')
