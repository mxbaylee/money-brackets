"""Offline checks for Census coverage and the browser's geography choices."""
import json
import tempfile
import unittest
from pathlib import Path

if __package__:
    from . import geo
else:
    import geo


class Geography(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.index = json.loads(geo.OUTPUT.read_text(encoding="utf-8"))
        cls.zips = cls.index["zctas"]

    def test_release_coverage(self):
        self.assertEqual({k: len(v) for k, v in self.index.items()},
                         dict(states=52, counties=3222, places=32330, zctas=33772))
        self.assertEqual(self.index["states"]["04000US72"], ["Puerto Rico", "PR"])
        self.assertEqual(self.zips["86000US00601"][2], ["04000US72"])
        self.assertEqual(self.zips["86000US20001"],
                         [["05000US11001"], ["16000US1150000"], ["04000US11"], True])
        self.assertEqual(self.zips["86000US98103"],
                         [["05000US53033"], ["16000US5363000"], ["04000US53"], True])

    def test_index_matches_acs_release(self):
        rows = json.loads(geo.OUTPUT.with_name("acs.json").read_text(encoding="utf-8"))["rows"]
        expected = {"01000US"}
        for areas in self.index.values():
            expected.update(areas)
        self.assertEqual(set(rows), expected)

    def test_ambiguous_and_unincorporated_areas(self):
        self.assertEqual(self.index["places"]["16000US3921000"],
                         ["Dayton city", ["05000US39057", "05000US39113"]])
        self.assertEqual(self.zips["86000US42223"][2], ["04000US21", "04000US47"])
        self.assertEqual(self.zips["86000US01012"][1], [])
        self.assertNotIn("86000US00000", self.zips)

    def test_connecticut_planning_regions(self):
        self.assertEqual(self.zips["86000US06103"][0], ["05000US09110"])
        self.assertEqual(self.index["counties"]["05000US09110"], "Capitol Planning Region")
        self.assertNotIn("05000US09003", self.index["counties"])

    def test_every_link_resolves(self):
        counties, places = self.index["counties"], self.index["places"]
        for key, (name, linked) in places.items():
            self.assertTrue(name and linked)
            for county in linked:
                self.assertIn(county, counties)
                self.assertEqual(county[7:9], key[7:9])
        for key, (linked, options, states, *contained) in self.zips.items():
            if contained:
                self.assertEqual(contained, [True])
                self.assertEqual(len(options), 1)
            self.assertRegex(key, r"^86000US[0-9]{5}$")
            self.assertTrue(linked and set(linked) <= counties.keys())
            self.assertEqual(states, sorted({"04000US" + c[7:9] for c in linked}))
            self.assertTrue(set(states) <= self.index["states"].keys())
            for place in options:
                self.assertTrue(set(places[place][1]).intersection(linked), (key, place))

    def test_water_only_and_incomplete_records(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "sample.txt"
            path.write_text("GEOID_ZCTA5_20|GEOID_PLACE_20|NAMELSAD_PLACE_20|AREALAND_PART|AREALAND_ZCTA5_20\n"
                            "01001|2500001|Example|0\n01001|||27\n|2500001|Example|22\n"
                            "01001|2500002|Sample|1|28\n01002|2500003|Whole|12|12\n", encoding="utf-8")
            self.assertEqual(list(geo.overlaps(path, "place")),
                             [("86000US01001", "2500002", "Sample", False), ("86000US01002", "2500003", "Whole", True)])


if __name__ == "__main__":
    unittest.main()
