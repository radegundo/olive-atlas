"""Calculate NDVI values from paired Sentinel-2 crop samples."""

from math import isfinite


def values(red, nir, scl, scale, offset):
    """Return 10,000 row-major NDVI floats, using ``None`` for invalid pixels.

    ``red`` and ``nir`` are 100×100 flat DN arrays. ``scl`` is the aligned
    50×50 Scene Classification Layer array; each SCL sample covers a 2×2
    block of reflectance pixels. Only SCL classes 4 and 5 are retained.
    Reflectance is calculated as ``DN * scale + offset``. Zero DN, non-finite
    values, reflectance outside [0, 1], and a non-positive band sum are invalid.
    Arrays are read in row-major order.
    """
    if len(red) != 10_000 or len(nir) != 10_000 or len(scl) != 2_500:
        raise ValueError("expected 10,000 red and NIR samples and 2,500 SCL samples")
    if not isfinite(scale) or scale <= 0 or not isfinite(offset):
        raise ValueError("scale must be finite and positive; offset must be finite")

    result = [None] * 10_000
    for row in range(100):
        scl_row = (row // 2) * 50
        row_start = row * 100
        for col in range(100):
            pos = row_start + col
            scl_value = scl[scl_row + col // 2]
            red_dn = red[pos]
            nir_dn = nir[pos]
            if scl_value not in (4, 5) or red_dn == 0 or nir_dn == 0:
                continue
            if not all(isfinite(x) for x in (red_dn, nir_dn)):
                continue
            red_reflectance = red_dn * scale + offset
            nir_reflectance = nir_dn * scale + offset
            total = red_reflectance + nir_reflectance
            if (not isfinite(red_reflectance) or not isfinite(nir_reflectance)
                    or red_reflectance < 0 or red_reflectance > 1
                    or nir_reflectance < 0 or nir_reflectance > 1
                    or total <= 0):
                continue
            result[pos] = (nir_reflectance - red_reflectance) / total
    return result
