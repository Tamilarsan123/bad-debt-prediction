"""Run python test_demo.py from the project root after installing requirements."""
import unittest
from fastapi import HTTPException
import app


@unittest.skipUnless(app.demo, "Demo records only")
class TestDemo(unittest.TestCase):
    def test_score(self):
        for key, p in [("10482", .89036776), ("10895", .19387191)]:
            result = app.lookup({"id": key})
            expected = p if app.bad else 1-p
            self.assertAlmostEqual(result["score"], expected, places=6)
            self.assertEqual(result["verdict"], "Bad debt" if expected > .5 else "Good debt")
            self.assertIsNone(result["interval"])
            self.assertEqual(len(result["details"]), 177)

    def test_unknown(self):
        with self.assertRaises(HTTPException) as caught:
            app.lookup({"id": "99"})
        self.assertEqual(caught.exception.status_code, 404)


if __name__ == "__main__":
    unittest.main()
