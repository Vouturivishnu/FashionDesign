"""Launcher for the FASHN VTON v1.5 Try-On inference backend (Web + Android compatible)."""
import functools
import mimetypes
import os
import sys
import threading
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

from vton_warper import (
    apply_studio_relight_and_clarity,
    extract_flatlay_mask,
    warp_flatlay_bottom,
    warp_flatlay_dress,
    warp_flatlay_top,
)

FASHN_REPO = Path(
    os.environ.get(
        "FASHN_VTON_DIR",
        r"C:\Users\vishn\Downloads\fashn-vton-1.5-main\fashn-vton-1.5-main",
    )
)
WEB_DIR = FASHN_REPO / "web"

if not (WEB_DIR / "server.py").is_file():
    raise FileNotFoundError(f"Cannot locate FASHN VTON server.py under {WEB_DIR}")

sys.path.insert(0, str(WEB_DIR))
import server  # noqa: E402


def _clean_model_garment_mask(g_np: np.ndarray, g_seg: np.ndarray, g_mask: np.ndarray) -> np.ndarray:
    """Peel stray studio-background fringe & trapped wall gaps from a model-worn garment mask."""
    from fashn_vton.preprocessing import FASHN_LABELS_TO_IDS

    bg_mask = g_seg == FASHN_LABELS_TO_IDS["background"]
    if int(bg_mask.sum()) < 200 or int(g_mask.sum()) < 200:
        return g_mask

    g_lab = cv2.cvtColor(g_np, cv2.COLOR_RGB2LAB).astype(np.float32)
    bg_med = np.median(g_lab[bg_mask], axis=0)
    bg_a, bg_b = float(bg_med[1] - 128.0), float(bg_med[2] - 128.0)
    bg_chroma = float(np.hypot(bg_a, bg_b))

    pix_a = g_lab[..., 1] - 128.0
    pix_b = g_lab[..., 2] - 128.0
    pix_chroma = np.hypot(pix_a, pix_b)
    chroma_dist = np.linalg.norm(g_lab[..., 1:] - bg_med[1:], axis=-1)
    full_dist = np.linalg.norm(g_lab - bg_med, axis=-1)

    if bg_chroma > 10.0:
        # Match both similar chroma distance AND same studio hue direction (e.g. deeper/shadowed wall in arm gaps)
        hue_cos = (pix_a * bg_a + pix_b * bg_b) / (pix_chroma * bg_chroma + 1e-6)
        same_hue = (hue_cos > 0.88) & (pix_chroma > max(12.0, bg_chroma * 0.55)) & (g_lab[..., 0] > 55.0)
        wall_like = (
            ((chroma_dist < 20.0) & (np.abs(g_lab[..., 0] - bg_med[0]) < 85.0))
            | (full_dist < 24.0)
            | (same_hue & (g_lab[..., 0] < bg_med[0] + 40.0))
        )
        strict_wall = ((hue_cos > 0.92) & (pix_chroma > max(14.0, bg_chroma * 0.65)) & (g_lab[..., 0] > 65.0) & (g_lab[..., 0] < 235.0)) | (
            (chroma_dist < 15.0) & (g_lab[..., 0] > 75.0) & (g_lab[..., 0] < 235.0)
        )
    else:
        # Neutral studio backdrop (gray/white): keep full_dist tight so cream/oatmeal/light-blue fabrics are NEVER nibbled!
        wall_like = full_dist < 8.0
        strict_wall = full_dist < 6.0

    # 1) Peel only pixels directly connected to background (3x3 seed for neutral backdrop, 11x11 for colored walls)
    seed_k = 11 if bg_chroma > 10.0 else 3
    bg_seed = cv2.dilate(bg_mask.astype(np.uint8), np.ones((seed_k, seed_k), np.uint8), iterations=1) > 0
    candidate_bg = bg_mask | (g_mask & wall_like)
    _, labels = cv2.connectedComponents(candidate_bg.astype(np.uint8), connectivity=8)
    seed_labels = set(np.unique(labels[bg_seed])) - {0}
    peeled_bg = np.isin(labels, list(seed_labels))

    # 2) Peel enclosed trapped wall gaps (e.g. armpit/waist arm gaps) while protecting center-chest logos/collars
    from scipy.ndimage import binary_fill_holes
    if bg_chroma > 10.0:
        enclosed_cand = g_mask & strict_wall & ~peeled_bg
        n_enc, enc_labels, enc_stats, _ = cv2.connectedComponentsWithStats(enclosed_cand.astype(np.uint8), connectivity=8)
        for i in range(1, n_enc):
            if int(enc_stats[i, cv2.CC_STAT_AREA]) < 80:
                continue
            comp = enc_labels == i
            ring = (cv2.dilate(comp.astype(np.uint8), np.ones((5, 5), np.uint8), iterations=1) > 0) & ~comp
            if np.any(ring) and float(np.percentile(g_lab[..., 0][ring], 85)) > 105.0:
                peeled_bg |= comp
    else:
        # On neutral studio backdrops, peel enclosed bright pure-wall triangles in arm-to-waist gaps ONLY
        # Keep l_ch > 234 & chroma < 3.5 so warm cream/ivory varsity sleeves and white collars are NEVER touched!
        gh, gw = g_mask.shape
        enclosed_neut = g_mask & (full_dist < 14.0) & (g_lab[..., 0] > 222.0) & (pix_chroma < 4.5) & ~peeled_bg
        n_enc, enc_labels, enc_stats, centroids = cv2.connectedComponentsWithStats(enclosed_neut.astype(np.uint8), connectivity=8)
        for i in range(1, n_enc):
            area = int(enc_stats[i, cv2.CC_STAT_AREA])
            cx_i, cy_i = float(centroids[i][0]), float(centroids[i][1])
            if area >= 160 and cy_i > 0.34 * gh and abs(cx_i - gw * 0.5) > 0.16 * gw:
                peeled_bg |= (enc_labels == i)

    cleaned = g_mask & ~peeled_bg
    if bg_chroma <= 10.0:
        # Only fill tiny internal button/stitch pinholes (<= 150px), keep outer arm-waist gaps peeled!
        holes = binary_fill_holes(cleaned) & ~cleaned
        n_h, h_lbl, h_st, _ = cv2.connectedComponentsWithStats(holes.astype(np.uint8), connectivity=8)
        for i in range(1, n_h):
            if int(h_st[i, cv2.CC_STAT_AREA]) <= 150:
                cleaned |= (h_lbl == i)
    n_fg, fg_labels, stats, _ = cv2.connectedComponentsWithStats(cleaned.astype(np.uint8), connectivity=8)
    if n_fg > 1:
        total = max(1, int(cleaned.sum()))
        keep = [i for i in range(1, n_fg) if stats[i, cv2.CC_STAT_AREA] >= max(64, int(total * 0.01))]
        if keep:
            cleaned = np.isin(fg_labels, keep)
    return cleaned


def _extract_flatlay_mask(g_np: np.ndarray) -> np.ndarray:
    """Extract garment foreground mask for flat-lay or 3D-captured garments by border flood-fill."""
    h, w = g_np.shape[:2]
    border = np.concatenate([g_np[0, :], g_np[-1, :], g_np[:, 0], g_np[:, -1]], axis=0)
    g_lab = cv2.cvtColor(g_np, cv2.COLOR_RGB2LAB).astype(np.float32)
    b_lab = cv2.cvtColor(border[None, :, :], cv2.COLOR_RGB2LAB).astype(np.float32)[0]
    b_med = np.median(b_lab, axis=0)
    bg_cand = np.linalg.norm(g_lab - b_med, axis=-1) < 16.0

    edge_seed = np.zeros((h, w), dtype=bool)
    edge_seed[0, :] = True
    edge_seed[-1, :] = True
    edge_seed[:, 0] = True
    edge_seed[:, -1] = True

    _, labels = cv2.connectedComponents(bg_cand.astype(np.uint8), connectivity=8)
    seed_labels = set(np.unique(labels[edge_seed & bg_cand])) - {0}
    fg = ~np.isin(labels, list(seed_labels))
    if int(fg.sum()) < 100:
        fg = np.any(g_np < 245, axis=-1)
    fg = cv2.erode(fg.astype(np.uint8), np.ones((3, 3), np.uint8), iterations=1) > 0
    return fg


