import math
import statistics
import unittest

from scripts.ndvi import values


def scene(red_dn=2_000, nir_dn=6_000, scl_value=4):
    return [red_dn] * 10_000, [nir_dn] * 10_000, [scl_value] * 2_500


class NdviTests(unittest.TestCase):
    def test_true_calibration_includes_scale_and_offset(self):
        red, nir, scl = scene()
        result = values(red, nir, scl, 0.0001, 0.02)
        expected = (0.62 - 0.22) / (0.62 + 0.22)
        self.assertAlmostEqual(result[0], expected)
        self.assertAlmostEqual(result[0], 0.4 / 0.84)

    def test_mask_and_zero_dn(self):
        red, nir, scl = scene()
        scl[0] = 3  # masks the top-left 2×2 reflectance pixels
        red[2] = 0
        result = values(red, nir, scl, 0.0001, 0.0)
        self.assertEqual(result[:2], [None, None])
        self.assertIsNone(result[100])
        self.assertIsNone(result[2])
        self.assertIsNotNone(result[102])

    def test_invalid_reflectance_and_nonpositive_sum(self):
        red, nir, scl = scene(red_dn=1, nir_dn=2, scl_value=5)
        red[0], nir[0] = 10_001, 6_000
        red[1], nir[1] = 100, 200
        result = values(red, nir, scl, 0.0001, 0.0)
        self.assertIsNone(result[0])  # red reflectance above one
        self.assertAlmostEqual(result[1], 1 / 3)
        result = values([1] * 10_000, [2] * 10_000, scl, 0.0001, -0.0002)
        self.assertIsNone(result[0])  # both calibrated reflectances are non-positive

    def test_common_valid_delta_and_median(self):
        red_a, nir_a, scl_a = scene(red_dn=2_000, nir_dn=6_000)
        red_b, nir_b, scl_b = scene(red_dn=3_000, nir_dn=7_000, scl_value=5)
        # A masked SCL cell and a zero DN are excluded from both-side comparison.
        scl_b[1] = 8
        nir_b[2] = 0
        a = values(red_a, nir_a, scl_a, 0.0001, 0.0)
        b = values(red_b, nir_b, scl_b, 0.0001, 0.0)
        deltas = [y - x for x, y in zip(a, b) if x is not None and y is not None]
        self.assertEqual(len(deltas), 9_996)
        expected = (0.7 - 0.3) / (0.7 + 0.3) - (0.6 - 0.2) / (0.6 + 0.2)
        self.assertAlmostEqual(statistics.median(deltas), expected)

    def test_dimensions_and_calibration_validation(self):
        red, nir, scl = scene()
        with self.assertRaises(ValueError):
            values(red[:-1], nir, scl, 0.0001, 0.0)
        with self.assertRaises(ValueError):
            values(red, nir, scl, math.nan, 0.0)


if __name__ == "__main__":
    unittest.main()