def _nearest_fill(img_np: np.ndarray, source_mask: np.ndarray, target_mask: np.ndarray) -> np.ndarray:
    """Fill target_mask pixels in img_np with the nearest valid pixel from source_mask."""
    if not np.any(target_mask) or not np.any(source_mask):
        return np.zeros_like(img_np)
    inv = (~source_mask).astype(np.uint8)
    _, labels = cv2.distanceTransformWithLabels(inv, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    ys, xs = np.where(source_mask)
    src_y = ys[labels - 1]
    src_x = xs[labels - 1]
    out = np.zeros_like(img_np)
    out[target_mask] = img_np[src_y[target_mask], src_x[target_mask]]
    return out


def _dist_point_to_seg(px: np.ndarray, py: np.ndarray, a: np.ndarray, b: np.ndarray) -> np.ndarray:
    """Vectorized Euclidean distance from pixel grid (px, py) to segment a->b."""
    ab = b - a
    denom = float(ab[0] * ab[0] + ab[1] * ab[1])
    if denom < 1e-5:
        return np.hypot(px - a[0], py - a[1])
    t = np.clip(((px - a[0]) * ab[0] + (py - a[1]) * ab[1]) / denom, 0.0, 1.0)
    proj_x = a[0] + t * ab[0]
    proj_y = a[1] + t * ab[1]
    return np.hypot(px - proj_x, py - proj_y)


def _split_model_top_parts(
    g_mask: np.ndarray,
    g_pts: dict[int, np.ndarray],
) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Split a model-worn top cleanly into torso, right sleeve (2->3->4), and left sleeve (5->6->7) using DWPose."""
    if 2 not in g_pts or 5 not in g_pts:
        return g_mask, np.zeros_like(g_mask), np.zeros_like(g_mask)

    h, w = g_mask.shape
    sh_r, sh_l = g_pts[2], g_pts[5]
    sh_vec = sh_l - sh_r
    sh_w = max(float(np.linalg.norm(sh_vec)), 20.0)
    sh_dir = sh_vec / sh_w
    down = np.array([-sh_dir[1], sh_dir[0]], dtype=np.float32)
    if down[1] < 0:
        down = -down

    hip_r = g_pts.get(8, sh_r + down * (1.45 * sh_w) + sh_dir * (0.08 * sh_w))
    hip_l = g_pts.get(11, sh_l + down * (1.45 * sh_w) - sh_dir * (0.08 * sh_w))

    yy, xx = np.ogrid[:h, :w]
    px = xx.astype(np.float32)
    py = yy.astype(np.float32)

    # Signed torso lateral coordinate: armhole cut runs cleanly from armpit toward hip
    armp_r = sh_r + down * (0.34 * sh_w) + sh_dir * (0.06 * sh_w)
    armp_l = sh_l + down * (0.34 * sh_w) - sh_dir * (0.06 * sh_w)

    d_torso_r = _dist_point_to_seg(px, py, armp_r, hip_r)
    d_torso_l = _dist_point_to_seg(px, py, armp_l, hip_l)

    mid_sh = 0.5 * (sh_r + sh_l)
    lat = (px - mid_sh[0]) * sh_dir[0] + (py - mid_sh[1]) * sh_dir[1]
    vert = (px - mid_sh[0]) * down[0] + (py - mid_sh[1]) * down[1]
    t_arm = np.clip(vert / max(0.38 * sh_w, 1.0), 0.0, 1.0)
    half_bound = (0.54 - 0.06 * t_arm) * sh_w
    in_torso_band = np.abs(lat) <= half_bound

    d_arm_r = np.full((h, w), 1e6, dtype=np.float32)
    if 3 in g_pts:
        d_arm_r = np.minimum(d_arm_r, _dist_point_to_seg(px, py, sh_r, g_pts[3]))
    if 3 in g_pts and 4 in g_pts:
        d_arm_r = np.minimum(d_arm_r, _dist_point_to_seg(px, py, g_pts[3], g_pts[4]))

    d_arm_l = np.full((h, w), 1e6, dtype=np.float32)
    if 6 in g_pts:
        d_arm_l = np.minimum(d_arm_l, _dist_point_to_seg(px, py, sh_l, g_pts[6]))
    if 6 in g_pts and 7 in g_pts:
        d_arm_l = np.minimum(d_arm_l, _dist_point_to_seg(px, py, g_pts[6], g_pts[7]))

    sleeve_r = g_mask & (lat < -0.32 * sh_w) & (d_arm_r <= d_torso_r + 20.0) & (vert > -0.32 * sh_w)
    sleeve_l = g_mask & (lat > +0.32 * sh_w) & (d_arm_l <= d_torso_l + 20.0) & (vert > -0.32 * sh_w)
    torso_raw = g_mask & (in_torso_band | (~sleeve_r & ~sleeve_l))

    # Strip hanging-sleeve fragments separated from spine by studio air slits below the armpit
    below_arm = torso_raw & (vert > 0.30 * sh_w)
    if np.any(below_arm):
        n_b, b_lbl = cv2.connectedComponents(below_arm.astype(np.uint8), connectivity=8)
        spine_ids = np.unique(b_lbl[below_arm & (np.abs(lat) <= 0.36 * sh_w)])
        spine_ids = spine_ids[spine_ids > 0]
        if len(spine_ids) > 0:
            torso_raw = (torso_raw & ~(vert > 0.30 * sh_w)) | np.isin(b_lbl, spine_ids)

    torso = torso_raw
    n_t, t_lbl, t_st, _ = cv2.connectedComponentsWithStats(torso.astype(np.uint8), connectivity=8)
    if n_t > 1:
        torso = t_lbl == (1 + int(np.argmax(t_st[1:, cv2.CC_STAT_AREA])))
    return torso, sleeve_r, sleeve_l


def _warp_model_sleeve(
    garment_hi: np.ndarray,
    sleeve_mask: np.ndarray,
    p_pts: dict[int, np.ndarray],
    g_pts_hi: dict[int, np.ndarray],
    sh_k: int,
    el_k: int,
    wr_k: int,
    side: float,
    is_long_sleeve: bool,
    out_hw: tuple[int, int],
) -> tuple[np.ndarray, np.ndarray]:
    """Warp one model-worn sleeve via smooth bone-arc parameterization (zero elbow swirls or shoulder horns)."""
    ph, pw = out_hw
    if int(sleeve_mask.sum()) < 80 or not all(k in p_pts and k in g_pts_hi for k in (2, 5, sh_k, el_k)):
        return np.zeros((ph, pw, 3), dtype=np.uint8), np.zeros((ph, pw), dtype=bool)

    p_sh_w = max(float(np.linalg.norm(p_pts[5] - p_pts[2])), 20.0)
    g_sh_w = max(float(np.linalg.norm(g_pts_hi[5] - g_pts_hi[2])), 20.0)
    p_sh_dir = (p_pts[5] - p_pts[2]) / p_sh_w
    g_sh_dir = (g_pts_hi[5] - g_pts_hi[2]) / g_sh_w
    p_down = np.array([-p_sh_dir[1], p_sh_dir[0]], dtype=np.float32)
    if p_down[1] < 0:
        p_down = -p_down
    g_down = np.array([-g_sh_dir[1], g_sh_dir[0]], dtype=np.float32)
    if g_down[1] < 0:
        g_down = -g_down

    def _unit(v: np.ndarray) -> np.ndarray:
        n = float(np.linalg.norm(v))
        return (v / n).astype(np.float32) if n > 1e-4 else np.array([0.0, 1.0], dtype=np.float32)

    def _u_perp(v: np.ndarray, ref: np.ndarray) -> np.ndarray:
        u = _unit(v)
        p = np.array([-u[1], u[0]], dtype=np.float32)
        return -p if float(np.dot(p, ref)) < 0 else p

    core = cv2.erode(sleeve_mask.astype(np.uint8), np.ones((3, 3), np.uint8), iterations=1) > 0
    if int(core.sum()) < 40:
        core = sleeve_mask

    g_src = garment_hi.copy()
    s_clean = core
    s_shadow = np.zeros_like(core)
    if int(core.sum()) >= 80:
        s_lum = (
            0.299 * garment_hi[..., 0].astype(np.float32)
            + 0.587 * garment_hi[..., 1].astype(np.float32)
            + 0.114 * garment_hi[..., 2].astype(np.float32)
        )
        s_p15 = float(np.percentile(s_lum[core], 15))
        if s_p15 > 18.0:
            s_dark = core & (s_lum < 0.58 * s_p15)
            if np.any(s_dark) and int(s_dark.sum()) <= int(0.18 * core.sum()):
                s_shadow = (cv2.dilate(s_dark.astype(np.uint8), np.ones((9, 9), np.uint8), iterations=1) > 0) & core
                if int((core & ~s_shadow).sum()) >= int(0.65 * core.sum()):
                    s_clean = core & ~s_shadow
    dil = cv2.dilate(core.astype(np.uint8), np.ones((25, 25), np.uint8), iterations=1) > 0
    ring = dil & ~core
    if np.any(ring):
        g_src[ring] = _nearest_fill(garment_hi, s_clean, ring)[ring]
    if np.any(s_shadow):
        sh_i, sw_i = g_src.shape[:2]
        dw, dh = max(64, sw_i // 2), max(64, sh_i // 2)
        g_sm = cv2.resize(g_src, (dw, dh), interpolation=cv2.INTER_AREA)
        m_sm = cv2.resize(s_shadow.astype(np.uint8) * 255, (dw, dh), interpolation=cv2.INTER_NEAREST)
        inp_sm = cv2.inpaint(g_sm, m_sm, 5, cv2.INPAINT_TELEA)
        g_inp = cv2.resize(inp_sm, (sw_i, sh_i), interpolation=cv2.INTER_CUBIC)
        g_src[s_shadow] = g_inp[s_shadow]

    # Define upper & forearm bone chains on person & garment
    p_sh, p_el = p_pts[sh_k].astype(np.float32), p_pts[el_k].astype(np.float32)
    g_sh, g_el = g_pts_hi[sh_k].astype(np.float32), g_pts_hi[el_k].astype(np.float32)
    has_wr = is_long_sleeve and (wr_k in p_pts) and (wr_k in g_pts_hi)
    p_wr = p_pts[wr_k].astype(np.float32) if has_wr else p_el
    g_wr = g_pts_hi[wr_k].astype(np.float32) if has_wr else g_el

    p_u1 = _unit(p_el - p_sh)
    g_u1 = _unit(g_el - g_sh)
    p_n1 = _u_perp(p_el - p_sh, side * p_sh_dir)  # outward (+side) perpendicular
    g_n1 = _u_perp(g_el - g_sh, side * g_sh_dir)
    p_L1 = max(float(np.linalg.norm(p_el - p_sh)), 20.0)
    g_L1 = max(float(np.linalg.norm(g_el - g_sh)), 20.0)

    p_armp = p_sh + p_down * (0.36 * p_sh_w) - side * p_sh_dir * (0.16 * p_sh_w)
    r_p_sh_out = (0.29 if is_long_sleeve else 0.26) * p_sh_w
    r_p_el_out = (0.25 if is_long_sleeve else 0.23) * p_sh_w
    r_p_in = 0.30 * p_sh_w

    # Measure actual garment sleeve outer/inner half-widths tightly (with 5px safety inset so jagged edges never bleed)
    ys_c, xs_c = np.where(core)
    c_xy = np.stack([xs_c.astype(np.float32), ys_c.astype(np.float32)], axis=1)

    def _measure_g_profile(u_vals: np.ndarray, origin: np.ndarray, ax: np.ndarray, nm: np.ndarray, L_seg: float) -> tuple[np.ndarray, np.ndarray]:
        proj_s = (c_xy[:, 0] - origin[0]) * ax[0] + (c_xy[:, 1] - origin[1]) * ax[1]
        proj_d = (c_xy[:, 0] - origin[0]) * nm[0] + (c_xy[:, 1] - origin[1]) * nm[1]
        ro = np.full_like(u_vals, 0.16 * g_sh_w)
        ri = np.full_like(u_vals, 0.15 * g_sh_w)
        for idx_u, uv in enumerate(u_vals):
            sel = np.abs(proj_s - uv * L_seg) <= 7.0
            if np.sum(sel) >= 4:
                ro[idx_u] = max(0.06 * g_sh_w, float(np.percentile(proj_d[sel], 92)) - 4.0)
                ri[idx_u] = max(0.09 * g_sh_w, -float(np.percentile(proj_d[sel], 4)))
        return ro, ri

    u_tab1 = np.linspace(-0.20, 1.05, 27, dtype=np.float32)
    ro_1, ri_1 = _measure_g_profile(u_tab1, g_sh, g_u1, g_n1, g_L1)

    yy, xx = np.meshgrid(np.arange(ph, dtype=np.float32), np.arange(pw, dtype=np.float32), indexing="ij")
    px1 = (xx - p_sh[0]) * p_u1[0] + (yy - p_sh[1]) * p_u1[1]
    pd1 = (xx - p_sh[0]) * p_n1[0] + (yy - p_sh[1]) * p_n1[1]
    # Vertical offset along torso axis keeps right/left shoulder caps symmetric regardless of arm tilt
    v_sh = (xx - p_sh[0]) * p_down[0] + (yy - p_sh[1]) * p_down[1]
    u1_raw = px1 / p_L1
    u1_cap = np.where(v_sh < 0.0, v_sh / p_L1, u1_raw)
    u1_c = np.clip(u1_raw, -0.20, 1.05)

    cap_t = np.clip(-u1_cap / 0.16, 0.0, 1.0)
    cap_fac = np.sqrt(np.maximum(1.0 - cap_t * cap_t, 0.04))
    r_p_out1 = np.where(
        v_sh < 0.0,
        r_p_sh_out * cap_fac,
        r_p_sh_out + (r_p_el_out - r_p_sh_out) * np.clip(u1_c, 0.0, 1.0),
    )
    gs1_u = np.where(u1_raw < 0.0, np.maximum(u1_raw, -0.18) * 0.45, u1_raw)
    u1_g_lu = np.clip(gs1_u, -0.20, 1.05)
    r_g_out1 = np.interp(u1_g_lu, u_tab1, ro_1).astype(np.float32)
    r_g_in1 = np.interp(u1_g_lu, u_tab1, ri_1).astype(np.float32)
    scale_d1 = np.where(pd1 >= 0.0, r_g_out1 / np.maximum(r_p_out1, 1.0), r_g_in1 / r_p_in)
    gd1 = pd1 * scale_d1
    gs1 = gs1_u * g_L1
    sx1 = g_sh[0] + gs1 * g_u1[0] + gd1 * g_n1[0]
    sy1 = g_sh[1] + gs1 * g_u1[1] + gd1 * g_n1[1]

    if not has_wr:
        w_g = cv2.remap(g_src, sx1, sy1, interpolation=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
        w_m = cv2.remap(core.astype(np.uint8) * 255, sx1, sy1, interpolation=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=0) > 127
        d_arm = np.minimum(_dist_point_to_seg(xx, yy, p_sh, p_el), _dist_point_to_seg(xx, yy, p_armp, p_el))
        d_sh_cap = np.hypot(xx - p_sh[0], yy - p_sh[1])
        w_m = w_m & ((d_arm <= 0.48 * p_sh_w) | (d_sh_cap <= 0.48 * p_sh_w)) & (u1_cap >= -0.16) & (u1_raw <= 1.15) & (pd1 <= r_p_out1 + 2.0)
        return w_g, w_m

    # Forearm bone parameterization with smooth elbow crease angle blend (zero foldover, zero V-notch!)
    p_u2 = _unit(p_wr - p_el)
    g_u2 = _unit(g_wr - g_el)
    p_n2 = _u_perp(p_wr - p_el, p_n1)
    g_n2 = _u_perp(g_wr - g_el, g_n1)
    p_L2 = max(float(np.linalg.norm(p_wr - p_el)), 20.0)
    g_L2 = max(float(np.linalg.norm(g_wr - g_el)), 20.0)

    u_tab2 = np.linspace(-0.15, 1.12, 27, dtype=np.float32)
    ro_2, ri_2 = _measure_g_profile(u_tab2, g_el, g_u2, g_n2, g_L2)

    px2 = (xx - p_el[0]) * p_u2[0] + (yy - p_el[1]) * p_u2[1]
    pd2 = (xx - p_el[0]) * p_n2[0] + (yy - p_el[1]) * p_n2[1]
    u2_raw = px2 / p_L2
    u2_c = np.clip(u2_raw, -0.15, 1.12)

    r_p_wr = 0.20 * p_sh_w
    r_p_out2 = r_p_el_out + (r_p_wr - r_p_el_out) * np.clip(u2_c, 0.0, 1.0)
    r_p_in2 = r_p_in + (r_p_wr - r_p_in) * np.clip(u2_c, 0.0, 1.0)
    r_g_out2 = np.interp(u2_c, u_tab2, ro_2).astype(np.float32)
    r_g_in2 = np.interp(u2_c, u_tab2, ri_2).astype(np.float32)
    scale_d2 = np.where(pd2 >= 0.0, r_g_out2 / np.maximum(r_p_out2, 1.0), r_g_in2 / np.maximum(r_p_in2, 1.0))
    gd2 = pd2 * scale_d2
    gs2 = u2_raw * g_L2
    sx2 = g_el[0] + gs2 * g_u2[0] + gd2 * g_n2[0]
    sy2 = g_el[1] + gs2 * g_u2[1] + gd2 * g_n2[1]

    # Smooth distance-based weight between upper-arm and forearm bones around the elbow joint
    d_seg1 = np.minimum(_dist_point_to_seg(xx, yy, p_sh, p_el), _dist_point_to_seg(xx, yy, p_armp, p_el))
    d_seg2 = _dist_point_to_seg(xx, yy, p_el, p_wr)
    # Bias smoothly past elbow bisecting plane so upper arm smoothly wraps the outer elbow arc
    bis = _unit(p_u1 + p_u2)
    el_plane = (xx - p_el[0]) * bis[0] + (yy - p_el[1]) * bis[1]
    w_fo = np.clip((d_seg1 - d_seg2 + 0.35 * el_plane) / max(0.22 * p_sh_w, 12.0) + 0.5, 0.0, 1.0)
    w_fo = w_fo * w_fo * (3.0 - 2.0 * w_fo)

    map_x = sx1 * (1.0 - w_fo) + sx2 * w_fo
    map_y = sy1 * (1.0 - w_fo) + sy2 * w_fo

    w_g = cv2.remap(g_src, map_x, map_y, interpolation=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    w_m = cv2.remap(core.astype(np.uint8) * 255, map_x, map_y, interpolation=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=0) > 127

    d_arm = np.minimum(d_seg1, d_seg2)
    d_sh_cap = np.hypot(xx - p_sh[0], yy - p_sh[1])
    d_el_cap = np.hypot(xx - p_el[0], yy - p_el[1])
    in_seg1 = (u1_cap >= -0.16) & (u1_raw <= 1.04) & (pd1 <= r_p_out1 + 2.0) & (pd1 >= -r_p_in - 2.0)
    in_seg2 = (u2_raw >= -0.08) & (u2_raw <= 1.06) & (pd2 <= r_p_out2 + 2.0) & (pd2 >= -r_p_in2 - 2.0)
    in_elbow = d_el_cap <= (r_p_el_out + 3.0)
    w_m = w_m & ((d_arm <= 0.36 * p_sh_w) | (d_sh_cap <= 0.42 * p_sh_w)) & (in_seg1 | in_seg2 | in_elbow)
    return w_g, w_m


def _clean_warp_garment_hd(
    person_np: np.ndarray,
    garment_np: np.ndarray,
    p_pts: dict[int, np.ndarray],
    g_pts: dict[int, np.ndarray],
    g_mask: np.ndarray,
    p_mask: np.ndarray,
    category: str,
    is_long_sleeve: bool = False,
) -> tuple[np.ndarray, np.ndarray]:
    """High-resolution per-part TPS garment warp (torso + independent bent sleeves for tops)."""
    from scipy.interpolate import RBFInterpolator

    ph, pw = person_np.shape[:2]
    gh, gw = garment_np.shape[:2]

    scale = max(ph / max(gh, 1), pw / max(gw, 1))
    if scale > 1.25 and max(gh, gw) < 1600:
        up_scale = min(scale, 2.5)
        new_w, new_h = int(round(gw * up_scale)), int(round(gh * up_scale))
        garment_hi = cv2.resize(garment_np, (new_w, new_h), interpolation=cv2.INTER_LANCZOS4)
        mask_hi = cv2.resize(g_mask.astype(np.uint8) * 255, (new_w, new_h), interpolation=cv2.INTER_LINEAR) > 127
        g_pts_hi = {k: v * np.array([up_scale, up_scale], dtype=np.float32) for k, v in g_pts.items()}
    else:
        garment_hi = garment_np
        mask_hi = g_mask
        g_pts_hi = g_pts

    # Cropped head-and-shoulders / passport portraits: warp garment as ONE unified upper-body piece at true
    # anatomical scale (p_sh_w / g_sh_w) so off-frame hips never squash the shirt hem or leave boxy shoulder seams.
    if category == "tops" and 2 in p_pts and 5 in p_pts and 2 in g_pts_hi and 5 in g_pts_hi:
        p_sh_vec_c = p_pts[5] - p_pts[2]
        p_sh_w_c = max(float(np.linalg.norm(p_sh_vec_c)), 20.0)
        is_closeup = (
            p_sh_w_c >= 0.45 * pw
            or (8 in p_pts and float(p_pts[8][1]) >= ph * 0.90)
            or (11 in p_pts and float(p_pts[11][1]) >= ph * 0.90)
            or (8 not in p_pts and 11 not in p_pts)
        )
        if is_closeup:
            p_sh_mid = 0.5 * (p_pts[2] + p_pts[5])
            g_sh_mid = 0.5 * (g_pts_hi[2] + g_pts_hi[5])
            g_sh_vec = g_pts_hi[5] - g_pts_hi[2]
            g_sh_w = max(float(np.linalg.norm(g_sh_vec)), 20.0)
            p_down = np.array([-p_sh_vec_c[1], p_sh_vec_c[0]], dtype=np.float32)
            if p_down[1] < 0:
                p_down = -p_down
            g_down = np.array([-g_sh_vec[1], g_sh_vec[0]], dtype=np.float32)
            if g_down[1] < 0:
                g_down = -g_down
            p_dir = p_down / max(float(np.linalg.norm(p_down)), 1.0)
            g_dir = g_down / max(float(np.linalg.norm(g_down)), 1.0)

            src_c = [g_pts_hi[2], g_pts_hi[5]]
            dst_c = [p_pts[2], p_pts[5]]
            if 1 in p_pts and 1 in g_pts_hi:
                src_c.append(g_pts_hi[1])
                dst_c.append(p_pts[1])

            # True anatomical garment length from shoulder width ratio (extends cleanly below cropped frame)
            ys_g, _ = np.where(mask_hi)
            g_torso_h = max(g_sh_w * 1.15, float(ys_g.max()) - float(g_sh_mid[1])) if len(ys_g) > 0 else g_sh_w * 1.35
            p_torso_h = g_torso_h * (p_sh_w_c / g_sh_w)
            src_c.extend([
                g_sh_mid + g_dir * g_torso_h,
                g_pts_hi[2] + g_dir * g_torso_h,
                g_pts_hi[5] + g_dir * g_torso_h,
            ])
            dst_c.extend([
                p_sh_mid + p_dir * p_torso_h,
                p_pts[2] + p_dir * p_torso_h,
                p_pts[5] + p_dir * p_torso_h,
            ])

            # Match natural shoulder crest & outer sleeve contour so close-up portraits keep authentic proportions
            if int(p_mask.sum()) > 500:
                def _c_crest(m2: np.ndarray, mid_p: np.ndarray, sw: float, fx: float) -> float | None:
                    cx = int(round(float(mid_p[0]) + fx * sw))
                    if cx < 2 or cx >= m2.shape[1] - 2:
                        return None
                    yl = max(0, int(round(float(mid_p[1]) - 0.55 * sw)))
                    yh = min(m2.shape[0], int(round(float(mid_p[1]) + 0.30 * sw)))
                    ys_v = np.where(m2[yl:yh, cx - 2 : cx + 3])[0]
                    if len(ys_v) < 3:
                        return None
                    return float(yl) + float(np.percentile(ys_v, 2))

                for fx in (-0.52, -0.32, +0.32, +0.52):
                    gyt = _c_crest(mask_hi, g_sh_mid, g_sh_w, fx)
                    pyt = _c_crest(p_mask, p_sh_mid, p_sh_w_c, fx)
                    if gyt is not None and pyt is not None:
                        src_c.append(np.array([float(g_sh_mid[0]) + fx * g_sh_w, gyt], np.float32))
                        dst_c.append(np.array([float(p_sh_mid[0]) + fx * p_sh_w_c, pyt], np.float32))

                def _c_span(m2: np.ndarray, mid_p: np.ndarray, sw: float, fy: float) -> tuple[float, float] | None:
                    ry = int(round(float(mid_p[1]) + fy * sw))
                    if ry < 0 or ry >= m2.shape[0] - 1:
                        return None
                    band = m2[max(0, ry - 6) : min(m2.shape[0], ry + 7)]
                    _, xs_b = np.where(band)
                    if len(xs_b) < 8:
                        return None
                    return float(np.percentile(xs_b, 1)), float(np.percentile(xs_b, 99))

                for fy in (0.12, 0.32, 0.55):
                    gs = _c_span(mask_hi, g_sh_mid, g_sh_w, fy)
                    ps = _c_span(p_mask, p_sh_mid, p_sh_w_c, fy)
                    if gs is not None and ps is not None:
                        gyr = float(g_sh_mid[1]) + fy * g_sh_w
                        pyr = float(p_sh_mid[1]) + fy * p_sh_w_c
                        src_c.extend([np.array([gs[0], gyr], np.float32), np.array([gs[1], gyr], np.float32)])
                        dst_c.extend([np.array([ps[0], pyr], np.float32), np.array([ps[1], pyr], np.float32)])

            c_core = cv2.erode(mask_hi.astype(np.uint8), np.ones((3, 3), np.uint8), iterations=1) > 0
            if int(c_core.sum()) < 100:
                c_core = mask_hi
            c_src = garment_hi.copy()
            c_dil = cv2.dilate(c_core.astype(np.uint8), np.ones((25, 25), np.uint8), iterations=1) > 0
            c_ring = c_dil & ~c_core
            if np.any(c_ring):
                c_src[c_ring] = _nearest_fill(garment_hi, c_core, c_ring)[c_ring]

            rbf_c = RBFInterpolator(np.asarray(dst_c, np.float32), np.asarray(src_c, np.float32), kernel="thin_plate_spline", smoothing=24.0)
            ch, cw = max(32, ph // 2), max(32, pw // 2)
            gx, gy = np.meshgrid(np.linspace(0, pw - 1, cw), np.linspace(0, ph - 1, ch))
            mapped = rbf_c(np.stack([gx.ravel(), gy.ravel()], axis=1))
            map_x = cv2.resize(mapped[:, 0].reshape(ch, cw).astype(np.float32), (pw, ph), interpolation=cv2.INTER_LINEAR)
            map_y = cv2.resize(mapped[:, 1].reshape(ch, cw).astype(np.float32), (pw, ph), interpolation=cv2.INTER_LINEAR)
            warped_g = cv2.remap(c_src, map_x, map_y, interpolation=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
            warped_m = cv2.remap(c_core.astype(np.uint8) * 255, map_x, map_y, interpolation=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=0) > 127
            # Extend coverage cleanly over the torso core below shoulder line so cropped portraits never show a bottom background arch,
            # while leaving bare-arm areas outside short sleeves clean (no cuff streaking!)
            sh_y_min = 0.5 * float(p_pts[2][1] + p_pts[5][1]) - 0.12 * p_sh_w_c
            yy_c = np.arange(ph, dtype=np.float32)[:, None]
            xx_c = np.arange(pw, dtype=np.float32)[None, :]
            warped_m = warped_m & p_mask
            in_torso_col = np.abs(xx_c - float(p_sh_mid[0])) <= (0.62 * p_sh_w_c if is_long_sleeve else 0.46 * p_sh_w_c)
            below_sh_fill = p_mask & ~warped_m & (yy_c >= sh_y_min + 0.18 * p_sh_w_c) & in_torso_col
            if np.any(below_sh_fill) and np.any(warped_m):
                w_src_f = cv2.erode(warped_m.astype(np.uint8), np.ones((5, 5), np.uint8), iterations=1) > 0
                if not np.any(w_src_f):
                    w_src_f = warped_m
                warped_g[below_sh_fill] = _nearest_fill(warped_g, w_src_f, below_sh_fill)[below_sh_fill]
                warped_m = warped_m | below_sh_fill
            return warped_g, warped_m

    # For tops with visible shoulders on both person and model, warp Torso separately from Right/Left Sleeves
    # so bent forearms never drag the torso hem onto the thigh or twist into elbow vortices!
    if category == "tops" and 2 in p_pts and 5 in p_pts and 2 in g_pts_hi and 5 in g_pts_hi:
        torso_m, sleeve_r_m, sleeve_l_m = _split_model_top_parts(mask_hi, g_pts_hi)
        torso_ids = [1, 2, 5, 8, 11]
        t_common = [k for k in torso_ids if k in p_pts and k in g_pts_hi]
        src_t = [g_pts_hi[k] for k in t_common]
        dst_t = [p_pts[k] for k in t_common]
        p_sh_mid = 0.5 * (p_pts[2] + p_pts[5])
        g_sh_mid = 0.5 * (g_pts_hi[2] + g_pts_hi[5])
        p_sh_vec = p_pts[5] - p_pts[2]
        g_sh_vec = g_pts_hi[5] - g_pts_hi[2]
        p_sh_w = max(float(np.linalg.norm(p_sh_vec)), 20.0)
        g_sh_w = max(float(np.linalg.norm(g_sh_vec)), 20.0)
        p_sh_dir = p_sh_vec / p_sh_w
        g_sh_dir = g_sh_vec / g_sh_w
        p_down = np.array([-p_sh_vec[1], p_sh_vec[0]], dtype=np.float32)
        if p_down[1] < 0:
            p_down = -p_down
        g_down = np.array([-g_sh_vec[1], g_sh_vec[0]], dtype=np.float32)
        if g_down[1] < 0:
            g_down = -g_down
        p_dir = p_down / max(float(np.linalg.norm(p_down)), 1.0)
        g_dir = g_down / max(float(np.linalg.norm(g_down)), 1.0)

        if 8 not in t_common or 11 not in t_common:
            ys_t, _ = np.where(torso_m)
            g_torso_h = max(g_sh_w * 1.1, float(ys_t.max()) - float(g_sh_mid[1])) if len(ys_t) > 0 else g_sh_w * 1.35
            p_torso_h = g_torso_h * (p_sh_w / max(g_sh_w, 1.0))
            src_t.extend([g_pts_hi[2] + g_dir * g_torso_h, g_pts_hi[5] + g_dir * g_torso_h])
            dst_t.extend([p_pts[2] + p_dir * p_torso_h, p_pts[5] + p_dir * p_torso_h])

        # Anchor trapezius/shoulder crest + ribcage contour so tilted shoulders and torso seams match naturally
        if int(p_mask.sum()) > 300 and int(torso_m.sum()) > 300:
            def _crest_y(mask_2d: np.ndarray, mid_pt: np.ndarray, sh_w_val: float, frac_x: float) -> float | None:
                cx = int(round(float(mid_pt[0]) + frac_x * sh_w_val))
                if cx < 2 or cx >= mask_2d.shape[1] - 2:
                    return None
                y_lo = max(0, int(round(float(mid_pt[1]) - 0.55 * sh_w_val)))
                y_hi = min(mask_2d.shape[0], int(round(float(mid_pt[1]) + 0.35 * sh_w_val)))
                ys_c = np.where(mask_2d[y_lo:y_hi, cx - 2 : cx + 3])[0]
                if len(ys_c) < 3:
                    return None
                return float(y_lo) + float(np.percentile(ys_c, 2))

            for frac_sh in (-0.56, -0.34, +0.34, +0.56):
                gy_t = _crest_y(mask_hi, g_sh_mid, g_sh_w, frac_sh)
                py_t = _crest_y(p_mask, p_sh_mid, p_sh_w, frac_sh)
                if gy_t is not None and py_t is not None:
                    src_t.append(np.array([float(g_sh_mid[0]) + frac_sh * g_sh_w, gy_t], np.float32))
                    dst_t.append(np.array([float(p_sh_mid[0]) + frac_sh * p_sh_w, py_t], np.float32))

            def _torso_span(mask_2d: np.ndarray, mid_pt: np.ndarray, sh_w_val: float, frac_y: float) -> tuple[float, float] | None:
                ry = int(round(float(mid_pt[1]) + frac_y * sh_w_val))
                if ry < 0 or ry >= mask_2d.shape[0]:
                    return None
                band = mask_2d[max(0, ry - 8) : min(mask_2d.shape[0], ry + 9)]
                _, xs_b = np.where(band)
                if len(xs_b) < 6:
                    return None
                lx, rx = float(np.percentile(xs_b, 2)), float(np.percentile(xs_b, 98))
                lx = max(lx, float(mid_pt[0]) - 0.64 * sh_w_val)
                rx = min(rx, float(mid_pt[0]) + 0.64 * sh_w_val)
                if rx - lx < 0.45 * sh_w_val:
                    return None
                return lx, rx

            for frac_rib in (0.48, 0.78, 1.08):
                gs = _torso_span(torso_m, g_sh_mid, g_sh_w, frac_rib)
                ps = _torso_span(p_mask, p_sh_mid, p_sh_w, frac_rib)
                if gs is not None and ps is not None:
                    gy_r = float(g_sh_mid[1]) + frac_rib * g_sh_w
                    py_r = float(p_sh_mid[1]) + frac_rib * p_sh_w
                    src_t.extend([np.array([gs[0], gy_r], np.float32), np.array([gs[1], gy_r], np.float32)])
                    dst_t.extend([np.array([ps[0] - 4.0, py_r], np.float32), np.array([ps[1] + 4.0, py_r], np.float32)])

        if len(src_t) >= 4:
            t_core = cv2.erode(torso_m.astype(np.uint8), np.ones((3, 3), np.uint8), iterations=1) > 0
            if int(t_core.sum()) < 80:
                t_core = torso_m
            t_mask_orig = t_core.copy()

            # Fill dark armpit shadow creases in t_src ONLY (keep t_mask_orig completely solid so no wall holes!)
            t_clean = t_core
            fill_shadow = np.zeros_like(t_core)
            if 2 in g_pts_hi and 5 in g_pts_hi:
                g_mid_t = 0.5 * (g_pts_hi[2] + g_pts_hi[5])
                g_sw_t = max(float(np.linalg.norm(g_pts_hi[5] - g_pts_hi[2])), 20.0)
                yy_t, xx_t = np.ogrid[: garment_hi.shape[0], : garment_hi.shape[1]]
                chest_m = (
                    t_core
                    & (np.abs(xx_t - float(g_mid_t[0])) < 0.25 * g_sw_t)
                    & (yy_t > float(g_mid_t[1]) + 0.14 * g_sw_t)
                    & (yy_t < float(g_mid_t[1]) + 0.85 * g_sw_t)
                )
                g_lum_t = (
                    0.299 * garment_hi[..., 0].astype(np.float32)
                    + 0.587 * garment_hi[..., 1].astype(np.float32)
                    + 0.114 * garment_hi[..., 2].astype(np.float32)
                )
                if int(chest_m.sum()) >= 100:
                    p15_lum = float(np.percentile(g_lum_t[chest_m], 15))
                    if p15_lum > 18.0:
                        d_in_t = cv2.distanceTransform(t_core.astype(np.uint8), cv2.DIST_L2, 5)
                        side_band = (
                            t_core
                            & (np.abs(xx_t - float(g_mid_t[0])) >= 0.24 * g_sw_t)
                            & (yy_t >= float(g_mid_t[1]) + 0.10 * g_sw_t)
                            & (yy_t <= float(g_mid_t[1]) + 0.82 * g_sw_t)
                            & (d_in_t <= 0.18 * g_sw_t)
                        )
                        dark_pit = side_band & (g_lum_t < 0.65 * p15_lum)
                        if np.any(dark_pit):
                            dark_pit = (cv2.dilate(dark_pit.astype(np.uint8), np.ones((15, 15), np.uint8), iterations=1) > 0) & side_band
                            if int((t_core & ~dark_pit).sum()) >= int(0.60 * t_core.sum()):
                                fill_shadow = dark_pit
                                t_clean = t_core & ~dark_pit

            t_src = garment_hi.copy()
            t_dil = cv2.dilate(t_mask_orig.astype(np.uint8), np.ones((17, 17), np.uint8), iterations=1) > 0
            t_ring = t_dil & ~t_mask_orig
            if np.any(t_ring):
                t_src[t_ring] = _nearest_fill(garment_hi, t_clean, t_ring)[t_ring]
            if np.any(fill_shadow):
                sh_t, sw_t = t_src.shape[:2]
                dw, dh = max(64, sw_t // 2), max(64, sh_t // 2)
                t_sm = cv2.resize(t_src, (dw, dh), interpolation=cv2.INTER_AREA)
                m_sm = cv2.resize(fill_shadow.astype(np.uint8) * 255, (dw, dh), interpolation=cv2.INTER_NEAREST)
                inp_sm = cv2.inpaint(t_sm, m_sm, 5, cv2.INPAINT_TELEA)
                t_inp = cv2.resize(inp_sm, (sw_t, sh_t), interpolation=cv2.INTER_CUBIC)
                t_src[fill_shadow] = t_inp[fill_shadow]

            rbf_t = RBFInterpolator(np.asarray(dst_t, np.float32), np.asarray(src_t, np.float32), kernel="thin_plate_spline", smoothing=16.0)
            ch, cw = max(32, ph // 2), max(32, pw // 2)
            gx, gy = np.meshgrid(np.linspace(0, pw - 1, cw), np.linspace(0, ph - 1, ch))
            mapped = rbf_t(np.stack([gx.ravel(), gy.ravel()], axis=1))
            map_x = cv2.resize(mapped[:, 0].reshape(ch, cw).astype(np.float32), (pw, ph), interpolation=cv2.INTER_LINEAR)
            map_y = cv2.resize(mapped[:, 1].reshape(ch, cw).astype(np.float32), (pw, ph), interpolation=cv2.INTER_LINEAR)
            warped_g = cv2.remap(t_src, map_x, map_y, interpolation=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
            warped_m = cv2.remap(t_mask_orig.astype(np.uint8) * 255, map_x, map_y, interpolation=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=0) > 127

            # Keep torso zippers/pockets intact inside core chest with a tight, clean armhole seam feather (no dark armpit smear)
            torso_core_er = cv2.erode(warped_m.astype(np.uint8), np.ones((5, 5), np.uint8), iterations=1) > 0
            torso_keep_w = cv2.GaussianBlur(torso_core_er.astype(np.float32), (0, 0), sigmaX=2.5)
            for sl_m, sh_k, el_k, wr_k, side in ((sleeve_r_m, 2, 3, 4, -1.0), (sleeve_l_m, 5, 6, 7, +1.0)):
                sg, sm = _warp_model_sleeve(garment_hi, sl_m, p_pts, g_pts_hi, sh_k, el_k, wr_k, side, is_long_sleeve, (ph, pw))
                if not np.any(sm):
                    continue
                only_s = sm & ~warped_m
                both_s = sm & warped_m
                warped_g[only_s] = sg[only_s]
                if np.any(both_s):
                    sa = np.clip(cv2.GaussianBlur(sm.astype(np.float32), (0, 0), sigmaX=3.0) * (1.0 - torso_keep_w), 0.0, 1.0)[both_s][..., None]
                    warped_g[both_s] = (sg[both_s].astype(np.float32) * sa + warped_g[both_s].astype(np.float32) * (1.0 - sa)).clip(0, 255).astype(np.uint8)
                warped_m = warped_m | sm

            warped_m = cv2.erode(warped_m.astype(np.uint8), np.ones((3, 3), np.uint8), iterations=1) > 0
            return warped_g, warped_m

    if category == "tops":
        key_ids = [1, 2, 5, 3, 6, 8, 11]
    elif category == "bottoms":
        key_ids = [8, 11, 9, 12, 10, 13]
    else:
        # Full-length dress / one-piece: include knees & ankles plus lateral skirt anchors so hems never flare into square ledges
        key_ids = [1, 2, 5, 8, 11, 9, 12, 10, 13]

    common = [k for k in key_ids if k in p_pts and k in g_pts_hi]
    src_pts = [g_pts_hi[k] for k in common]
    dst_pts = [p_pts[k] for k in common]

    if category == "one-pieces" and 8 in p_pts and 11 in p_pts and 8 in g_pts_hi and 11 in g_pts_hi:
        p_hw = max(float(np.linalg.norm(p_pts[11] - p_pts[8])), 20.0)
        p_hdir = (p_pts[11] - p_pts[8]) / p_hw
        # Map actual dress outer edges at waist, hip, mid-thigh, knee, and ankle to smooth A-line destination widths
        y_hip_g = int(0.5 * float(g_pts_hi[8][1] + g_pts_hi[11][1]))
        y_kn_g = int(0.5 * float(g_pts_hi[9][1] + g_pts_hi[12][1])) if (9 in g_pts_hi and 12 in g_pts_hi) else y_hip_g + int(2.2 * g_sh_w if 2 in g_pts_hi and 5 in g_pts_hi else 250)
        y_an_g = int(0.5 * float(g_pts_hi[10][1] + g_pts_hi[13][1])) if (10 in g_pts_hi and 13 in g_pts_hi) else y_kn_g + int(2.2 * g_sh_w if 2 in g_pts_hi and 5 in g_pts_hi else 250)

        y_hip_p = 0.5 * float(p_pts[8][1] + p_pts[11][1])
        y_kn_p = 0.5 * float(p_pts[9][1] + p_pts[12][1]) if (9 in p_pts and 12 in p_pts) else y_hip_p + 2.0 * p_hw
        y_an_p = 0.5 * float(p_pts[10][1] + p_pts[13][1]) if (10 in p_pts and 13 in p_pts) else y_kn_p + 2.0 * p_hw

        def _dress_row(gy_val: int) -> tuple[float, float] | None:
            ry = max(0, min(mask_hi.shape[0] - 1, gy_val))
            xs_r = np.where(mask_hi[ry])[0]
            return (float(xs_r.min()), float(xs_r.max())) if len(xs_r) >= 4 else None

        stations = [
            (y_hip_g, 0.5 * (p_pts[8] + p_pts[11]), 0.85 * p_hw),
            (int(0.5 * (y_hip_g + y_kn_g)), 0.5 * (0.5 * (p_pts[8] + p_pts[11]) + 0.5 * (p_pts.get(9, p_pts[8]) + p_pts.get(12, p_pts[11]))), 1.05 * p_hw),
            (y_kn_g, 0.5 * (p_pts.get(9, p_pts[8]) + p_pts.get(12, p_pts[11])), 1.25 * p_hw),
            (y_an_g, 0.5 * (p_pts.get(10, p_pts[8]) + p_pts.get(13, p_pts[11])), 1.45 * p_hw),
        ]
        for gy_s, p_mid_s, half_s in stations:
            sp = _dress_row(gy_s)
            if sp is not None:
                src_pts.extend([np.array([sp[0], gy_s], np.float32), np.array([sp[1], gy_s], np.float32)])
                dst_pts.extend([p_mid_s - p_hdir * half_s, p_mid_s + p_hdir * half_s])

    if category == "tops" and 2 in p_pts and 5 in p_pts and 2 in g_pts_hi and 5 in g_pts_hi:
        if 8 not in common or 11 not in common:
            p_sh_mid = 0.5 * (p_pts[2] + p_pts[5])
            g_sh_mid = 0.5 * (g_pts_hi[2] + g_pts_hi[5])
            p_sh_vec = p_pts[5] - p_pts[2]
            g_sh_vec = g_pts_hi[5] - g_pts_hi[2]
            p_sh_w = float(np.linalg.norm(p_sh_vec))
            g_sh_w = float(np.linalg.norm(g_sh_vec))
            p_down = np.array([-p_sh_vec[1], p_sh_vec[0]], dtype=np.float32)
            if p_down[1] < 0:
                p_down = -p_down
            g_down = np.array([-g_sh_vec[1], g_sh_vec[0]], dtype=np.float32)
            if g_down[1] < 0:
                g_down = -g_down

            ys, _ = np.where(mask_hi)
            g_torso_h = max(g_sh_w * 1.1, float(ys.max()) - float(g_sh_mid[1])) if len(ys) > 0 else g_sh_w * 1.35
            p_torso_h = g_torso_h * (p_sh_w / max(g_sh_w, 1.0))

            p_dir = p_down / max(float(np.linalg.norm(p_down)), 1.0)
            g_dir = g_down / max(float(np.linalg.norm(g_down)), 1.0)
            src_pts.extend([g_pts_hi[2] + g_dir * g_torso_h, g_pts_hi[5] + g_dir * g_torso_h])
            dst_pts.extend([p_pts[2] + p_dir * p_torso_h, p_pts[5] + p_dir * p_torso_h])

    if len(src_pts) >= 4:
        src_arr = np.array(src_pts, dtype=np.float32)
        dst_arr = np.array(dst_pts, dtype=np.float32)
        rbf = RBFInterpolator(dst_arr, src_arr, kernel="thin_plate_spline", smoothing=6.0)
        ch, cw = max(32, ph // 2), max(32, pw // 2)
        gx, gy = np.meshgrid(np.linspace(0, pw - 1, cw), np.linspace(0, ph - 1, ch))
        mapped = rbf(np.stack([gx.ravel(), gy.ravel()], axis=1))
        map_x = cv2.resize(mapped[:, 0].reshape(ch, cw).astype(np.float32), (pw, ph), interpolation=cv2.INTER_LINEAR)
        map_y = cv2.resize(mapped[:, 1].reshape(ch, cw).astype(np.float32), (pw, ph), interpolation=cv2.INTER_LINEAR)
        warped_g = cv2.remap(garment_hi, map_x, map_y, interpolation=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
        warped_m = cv2.remap(mask_hi.astype(np.uint8) * 255, map_x, map_y, interpolation=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT) > 127
        warped_m = cv2.erode(warped_m.astype(np.uint8), np.ones((5, 5), np.uint8), iterations=1) > 0
        return warped_g, warped_m

    if len(src_pts) == 3:
        mat = cv2.getAffineTransform(np.array(src_pts, dtype=np.float32), np.array(dst_pts, dtype=np.float32))
        warped_g = cv2.warpAffine(garment_hi, mat, (pw, ph), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
        warped_m = cv2.warpAffine(mask_hi.astype(np.uint8) * 255, mat, (pw, ph), flags=cv2.INTER_LINEAR) > 127
        warped_m = cv2.erode(warped_m.astype(np.uint8), np.ones((5, 5), np.uint8), iterations=1) > 0
        return warped_g, warped_m

    gy, gx = np.where(mask_hi)
    py, px = np.where(p_mask)
    if len(gx) == 0 or len(px) == 0:
        return garment_np, np.zeros((ph, pw), dtype=bool)
    gx0, gx1, gy0, gy1 = int(gx.min()), int(gx.max()), int(gy.min()), int(gy.max())
    px0, px1, py0, py1 = int(px.min()), int(px.max()), int(py.min()), int(py.max())
    tw, th = max(1, px1 - px0 + 1), max(1, py1 - py0 + 1)
    warped_g = np.zeros_like(person_np)
    warped_m = np.zeros((ph, pw), dtype=bool)
    warped_g[py0 : py1 + 1, px0 : px1 + 1] = cv2.resize(garment_hi[gy0 : gy1 + 1, gx0 : gx1 + 1], (tw, th), interpolation=cv2.INTER_LANCZOS4)
    warped_m[py0 : py1 + 1, px0 : px1 + 1] = cv2.resize((mask_hi[gy0 : gy1 + 1, gx0 : gx1 + 1].astype(np.uint8) * 255), (tw, th), interpolation=cv2.INTER_LINEAR) > 127
    return warped_g, warped_m


def _sharpen_and_tone_match(
    warped_g: np.ndarray,
    p_np: np.ndarray,
    fg_mask: np.ndarray,
    p_mask: np.ndarray,
) -> np.ndarray:
    """Apply ring-free masked L-channel clarity and subtle studio lighting match on garment."""
    g_lab = cv2.cvtColor(warped_g, cv2.COLOR_RGB2LAB).astype(np.float32)

    if np.any(fg_mask) and np.any(p_mask):
        p_lab = cv2.cvtColor(p_np, cv2.COLOR_RGB2LAB).astype(np.float32)
        p_l_mean = float(np.mean(p_lab[..., 0][p_mask]))
        g_l_mean = float(np.mean(g_lab[..., 0][fg_mask]))
        l_shift = float(np.clip((p_l_mean - g_l_mean) * 0.20, -10.0, 10.0))
        if abs(l_shift) > 0.8:
            g_lab[..., 0] = np.clip(g_lab[..., 0] + l_shift, 0, 255)

    # Normalized-mask unsharp clarity so background outside fg_mask never induces edge halos
    l_ch = g_lab[..., 0]
    m_f = fg_mask.astype(np.float32)
    denom = np.maximum(cv2.GaussianBlur(m_f, (0, 0), sigmaX=1.1), 1e-4)
    l_blur = cv2.GaussianBlur(l_ch * m_f, (0, 0), sigmaX=1.1) / denom
    delta = np.clip(l_ch - l_blur, -18.0, 18.0)
    l_sharp = np.clip(l_ch + 0.35 * delta, 0, 255)

    fg_inner = cv2.erode(fg_mask.astype(np.uint8), np.ones((5, 5), np.uint8), iterations=1) > 0
    g_lab[..., 0][fg_inner] = l_sharp[fg_inner]
    return cv2.cvtColor(g_lab.astype(np.uint8), cv2.COLOR_LAB2RGB).astype(np.float32)


def _enhanced_hd_garment_composite(
    pose_model,
    hp_model,
    person_img: Image.Image,
    garment_img: Image.Image,
    category: str,
    garment_photo_type: str,
    diff_np: np.ndarray | None = None,
    p_pose_dict: dict | None = None,
    g_pose_dict: dict | None = None,
) -> Image.Image:
    """Pose-aligned HD garment replacement with clean background/collar removal and zero rainbow artifacts."""
    from fashn_human_parser import CATEGORY_TO_BODY_COVERAGE
    from fashn_vton.preprocessing import BODY_COVERAGE_TO_FASHN_LABELS, FASHN_LABELS_TO_IDS
    from fashn_vton.preprocessing.agnostic import IDENTITY_FASHN_LABELS
    from fashn_vton.utils import get_dummy_dw_keypoints

    p_np = np.array(person_img)
    g_np = np.array(garment_img)

    if p_pose_dict is None:
        p_pose_dict = pose_model(p_np[..., ::-1])
    if g_pose_dict is None:
        g_pose_dict = get_dummy_dw_keypoints() if garment_photo_type == "flat-lay" else pose_model(g_np[..., ::-1])

    p_pts = server._get_body_pts(p_pose_dict, person_img.width, person_img.height)
    g_pts = {} if garment_photo_type == "flat-lay" else server._get_body_pts(g_pose_dict, garment_img.width, garment_img.height)

    p_seg = hp_model.predict(p_np)
    g_seg = hp_model.predict(g_np)

    cov = CATEGORY_TO_BODY_COVERAGE.get(category)
    idx = [FASHN_LABELS_TO_IDS[l] for l in BODY_COVERAGE_TO_FASHN_LABELS.get(cov)]
    p_mask = np.isin(p_seg, idx)

    g_lower_mask = None
    is_long_sleeve = False
    if garment_photo_type == "flat-lay":
        g_mask = extract_flatlay_mask(g_np)
        if category == "bottoms":
            warped_g, warped_m = warp_flatlay_bottom(p_np, g_np, g_mask, p_pts, p_mask)
        elif category == "one-pieces":
            warped_g, warped_m = warp_flatlay_dress(p_np, g_np, g_mask, p_pts, p_mask)
        else:
            warped_g, warped_m, is_long_sleeve = warp_flatlay_top(p_np, g_np, g_mask, p_pts, p_mask)
    else:
        g_mask = _clean_model_garment_mask(g_np, g_seg, np.isin(g_seg, idx))
        if category in ("one-pieces", "bottoms") and 8 in g_pts and 11 in g_pts:
            # Complete wrist-occluded outer A-line dress/skirt slivers using convex hull from waist to hem (zero hip ledges)
            ys_d, _ = np.where(g_mask)
            g_sh_w_d = abs(float(g_pts[5][0] - g_pts[2][0])) if (2 in g_pts and 5 in g_pts) else 150.0
            g_waist_y = int(0.5 * float(g_pts[8][1] + g_pts[11][1])) - (0 if category == "bottoms" else int(0.22 * g_sh_w_d))
            if len(ys_d) > 0:
                hem_y = int(ys_d.max()) - 4
                lower_pts = np.argwhere(g_mask[max(0, g_waist_y) : min(g_mask.shape[0], hem_y + 1)])
                if len(lower_pts) > 40:
                    pts_xy = np.column_stack([lower_pts[:, 1], lower_pts[:, 0] + max(0, g_waist_y)]).astype(np.int32)
                    hull = cv2.convexHull(pts_xy)
                    hull_u8 = np.zeros(g_mask.shape, dtype=np.uint8)
                    cv2.fillPoly(hull_u8, [hull], 1)
                    sliver = (hull_u8 > 0) & ~g_mask
                    sliver_lim = sliver & cv2.dilate(g_mask.astype(np.uint8), np.ones((3, 55), np.uint8), iterations=1).astype(bool)
                    if np.any(sliver_lim):
                        g_np = g_np.copy()
                        # Sample strictly inside eroded garment fabric excluding near-hand/arm edge
                        ah_zone = cv2.dilate(
                            np.isin(g_seg, [FASHN_LABELS_TO_IDS.get("arms", -1), FASHN_LABELS_TO_IDS.get("hands", -1)]).astype(np.uint8),
                            np.ones((9, 9), np.uint8),
                            iterations=1,
                        ) > 0
                        g_fab_src = (cv2.erode(g_mask.astype(np.uint8), np.ones((7, 7), np.uint8), iterations=1) > 0) & ~ah_zone
                        if not np.any(g_fab_src):
                            g_fab_src = g_mask
                        fill_d = _nearest_fill(g_np, g_fab_src, sliver_lim)
                        g_np[sliver_lim] = fill_d[sliver_lim]
                        g_mask = g_mask | sliver_lim
        # Detect true long sleeves: both wrist AND forearm midpoint must lie on garment (not dress skirts brushed by bare wrists)
        g_sh_w = float(np.linalg.norm(g_pts[5] - g_pts[2])) if (2 in g_pts and 5 in g_pts) else float(g_np.shape[1]) * 0.35
        r_probe = max(8, int(0.14 * g_sh_w))
        arms_id_g = FASHN_LABELS_TO_IDS.get("arms", -1)
        for el_k_g, wk in ((3, 4), (6, 7)):
            if wk in g_pts:
                wx, wy = int(round(float(g_pts[wk][0]))), int(round(float(g_pts[wk][1])))
                y0, y1 = max(0, wy - r_probe), min(g_mask.shape[0], wy + r_probe + 1)
                x0, x1 = max(0, wx - r_probe), min(g_mask.shape[1], wx + r_probe + 1)
                if np.any(g_mask[y0:y1, x0:x1]):
                    if category == "one-pieces" and el_k_g in g_pts and arms_id_g >= 0:
                        mx_f = int(round(0.5 * float(g_pts[el_k_g][0] + g_pts[wk][0])))
                        my_f = int(round(0.5 * float(g_pts[el_k_g][1] + g_pts[wk][1])))
                        if 0 <= my_f < g_seg.shape[0] and 0 <= mx_f < g_seg.shape[1] and g_seg[my_f, mx_f] == arms_id_g:
                            continue
                    is_long_sleeve = True
                    break

        if category == "tops":
            skirt_id = FASHN_LABELS_TO_IDS.get("skirt")
            if skirt_id is not None and np.any(g_seg == skirt_id):
                cand_skirt = g_seg == skirt_id
                top_dil = cv2.dilate(g_mask.astype(np.uint8), np.ones((7, 7), np.uint8), iterations=1) > 0
                if np.any(cand_skirt & top_dil):
                    g_lower_mask = _clean_model_garment_mask(g_np, g_seg, g_mask | cand_skirt)

        warped_g, warped_m = _clean_warp_garment_hd(p_np, g_np, p_pts, g_pts, g_mask, p_mask, category, is_long_sleeve=is_long_sleeve)
        # Prevent warped sleeve cuffs/hem artifacts from bleeding onto lower-body pants/skirts when resting hands on knees
        if category == "tops":
            pants_id = FASHN_LABELS_TO_IDS.get("pants", -1)
            skirt_id = FASHN_LABELS_TO_IDS.get("skirt", -1)
            lower_p = np.isin(p_seg, [pants_id, skirt_id])
            if np.any(lower_p) and 8 in p_pts and 11 in p_pts:
                hip_y = 0.5 * float(p_pts[8][1] + p_pts[11][1])
                sh_w_p = float(np.linalg.norm(p_pts[5] - p_pts[2])) if (2 in p_pts and 5 in p_pts) else float(p_np.shape[1]) * 0.35
                # Only clip far-lateral sleeve pixels resting over legs/knees (keep center untucked shirt/kurta drape!)
                y_g, x_g = np.ogrid[: p_np.shape[0], : p_np.shape[1]]
                hip_cx = 0.5 * float(p_pts[8][0] + p_pts[11][0])
                knee_cuff_zone = lower_p & (np.abs(x_g - hip_cx) > 0.72 * sh_w_p) & (y_g > hip_y - 0.25 * sh_w_p)
                warped_m = warped_m & ~knee_cuff_zone
        if g_lower_mask is not None:
            warped_g_ext, warped_m_ext = _clean_warp_garment_hd(p_np, g_np, p_pts, g_pts, g_lower_mask, p_mask, category, is_long_sleeve=is_long_sleeve)
            extra_kurta = warped_m_ext & ~warped_m & p_mask
            if np.any(extra_kurta):
                warped_m = warped_m | extra_kurta
                warped_g[extra_kurta] = warped_g_ext[extra_kurta]

    preserve_ids = [FASHN_LABELS_TO_IDS[k] for k in IDENTITY_FASHN_LABELS]
    if cov == "upper":
        preserve_ids.append(FASHN_LABELS_TO_IDS["legs"])
        if not is_long_sleeve:
            preserve_ids.append(FASHN_LABELS_TO_IDS["arms"])
    elif cov == "lower":
        preserve_ids.extend([FASHN_LABELS_TO_IDS["arms"], FASHN_LABELS_TO_IDS["hands"]])
    if cov in ("full", "upper"):
        preserve_ids.append(FASHN_LABELS_TO_IDS["hands"])
    if cov in ("full", "lower"):
        preserve_ids.append(FASHN_LABELS_TO_IDS["feet"])
    if category == "bottoms":
        preserve_ids.append(FASHN_LABELS_TO_IDS["top"])
    preserve_mask = np.isin(p_seg, preserve_ids)
    # Preserve the person's upper neck above the collar line so collars never climb onto the jawline while high collars/top buttons remain intact
    neck_id = FASHN_LABELS_TO_IDS.get("torso", -1)
    if cov in ("upper", "full") and neck_id >= 0 and np.any(p_seg == neck_id):
        sh_w = float(np.linalg.norm(p_pts[5] - p_pts[2])) if (2 in p_pts and 5 in p_pts) else float(p_np.shape[1]) * 0.45
        if 1 in p_pts:
            neck_cut_y = float(p_pts[1][1]) - 0.04 * sh_w
        elif 2 in p_pts and 5 in p_pts:
            neck_cut_y = 0.5 * float(p_pts[2][1] + p_pts[5][1]) - 0.04 * sh_w
        else:
            neck_cut_y = float(p_np.shape[0]) * 0.40
        y_grid = np.arange(p_np.shape[0], dtype=np.float32)[:, None]
        preserve_mask = preserve_mask | ((p_seg == neck_id) & (y_grid < neck_cut_y))

    # Erode only the outer garment boundary against background (never pull away from neck/collar/hands/waist!)
    if garment_photo_type != "flat-lay":
        wm_trim = cv2.erode(warped_m.astype(np.uint8), np.ones((3, 3), np.uint8), iterations=1) > 0
        wm_use = wm_trim if np.any(wm_trim) else warped_m
        fg_mask = wm_use & ~preserve_mask
        fg_mask = (cv2.morphologyEx(fg_mask.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8)) > 0) & ~preserve_mask
    else:
        fg_mask = warped_m & ~preserve_mask

    # Remove tiny detached garment slivers (e.g. stray knee/cuff specks) while keeping main torso/dress
    n_fg, fg_lbl, fg_st, _ = cv2.connectedComponentsWithStats(fg_mask.astype(np.uint8), connectivity=8)
    if n_fg > 2:
        areas = fg_st[1:, cv2.CC_STAT_AREA]
        max_a = int(areas.max())
        keep_ids = [1 + i for i, a in enumerate(areas) if int(a) >= max(250, int(0.08 * max_a))]
        if keep_ids:
            fg_mask = np.isin(fg_lbl, keep_ids)

    # Restore uncovered old-garment margin STRICTLY from pure background (`p_seg == background`) + neck skin
    # so adjacent arms, handbags, or hair can NEVER smear into the wall!
    p_mask_edge = cv2.dilate(p_mask.astype(np.uint8), np.ones((3, 3), np.uint8), iterations=1) > 0
    fg_core = cv2.erode(fg_mask.astype(np.uint8), np.ones((5, 5), np.uint8), iterations=1) > 0
    uncovered = p_mask_edge & ~fg_core & ~preserve_mask
    # On long-sleeve tops, also cleanly erase any exposed inner-upper-arm sliver trapped in the armpit notch
    if is_long_sleeve and cov == "upper" and 2 in p_pts and 5 in p_pts:
        arms_id = FASHN_LABELS_TO_IDS.get("arms", -1)
        if arms_id >= 0 and np.any(p_seg == arms_id):
            sh_mid_y = 0.5 * float(p_pts[2][1] + p_pts[5][1])
            el_max_y = max(float(p_pts[3][1]) if 3 in p_pts else sh_mid_y + 200, float(p_pts[6][1]) if 6 in p_pts else sh_mid_y + 200)
            y_ag, _ = np.ogrid[: p_np.shape[0], : p_np.shape[1]]
            fg_dil_arm = cv2.dilate(fg_mask.astype(np.uint8), np.ones((7, 7), np.uint8), iterations=1) > 0
            uncovered = uncovered | ((p_seg == arms_id) & ~fg_core & fg_dil_arm & (y_ag >= sh_mid_y) & (y_ag <= el_max_y + 20))
    base_np = p_np.copy()
    if np.any(uncovered):
        ph, pw = p_np.shape[:2]
        p_bg_raw = p_seg == FASHN_LABELS_TO_IDS["background"]
        p_bg_pure = cv2.erode(p_bg_raw.astype(np.uint8), np.ones((5, 5), np.uint8), iterations=1) > 0
        if not np.any(p_bg_pure):
            p_bg_pure = p_bg_raw

        face_id = FASHN_LABELS_TO_IDS.get("face", -1)
        p_neck_raw = (p_seg == neck_id) if (neck_id >= 0 and np.any(p_seg == neck_id)) else (p_seg == face_id)
        p_neck = cv2.erode(p_neck_raw.astype(np.uint8), np.ones((3, 3), np.uint8), iterations=1) > 0
        if not np.any(p_neck):
            p_neck = p_neck_raw

        use_neck = np.zeros(p_mask.shape, dtype=bool)
        if cov in ("upper", "full") and np.any(p_neck):
            _, n_xs = np.where(p_seg == neck_id) if np.any(p_seg == neck_id) else np.where(p_neck)
            nx0, nx1 = int(np.percentile(n_xs, 15)), int(np.percentile(n_xs, 85))
            d_neck = cv2.distanceTransform((~p_neck).astype(np.uint8), cv2.DIST_L2, 5)
            d_bg = cv2.distanceTransform((~p_bg_pure).astype(np.uint8), cv2.DIST_L2, 5) if np.any(p_bg_pure) else np.full(p_mask.shape, 1e6, np.float32)
            y_grid_u, w_grid = np.ogrid[:ph, :pw]
            p_sh_wu = float(np.linalg.norm(p_pts[5] - p_pts[2])) if (2 in p_pts and 5 in p_pts) else float(pw) * 0.35
            is_cu_neck = (p_sh_wu >= 0.45 * pw) or (8 not in p_pts and 11 not in p_pts)
            if is_cu_neck and 2 in p_pts and 5 in p_pts:
                sh_my_u = 0.5 * float(p_pts[2][1] + p_pts[5][1])
                neck_r = max(36.0, 0.10 * p_sh_wu)
                # Only fill original garment/collar pixels inside neck column (never overwrite real studio background beside jaw!)
                use_neck = uncovered & p_mask & ~p_bg_raw & (w_grid >= nx0) & (w_grid <= nx1) & (y_grid_u <= sh_my_u + 0.04 * p_sh_wu) & (d_neck < neck_r)
            else:
                use_neck = uncovered & (w_grid >= nx0) & (w_grid <= nx1) & (d_neck < 24.0) & (d_neck * 1.35 < d_bg)

        arms_id_s = FASHN_LABELS_TO_IDS.get("arms", -1)
        p_arms_raw = (p_seg == arms_id_s) if arms_id_s >= 0 else np.zeros(p_mask.shape, dtype=bool)
        use_arm_skin = np.zeros(p_mask.shape, dtype=bool)
        if not is_long_sleeve and cov == "upper" and np.any(p_arms_raw) and 2 in p_pts and 5 in p_pts:
            # Short-sleeve top replacing a slightly longer sleeve: heal exposed arm strip from real arms skin, not wall
            d_arm_p = cv2.distanceTransform((~p_arms_raw).astype(np.uint8), cv2.DIST_L2, 5)
            d_arm_bone = np.minimum(
                _dist_point_to_seg(np.ogrid[:ph, :pw][1].astype(np.float32), np.ogrid[:ph, :pw][0].astype(np.float32), p_pts[2], p_pts.get(3, p_pts[2])),
                _dist_point_to_seg(np.ogrid[:ph, :pw][1].astype(np.float32), np.ogrid[:ph, :pw][0].astype(np.float32), p_pts[5], p_pts.get(6, p_pts[5])),
            )
            p_sh_wa = max(float(np.linalg.norm(p_pts[5] - p_pts[2])), 20.0)
            use_arm_skin = uncovered & ~use_neck & (d_arm_p < 42.0) & (d_arm_bone < 0.25 * p_sh_wa) & (d_arm_p * 1.2 < d_bg)

        unc_wall = uncovered & ~use_neck & ~use_arm_skin
        if np.any(unc_wall) and np.any(p_bg_pure):
            # Inpaint using ONLY ~p_bg_pure masked out so ONLY background wall propagates smoothly
            sw, sh = (max(128, pw // 2), max(128, ph // 2)) if min(ph, pw) > 360 else (pw, ph)
            p_small = cv2.resize(p_np, (sw, sh), interpolation=cv2.INTER_AREA) if (sw, sh) != (pw, ph) else p_np
            non_bg = (~p_bg_pure).astype(np.uint8) * 255
            e_small = cv2.resize(non_bg, (sw, sh), interpolation=cv2.INTER_NEAREST) if (sw, sh) != (pw, ph) else non_bg
            inp_small = cv2.inpaint(p_small, e_small, 7, cv2.INPAINT_TELEA)
            wall_inp = cv2.resize(inp_small, (pw, ph), interpolation=cv2.INTER_CUBIC) if (sw, sh) != (pw, ph) else inp_small
            base_np[unc_wall] = wall_inp[unc_wall]

        if np.any(use_arm_skin):
            arm_skin_pure = cv2.erode(p_arms_raw.astype(np.uint8), np.ones((3, 3), np.uint8), iterations=1) > 0
            if not np.any(arm_skin_pure):
                arm_skin_pure = p_arms_raw
            sw_a, sh_a = (max(128, pw // 2), max(128, ph // 2)) if min(ph, pw) > 360 else (pw, ph)
            pa_small = cv2.resize(p_np, (sw_a, sh_a), interpolation=cv2.INTER_AREA) if (sw_a, sh_a) != (pw, ph) else p_np
            non_arm = (~arm_skin_pure).astype(np.uint8) * 255
            ea_small = cv2.resize(non_arm, (sw_a, sh_a), interpolation=cv2.INTER_NEAREST) if (sw_a, sh_a) != (pw, ph) else non_arm
            arm_inp_s = cv2.inpaint(pa_small, ea_small, 7, cv2.INPAINT_TELEA)
            arm_inp = cv2.resize(arm_inp_s, (pw, ph), interpolation=cv2.INTER_CUBIC) if (sw_a, sh_a) != (pw, ph) else arm_inp_s
            base_np[use_arm_skin] = arm_inp[use_arm_skin]

        if np.any(use_neck):
            sw_n, sh_n = (max(128, pw // 2), max(128, ph // 2)) if min(ph, pw) > 360 else (pw, ph)
            pn_small = cv2.resize(p_np, (sw_n, sh_n), interpolation=cv2.INTER_AREA) if (sw_n, sh_n) != (pw, ph) else p_np
            non_neck = (~p_neck).astype(np.uint8) * 255
            en_small = cv2.resize(non_neck, (sw_n, sh_n), interpolation=cv2.INTER_NEAREST) if (sw_n, sh_n) != (pw, ph) else non_neck
            neck_inp_s = cv2.inpaint(pn_small, en_small, 7, cv2.INPAINT_TELEA)
            neck_inp = cv2.resize(neck_inp_s, (pw, ph), interpolation=cv2.INTER_CUBIC) if (sw_n, sh_n) != (pw, ph) else neck_inp_s
            base_np[use_neck] = neck_inp[use_neck]

        fill_blend = cv2.GaussianBlur(uncovered.astype(np.float32), (0, 0), sigmaX=1.6)[..., None]
        base_np = (base_np.astype(np.float32) * fill_blend + p_np.astype(np.float32) * (1.0 - fill_blend)).clip(0, 255).astype(np.uint8)

    # Synthesize natural skin-matched shaded limbs where shorter garments uncover coat sleeves or trousers
    if cov in ("upper", "full", "lower") and np.any(uncovered):
        ph_s, pw_s = p_np.shape[:2]
        yy_s, xx_s = np.ogrid[:ph_s, :pw_s]
        px_s, py_s = xx_s.astype(np.float32), yy_s.astype(np.float32)
        face_id_s = FASHN_LABELS_TO_IDS.get("face", -1)
        hands_id_s = FASHN_LABELS_TO_IDS.get("hands", -1)
        p_neck_s = (p_seg == neck_id) if (neck_id >= 0 and np.any(p_seg == neck_id)) else (p_seg == face_id_s)
        skin_ref = p_neck_s if np.any(p_neck_s) else ((p_seg == hands_id_s) if np.any(p_seg == hands_id_s) else (p_seg == face_id_s))

        if np.any(skin_ref):
            skin_rgb = np.median(p_np[skin_ref].astype(np.float32), axis=0)
            arms_id_s = FASHN_LABELS_TO_IDS.get("arms", -1)
            has_arms = (arms_id_s >= 0) and (int(np.sum(p_seg == arms_id_s)) >= 250)
            if not is_long_sleeve and cov in ("upper", "full") and not has_arms and all(k in p_pts for k in (2, 3, 4, 5, 6, 7)):
                p_sh_ws = max(float(np.linalg.norm(p_pts[5] - p_pts[2])), 20.0)
                d_arms_syn = np.minimum(
                    np.minimum(_dist_point_to_seg(px_s, py_s, p_pts[2], p_pts[3]), _dist_point_to_seg(px_s, py_s, p_pts[3], p_pts[4])),
                    np.minimum(_dist_point_to_seg(px_s, py_s, p_pts[5], p_pts[6]), _dist_point_to_seg(px_s, py_s, p_pts[6], p_pts[7])),
                )
                r_arm_s = 0.125 * p_sh_ws
                syn_arm_m = uncovered & (d_arms_syn <= r_arm_s) & ~fg_mask & ~preserve_mask
                if np.any(syn_arm_m):
                    shade = np.clip(1.03 - 0.18 * (d_arms_syn / max(r_arm_s, 1.0)) ** 2, 0.86, 1.04)[..., None]
                    arm_col = np.clip(skin_rgb[None, None, :] * shade, 0, 255)
                    sa = cv2.GaussianBlur(syn_arm_m.astype(np.float32), (0, 0), sigmaX=2.8)[..., None]
                    base_np = (arm_col * sa + base_np.astype(np.float32) * (1.0 - sa)).clip(0, 255).astype(np.uint8)

            legs_id_s = FASHN_LABELS_TO_IDS.get("legs", -1)
            has_legs = (legs_id_s >= 0) and (int(np.sum(p_seg == legs_id_s)) >= 400)
            if category == "bottoms" and not has_legs and all(k in p_pts for k in (9, 10, 12, 13)):
                p_hw_s = max(float(np.linalg.norm(p_pts[11] - p_pts[8])) if (8 in p_pts and 11 in p_pts) else 120.0, 40.0)
                d_legs_syn = np.minimum(
                    _dist_point_to_seg(px_s, py_s, p_pts[9], p_pts[10]),
                    _dist_point_to_seg(px_s, py_s, p_pts[12], p_pts[13]),
                )
                y_k_s = 0.5 * float(p_pts[9][1] + p_pts[12][1])
                y_a_s = max(y_k_s + 20.0, 0.5 * float(p_pts[10][1] + p_pts[13][1]))
                t_calf = np.clip((py_s - y_k_s) / (y_a_s - y_k_s), 0.0, 1.0)
                r_leg_s = (0.155 - 0.08 * t_calf) * p_hw_s
                syn_leg_m = uncovered & (d_legs_syn <= r_leg_s) & ~fg_mask & ~preserve_mask
                if np.any(syn_leg_m):
                    shade_l = np.clip(1.00 - 0.22 * (d_legs_syn / np.maximum(r_leg_s, 1.0)) ** 2, 0.80, 1.01)[..., None]
                    leg_col = np.clip(skin_rgb[None, None, :] * shade_l, 0, 255)
                    sl = cv2.GaussianBlur(syn_leg_m.astype(np.float32), (0, 0), sigmaX=2.2)[..., None]
                    base_np = (leg_col * sl + base_np.astype(np.float32) * (1.0 - sl)).clip(0, 255).astype(np.uint8)

    if diff_np is None:
        w_comp = _sharpen_and_tone_match(warped_g, p_np, fg_mask, p_mask)
        alpha = cv2.GaussianBlur(fg_mask.astype(np.float32), (0, 0), sigmaX=1.1)[..., None]
        comp = (w_comp * alpha + base_np.astype(np.float32) * (1.0 - alpha)).clip(0, 255).astype(np.uint8)
        return Image.fromarray(comp)

    # Full-precision GPU diffusion hybrid shading path
    diff_f = diff_np.astype(np.float32)
    m_f = warped_m.astype(np.float32)[..., None]
    w_f = warped_g.astype(np.float32)
    denom = np.maximum(cv2.GaussianBlur(m_f, (0, 0), sigmaX=14.0)[..., None], 1e-4)
    w_low = cv2.GaussianBlur(w_f * m_f, (0, 0), sigmaX=14.0) / denom
    w_high = w_f - w_low
    d_low = cv2.GaussianBlur(diff_f, (0, 0), sigmaX=14.0)
    hybrid_garment = np.clip(0.35 * d_low + 0.65 * w_low + w_high, 0, 255)

    diff_seg = hp_model.predict(diff_np.astype(np.uint8))
    comb_mask = ((warped_m | np.isin(diff_seg, idx) | p_mask) & ~preserve_mask).astype(np.float32)
    comb_alpha = cv2.GaussianBlur(comb_mask, (0, 0), sigmaX=2.0)[..., None]
    w_m_eroded = cv2.erode((warped_m & ~preserve_mask).astype(np.uint8), np.ones((5, 5), np.uint8), iterations=1).astype(np.float32)
    w_m_f = cv2.GaussianBlur(w_m_eroded, (0, 0), sigmaX=3.5)[..., None]
    fg = hybrid_garment * w_m_f + diff_f * (1.0 - w_m_f)
    comp = (fg * comb_alpha + base_np.astype(np.float32) * (1.0 - comb_alpha)).clip(0, 255).astype(np.uint8)
    return Image.fromarray(comp)


_ORIG_RUN_FAST_TRYON = server._run_fast_tryon
_ORIG_PREWARM = server.prewarm_models_background


def _clean_fast_tryon(job_id: str, person_img: Image.Image, garment_img: Image.Image, params: dict) -> list[Image.Image]:
    """Run clean HD pose-aligned garment synthesis in Fast mode on CPU (avoids INT8 CPU rainbow noise)."""
    import torch

    if torch.cuda.is_available():
        return _ORIG_RUN_FAST_TRYON(job_id, person_img, garment_img, params)

    category = params["category"]
    garment_photo_type = params["garment_photo_type"]
    num_samples = max(1, int(params.get("num_samples", 1)))

    with server._PIPELINE_LOCK:
        server._update_job(job_id, stage="Running DWPose & FashnHumanParser...")
        pose_model, hp_model = server.get_pose_and_hp()
        server._update_job(job_id, stage="Applying clean HD pose-warped garment transfer...", step=1)
        out_img = _enhanced_hd_garment_composite(
            pose_model,
            hp_model,
            person_img,
            garment_img,
            category,
            garment_photo_type,
            diff_np=None,
        )
    return [out_img.copy() for _ in range(num_samples)]


def _clean_prewarm():
    """Preload lightweight DWPose & FashnHumanParser (skip unused INT8 weights on CPU)."""
    import torch

    if torch.cuda.is_available():
        return _ORIG_PREWARM()
    if not server.get_backend_status()["ready_for_inference"]:
        server._FAST_PREWARM_STATUS = "waiting_weights"
        return
    try:
        server._FAST_PREWARM_STATUS = "loading"
        with server._PIPELINE_LOCK:
            server.get_pose_and_hp()
        server._FAST_PREWARM_STATUS = "ready"
        print("DWPose & FashnHumanParser pre-warmed and ready.", flush=True)
    except Exception as exc:
        server._FAST_PREWARM_STATUS = f"error: {exc}"
        print(f"Prewarm warning: {exc}", flush=True)


_ORIG_TRANSFER_PANTS_HD = server._transfer_pants_hd


def _clean_transfer_pants_hd(
    pose_model,
    hp_model,
    base_np: np.ndarray,
    orig_person_np: np.ndarray,
    p_seg: np.ndarray,
    bottom_garment_img: Image.Image,
    garment_photo_type: str = "model",
    p_pts: dict | None = None,
) -> np.ndarray:
    """Use articulated flat-lay trousers/jeans/skirt warp for flat-lay bottoms, else original LAB transfer."""
    if garment_photo_type != "flat-lay":
        return _ORIG_TRANSFER_PANTS_HD(
            pose_model, hp_model, base_np, orig_person_np, p_seg, bottom_garment_img, garment_photo_type, p_pts
        )
    out_pil = _enhanced_hd_garment_composite(
        pose_model,
        hp_model,
        Image.fromarray(base_np),
        bottom_garment_img,
        "bottoms",
        "flat-lay",
    )
    return np.array(out_pil)


# Install clean compositor overrides onto the imported FASHN VTON server module
server._apply_hd_garment_composite = _enhanced_hd_garment_composite
server._transfer_pants_hd = _clean_transfer_pants_hd
server._run_fast_tryon = _clean_fast_tryon
server.prewarm_models_background = _clean_prewarm

CATALOG_DIR = Path(__file__).resolve().parent / "vton_catalog"
HIDDEN_PHOTOS_FILE = Path(__file__).resolve().parent / "vton_hidden_photos.json"

STUDIO_CAD_CATALOG = [
    {"file": "garment_polo.jpg", "name": "Oatmeal Pique Polo (3D CAD)", "category": "tops", "photo_type": "model"},
    {"file": "garment_navy_polo.jpg", "name": "Navy & Ivory Polo (3D CAD)", "category": "tops", "photo_type": "model"},
    {"file": "garment_shirt.jpg", "name": "Tailored Oxford Shirt (3D CAD)", "category": "tops", "photo_type": "model"},
    {"file": "garment_varsity_jacket.jpg", "name": "Varsity Wool Bomber (3D CAD)", "category": "tops", "photo_type": "model"},
    {"file": "garment_jacket.jpg", "name": "Obsidian Leather Bomber (3D CAD)", "category": "tops", "photo_type": "model"},
    {"file": "garment_hoodie.jpg", "name": "Charcoal Fleece Hoodie (3D CAD)", "category": "tops", "photo_type": "model"},
    {"file": "garment_linen_kurta.png", "name": "Azure Linen Kurta (3D CAD)", "category": "tops", "photo_type": "model"},
    {"file": "garment_dress.jpg", "name": "Crimson Silk Dress (3D CAD)", "category": "one-pieces", "photo_type": "model"},
    {"file": "garment_skirt.jpg", "name": "Midnight Pleated Skirt (3D CAD)", "category": "bottoms", "photo_type": "model"},
]


def _load_hidden_photos() -> set[str]:
    if not HIDDEN_PHOTOS_FILE.is_file():
        return set()
    try:
        import json as _json
        data = _json.loads(HIDDEN_PHOTOS_FILE.read_text(encoding="utf-8"))
        return set(str(x) for x in data if isinstance(x, str))
    except Exception:
        return set()


def _save_hidden_photos(hidden: set[str]) -> None:
    import json as _json
    HIDDEN_PHOTOS_FILE.write_text(_json.dumps(sorted(hidden), indent=2), encoding="utf-8")

_ORIG_RESOLVE_IMAGE_REF = server.resolve_image_ref
_ORIG_LIST_IMAGES_DATA = server.list_images_data


def _resolve_with_catalog(ref: str) -> Path:
    """Resolve studio 3D-CAD catalog references alongside built-in examples, uploads, and outputs."""
    if not ref or ".." in ref:
        raise ValueError("Invalid image reference.")
    cleaned = ref.lstrip("/")
    if cleaned.startswith("catalog/"):
        rel = cleaned[len("catalog/"):]
        if "/" in rel or "\\" in rel:
            raise ValueError("Invalid catalog path.")
        p = (CATALOG_DIR / rel).resolve()
        allowed = CATALOG_DIR.resolve()
        if allowed not in p.parents or not p.is_file():
            raise FileNotFoundError(f"Catalog garment not found: {ref}")
        return p
    return _ORIG_RESOLVE_IMAGE_REF(ref)


def _list_with_catalog() -> dict:
    """Include realistic studio flat-lay garments matching the 3D CAD catalog in /api/data."""
    data = _ORIG_LIST_IMAGES_DATA()
    catalog_items = []
    if CATALOG_DIR.is_dir():
        for entry in STUDIO_CAD_CATALOG:
            fpath = CATALOG_DIR / entry["file"]
            if not fpath.is_file():
                continue
            try:
                with Image.open(fpath) as im:
                    w, h = im.size
            except Exception:
                w, h = 0, 0
            catalog_items.append({
                "id": f"catalog/{entry['file']}",
                "url": f"/catalog/{entry['file']}",
                "name": entry["name"],
                "width": w,
                "height": h,
                "role": "garment",
                "category": entry["category"],
                "photo_type": entry.get("photo_type", "model"),
                "size_bytes": fpath.stat().st_size,
            })
    orig_examples = data.get("examples") or []
    person_examples = [x for x in orig_examples if x.get("role") == "person"]
    other_examples = [x for x in orig_examples if x.get("role") != "person"]
    hidden = _load_hidden_photos()
    data["examples"] = [x for x in (person_examples + catalog_items + other_examples) if x.get("id") not in hidden]
    data["uploads"] = [x for x in (data.get("uploads") or []) if x.get("id") not in hidden]
    data["outputs"] = [x for x in (data.get("outputs") or []) if x.get("id") not in hidden and x.get("url") not in hidden]
    data["hidden_count"] = len(hidden)
    return data


server.resolve_image_ref = _resolve_with_catalog
server.list_images_data = _list_with_catalog


class CorsStudioHandler(server.StudioHandler):
    """Add CORS headers, preflight support, and /catalog serving so Web and Android share this backend."""

    def do_GET(self):
        path_only = self.path.split("?", 1)[0]
        if path_only.startswith("/catalog/"):
            rel_name = path_only[len("/catalog/"):]
            if "/" in rel_name or "\\" in rel_name or ".." in rel_name:
                return self.send_error(403, "Forbidden")
            target = CATALOG_DIR / rel_name
            if not target.is_file():
                return self.send_error(404, "Not Found")
            ctype, _ = mimetypes.guess_type(str(target))
            payload = target.read_bytes()
            self.send_response(200)
            self.send_header("Content-Type", ctype or "image/jpeg")
            self.send_header("Content-Length", str(len(payload)))
            self.end_headers()
            self.wfile.write(payload)
            return
        return super().do_GET()

    def do_POST(self):
        path_only = self.path.split("?", 1)[0]
        if path_only == "/api/delete-image":
            try:
                body = self._read_json()
                ref = str(body.get("id") or body.get("url") or "").strip().lstrip("/")
                if not ref or ".." in ref:
                    raise ValueError("Invalid image id.")
                deleted_disk = False
                for prefix, base_dir in (("uploads/", server.UPLOADS_DIR), ("outputs/", server.OUTPUTS_DIR)):
                    if ref.startswith(prefix):
                        rel = ref[len(prefix):]
                        if "/" in rel or "\\" in rel:
                            raise ValueError("Invalid relative path.")
                        target = (base_dir / rel).resolve()
                        if base_dir.resolve() in target.parents and target.is_file():
                            target.unlink()
                            deleted_disk = True
                        break
                if not deleted_disk:
                    hidden = _load_hidden_photos()
                    hidden.add(ref)
                    _save_hidden_photos(hidden)
                return self._send_json(200, {"ok": True, "deleted": ref, "disk": deleted_disk})
            except Exception as exc:
                return self._send_json(400, {"ok": False, "error": str(exc)})
        if path_only == "/api/restore-photos":
            _save_hidden_photos(set())
            return self._send_json(200, {"ok": True})
        return super().do_POST()

    def end_headers(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS")
        self.send_header(
            "Access-Control-Allow-Headers",
            "Content-Type, Authorization, X-User-Id, X-User-Email",
        )
        super().end_headers()

    def do_OPTIONS(self):
        self.send_response(204)
        self.end_headers()


host = os.environ.get("VTON_HOST", "0.0.0.0")
port = int(os.environ.get("VTON_PORT", "8766"))
server.PORT = port

if __name__ == "__main__":
    threading.Thread(target=server.prewarm_models_background, daemon=True).start()
    handler = functools.partial(CorsStudioHandler, directory=str(server.WEB_DIR))
    with server.ThreadingHTTPServer((host, port), handler) as httpd:
        print(f"Serving FASHN VTON v1.5 Try-On Studio at http://{host}:{port}", flush=True)
        httpd.serve_forever()
