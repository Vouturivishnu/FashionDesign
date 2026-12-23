"""Bounded piecewise-affine triangle-mesh garment warper & studio relighting compositor."""
from __future__ import annotations

import cv2
import numpy as np


def _largest_component(mask: np.ndarray) -> np.ndarray:
    """Keep only the largest 8-connected foreground component to eliminate stray specks."""
    n_lbl, labels, stats, _ = cv2.connectedComponentsWithStats(mask.astype(np.uint8), connectivity=8)
    if n_lbl <= 1:
        return mask
    areas = stats[1:, cv2.CC_STAT_AREA]
    return labels == (1 + int(np.argmax(areas)))


def extract_flatlay_mask(g_np: np.ndarray) -> np.ndarray:
    """Extract clean foreground mask for flat-lay/3D garments without white fringe or shadow bridging."""
    h, w = g_np.shape[:2]
    border = np.concatenate([g_np[0, :], g_np[-1, :], g_np[:, 0], g_np[:, -1]], axis=0)
    g_lab = cv2.cvtColor(g_np, cv2.COLOR_RGB2LAB).astype(np.float32)
    b_lab = cv2.cvtColor(border[None, :, :], cv2.COLOR_RGB2LAB).astype(np.float32)[0]
    b_med = np.median(b_lab, axis=0)

    lab_dist = np.linalg.norm(g_lab - b_med, axis=-1)
    chroma = np.hypot(g_lab[..., 1] - 128.0, g_lab[..., 2] - 128.0)
    l_ch = g_lab[..., 0]

    # Gradient barrier stops neutral-gray shadow flood-fill dead at crisp garment seams (keeps white collars intact!)
    gx_grad = cv2.Sobel(l_ch, cv2.CV_32F, 1, 0, ksize=3)
    gy_grad = cv2.Sobel(l_ch, cv2.CV_32F, 0, 1, ksize=3)
    grad_mag = np.hypot(gx_grad, gy_grad)

    # Flood-fill pure off-white backdrop unconditionally (lab_dist < 16) plus smooth gray studio shadows (grad_mag < 32)
    bg_cand = (lab_dist < 16.0) | ((lab_dist < 58.0) & (chroma < 5.5) & (l_ch > 175.0) & (grad_mag < 32.0))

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

    fg_u8 = fg.astype(np.uint8)
    fg_closed = cv2.morphologyEx(fg_u8, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8)) > 0
    fg_main = _largest_component(fg_closed)
    # Trim 3px outer studio AA/shadow fringe (and drop any residual bright neutral white fringe on colored garments)
    fg_clean = cv2.erode(fg_main.astype(np.uint8), np.ones((7, 7), np.uint8), iterations=1) > 0
    med_chroma = float(np.median(chroma[fg_main])) if np.any(fg_main) else 0.0
    med_l = float(np.median(l_ch[fg_main])) if np.any(fg_main) else 128.0
    if med_l < 195.0 or med_chroma > 8.0:
        # Colored/dark garment (e.g. jeans, khaki trousers, navy polo, hoodie): strip any trapped neutral bright studio edge
        outer_ring = fg_main & ~(cv2.erode(fg_main.astype(np.uint8), np.ones((11, 11), np.uint8), iterations=1) > 0)
        fg_clean = fg_clean & ~(outer_ring & (l_ch > 192.0) & (chroma < 6.0))
    return fg_clean if int(fg_clean.sum()) > 100 else fg_main


def _prepare_fringe_free_src(garment_np: np.ndarray, mask: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Erode mask slightly and fill an outer bleed ring with pure inner fabric pixels."""
    core = cv2.erode(mask.astype(np.uint8), np.ones((3, 3), np.uint8), iterations=1) > 0
    if int(core.sum()) < 40:
        core = mask
    g_src = garment_np.copy()
    dil = cv2.dilate(core.astype(np.uint8), np.ones((9, 9), np.uint8), iterations=1) > 0
    ring = dil & ~core
    if np.any(ring):
        inv = (~core).astype(np.uint8)
        _, lbl = cv2.distanceTransformWithLabels(inv, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
        ys, xs = np.where(core)
        g_src[ring] = garment_np[ys[lbl[ring] - 1], xs[lbl[ring] - 1]]
    return g_src, core


def _warp_triangle_mesh(
    g_src: np.ndarray,
    part_mask: np.ndarray,
    src_pts: list[np.ndarray] | np.ndarray,
    dst_pts: list[np.ndarray] | np.ndarray,
    triangles: list[tuple[int, int, int]],
    out_hw: tuple[int, int],
) -> tuple[np.ndarray, np.ndarray]:
    """Render a bounded piecewise-affine triangle mesh (zero extrapolation wings, zero folds)."""
    ph, pw = out_hw
    gh, gw = g_src.shape[:2]
    out_g = np.zeros((ph, pw, 3), dtype=np.uint8)
    out_m = np.zeros((ph, pw), dtype=bool)
    mask_u8 = (part_mask.astype(np.uint8)) * 255

    src_arr = np.asarray(src_pts, dtype=np.float32)
    dst_arr = np.asarray(dst_pts, dtype=np.float32)

    for i0, i1, i2 in triangles:
        s_tri = np.array([src_arr[i0], src_arr[i1], src_arr[i2]], dtype=np.float32)
        d_tri = np.array([dst_arr[i0], dst_arr[i1], dst_arr[i2]], dtype=np.float32)

        # Skip degenerate triangles
        if abs(np.cross(s_tri[1] - s_tri[0], s_tri[2] - s_tri[0])) < 4.0:
            continue
        if abs(np.cross(d_tri[1] - d_tri[0], d_tri[2] - d_tri[0])) < 4.0:
            continue

        sx, sy, sw, sh = cv2.boundingRect(s_tri)
        dx, dy, dw, dh = cv2.boundingRect(d_tri)

        sx0 = max(0, sx)
        sy0 = max(0, sy)
        sx1 = min(gw, sx + sw)
        sy1 = min(gh, sy + sh)
        dx0 = max(0, dx)
        dy0 = max(0, dy)
        dx1 = min(pw, dx + dw)
        dy1 = min(ph, dy + dh)
        if sx1 <= sx0 or sy1 <= sy0 or dx1 <= dx0 or dy1 <= dy0:
            continue

        s_loc = s_tri - np.array([sx0, sy0], dtype=np.float32)
        d_loc = d_tri - np.array([dx0, dy0], dtype=np.float32)
        mat = cv2.getAffineTransform(s_loc, d_loc)

        rw, rh = dx1 - dx0, dy1 - dy0
        patch_g = cv2.warpAffine(
            g_src[sy0:sy1, sx0:sx1],
            mat,
            (rw, rh),
            flags=cv2.INTER_CUBIC,
            borderMode=cv2.BORDER_REPLICATE,
        )
        patch_m = cv2.warpAffine(
            mask_u8[sy0:sy1, sx0:sx1],
            mat,
            (rw, rh),
            flags=cv2.INTER_LINEAR,
            borderMode=cv2.BORDER_CONSTANT,
            borderValue=0,
        )

        tri_mask = np.zeros((rh, rw), dtype=np.uint8)
        cv2.fillConvexPoly(tri_mask, np.round(d_loc).astype(np.int32), 255, lineType=cv2.LINE_8)
        # Dilate 1px on shared triangle boundaries so adjacent affine patches overlap cleanly with zero dotted seams
        tri_mask = cv2.dilate(tri_mask, np.ones((3, 3), np.uint8), iterations=1)
        valid = (tri_mask > 0) & (patch_m > 80)
        if not np.any(valid):
            continue

        roi_g = out_g[dy0:dy1, dx0:dx1]
        roi_m = out_m[dy0:dy1, dx0:dx1]
        roi_g[valid] = patch_g[valid]
        roi_m[valid] = True

    return out_g, out_m


def _unit_perp(vec: np.ndarray) -> np.ndarray:
    n = float(np.linalg.norm(vec))
    if n < 1e-5:
        return np.array([1.0, 0.0], dtype=np.float32)
    u = vec / n
    return np.array([-u[1], u[0]], dtype=np.float32)


def _complete_person_anchors(
    p_pts: dict[int, np.ndarray],
    p_mask: np.ndarray,
    ph: int,
    pw: int,
) -> dict[int, np.ndarray]:
    """Ensure reliable shoulder, neck, elbow, wrist, hip, knee, ankle anchors from DWPose + mask."""
    pts = {k: v.astype(np.float32).copy() for k, v in p_pts.items()}
    ys, xs = np.where(p_mask)

    if 2 not in pts or 5 not in pts:
        if len(xs) > 0:
            x0, x1 = float(xs.min()), float(xs.max())
            y0, y1 = float(ys.min()), float(ys.max())
            cx = 0.5 * (x0 + x1)
            w = max(x1 - x0, pw * 0.25)
            pts.setdefault(2, np.array([cx - 0.34 * w, y0 + 0.14 * (y1 - y0)], dtype=np.float32))
            pts.setdefault(5, np.array([cx + 0.34 * w, y0 + 0.14 * (y1 - y0)], dtype=np.float32))
        else:
            pts.setdefault(2, np.array([pw * 0.34, ph * 0.28], dtype=np.float32))
            pts.setdefault(5, np.array([pw * 0.66, ph * 0.28], dtype=np.float32))

    r_sh, l_sh = pts[2], pts[5]
    sh_vec = l_sh - r_sh
    sh_w = max(float(np.linalg.norm(sh_vec)), pw * 0.14)
    down = np.array([-sh_vec[1], sh_vec[0]], dtype=np.float32)
    if down[1] < 0:
        down = -down
    down /= max(float(np.linalg.norm(down)), 1e-5)
    sh_mid = 0.5 * (r_sh + l_sh)

    if 1 not in pts:
        pts[1] = sh_mid - down * (0.10 * sh_w)

    if 8 not in pts or 11 not in pts:
        torso_h = 1.48 * sh_w
        if len(ys) > 0:
            mask_h = float(ys.max()) - float(sh_mid[1])
            if 0.85 * sh_w < mask_h < 2.15 * sh_w:
                torso_h = mask_h
        hip_mid = sh_mid + down * torso_h
        hip_half = 0.42 * sh_vec
        pts.setdefault(8, hip_mid - hip_half)
        pts.setdefault(11, hip_mid + hip_half)

    r_side = (r_sh - sh_mid) / max(float(np.linalg.norm(r_sh - sh_mid)), 1.0)
    l_side = (l_sh - sh_mid) / max(float(np.linalg.norm(l_sh - sh_mid)), 1.0)
    if 3 not in pts:
        pts[3] = r_sh + down * (0.72 * sh_w) + r_side * (0.16 * sh_w)
    if 4 not in pts:
        pts[4] = pts[3] + (pts[3] - r_sh) * 0.92
    if 6 not in pts:
        pts[6] = l_sh + down * (0.72 * sh_w) + l_side * (0.16 * sh_w)
    if 7 not in pts:
        pts[7] = pts[6] + (pts[6] - l_sh) * 0.92

    return pts


def _span_at_row(row_mask: np.ndarray, cx: int) -> tuple[int, int] | None:
    w = len(row_mask)
    if not row_mask[cx]:
        xs = np.where(row_mask)[0]
        if len(xs) == 0:
            return None
        cx = int(xs[np.argmin(np.abs(xs - cx))])
    lx = cx
    while lx > 0 and (row_mask[lx - 1] or (lx > 1 and row_mask[lx - 2])):
        lx -= 1
    rx = cx
    while rx < w - 1 and (row_mask[rx + 1] or (rx < w - 2 and row_mask[rx + 2])):
        rx += 1
    return lx, rx


def _component_touching_region(mask: np.ndarray, seed_region: np.ndarray) -> np.ndarray:
    if not np.any(mask):
        return mask
    n_lbl, labels = cv2.connectedComponents(mask.astype(np.uint8), connectivity=8)
    if n_lbl <= 1:
        return mask
    hit = set(np.unique(labels[mask & seed_region])) - {0}
    if not hit:
        return _largest_component(mask)
    return np.isin(labels, list(hit))


def _analyze_flatlay_top(g_mask: np.ndarray) -> dict:
    """Decompose flat-lay top/jacket/hoodie mask cleanly into torso + left/right sleeves."""
    ys, xs = np.where(g_mask)
    gx0, gx1 = int(xs.min()), int(xs.max())
    gy0, gy1 = int(ys.min()), int(ys.max())
    gh, gw = max(1, gy1 - gy0), max(1, gx1 - gx0)

    upper_rows = (ys >= gy0 + int(0.30 * gh)) & (ys <= gy0 + int(0.58 * gh))
    g_cx = int(round(float(np.median(xs[upper_rows])))) if np.any(upper_rows) else (gx0 + gx1) // 2

    cand_spans = []
    for frac in np.linspace(0.54, 0.88, 15):
        ry = min(gy1, gy0 + int(round(frac * gh)))
        sp = _span_at_row(g_mask[ry], g_cx)
        if sp is not None:
            sw = sp[1] - sp[0]
            if 0.22 * gw <= sw <= 0.72 * gw:
                cand_spans.append((sw, sp[0], sp[1]))

    if cand_spans:
        cand_spans.sort(key=lambda t: t[0])
        keep = cand_spans[: max(1, len(cand_spans) // 2)]
        tx0 = int(round(float(np.median([t[1] for t in keep]))))
        tx1 = int(round(float(np.median([t[2] for t in keep]))))
    else:
        tx0 = int(round(g_cx - 0.26 * gw))
        tx1 = int(round(g_cx + 0.26 * gw))

    tx0 = max(gx0, min(tx0, g_cx - int(0.18 * gw)))
    tx1 = min(gx1, max(tx1, g_cx + int(0.18 * gw)))
    torso_w = max(20, tx1 - tx0)

    def _col_top(c0: int, c1: int) -> int:
        sub = g_mask[gy0 : gy1 + 1, max(0, c0) : min(g_mask.shape[1], c1 + 1)]
        ys_sub, _ = np.where(sub)
        return gy0 + int(np.percentile(ys_sub, 2)) if len(ys_sub) > 0 else gy0 + int(0.08 * gh)

    sh_y_l = _col_top(tx0, tx0 + max(6, torso_w // 10))
    sh_y_r = _col_top(tx1 - max(6, torso_w // 10), tx1)
    sh_y_avg = int(round(0.5 * (sh_y_l + sh_y_r)))
    if abs(sh_y_l - sh_y_r) > 0.08 * gh:
        sh_y_l = sh_y_r = max(sh_y_l, sh_y_r) if min(sh_y_l, sh_y_r) < gy0 + 0.05 * gh else sh_y_avg

    center_band = g_mask[gy0 : gy1 + 1, max(0, g_cx - 6) : min(g_mask.shape[1], g_cx + 7)]
    c_ys, _ = np.where(center_band)
    first_center_y = gy0 + int(c_ys.min()) if len(c_ys) > 0 else sh_y_avg
    is_hood = (sh_y_avg - first_center_y) > 0.11 * gh
    neck_y = sh_y_avg + int(0.04 * (gy1 - sh_y_avg)) if is_hood else max(first_center_y, sh_y_avg - int(0.04 * gh))

    torso_h = max(30, gy1 - neck_y)

    def _find_armpit(edge_x: int, step_sign: int, sh_y: int) -> int:
        probe_x = int(np.clip(edge_x + step_sign * max(5, torso_w // 16), 0, g_mask.shape[1] - 1))
        start_y = min(gy1, sh_y + int(0.14 * torso_h))
        end_y = min(gy1, sh_y + int(0.46 * torso_h))
        for ry in range(start_y, end_y):
            if not np.any(g_mask[ry : min(gy1 + 1, ry + 8), probe_x]):
                return ry
        return sh_y + int(0.32 * torso_h)

    armpit_y_l = _find_armpit(tx0, -1, sh_y_l)
    armpit_y_r = _find_armpit(tx1, +1, sh_y_r)
    if abs(armpit_y_l - armpit_y_r) > 0.07 * torso_h:
        armpit_y_l = armpit_y_r = max(armpit_y_l, armpit_y_r)

    h_img, w_img = g_mask.shape
    yy, xx = np.ogrid[:h_img, :w_img]
    y_norm_l = np.clip((yy - sh_y_l) / max(armpit_y_l - sh_y_l, 1.0), 0.0, 1.0)
    y_norm_r = np.clip((yy - sh_y_r) / max(armpit_y_r - sh_y_r, 1.0), 0.0, 1.0)
    # Above armpit: curved armhole seam; below armpit: walk outward from tx0/tx1 into background gap so zero torso rib leaks into sleeves
    cut_l_col = np.full(h_img, float(tx0), dtype=np.float32)
    cut_r_col = np.full(h_img, float(tx1), dtype=np.float32)
    max_swell = max(8, int(0.16 * torso_w))
    for ry in range(int(armpit_y_l), min(h_img, gy1 + 1)):
        lx = tx0
        limit_l = max(gx0, tx0 - max_swell)
        while lx > limit_l and g_mask[ry, lx - 1]:
            lx -= 1
        cut_l_col[ry] = float(lx - 1)
    for ry in range(int(armpit_y_r), min(h_img, gy1 + 1)):
        rx = tx1
        limit_r = min(gx1, tx1 + max_swell)
        while rx < limit_r and g_mask[ry, rx + 1]:
            rx += 1
        cut_r_col[ry] = float(rx + 1)

    cut_l = np.where(
        yy <= armpit_y_l,
        tx0 + 0.06 * torso_w * y_norm_l,
        cut_l_col[:, None],
    )
    cut_r = np.where(
        yy <= armpit_y_r,
        tx1 - 0.06 * torso_w * y_norm_r,
        cut_r_col[:, None],
    )

    overlap = max(4.0, 0.02 * torso_w)
    torso_mask = g_mask & (xx >= cut_l - overlap) & (xx <= cut_r + overlap)
    if is_hood:
        torso_mask = torso_mask & (yy >= max(gy0, sh_y_avg - int(0.22 * torso_h)))
    torso_mask = _largest_component(torso_mask)

    raw_sr = g_mask & (xx < cut_l)
    raw_sl = g_mask & (xx > cut_r)
    seed_r = (yy >= sh_y_l - 10) & (yy <= armpit_y_l + 10) & (xx >= tx0 - int(0.15 * torso_w)) & (xx <= tx0 + 8)
    seed_l = (yy >= sh_y_r - 10) & (yy <= armpit_y_r + 10) & (xx >= tx1 - 8) & (xx <= tx1 + int(0.15 * torso_w))
    sleeve_r_mask = _component_touching_region(raw_sr, seed_r)
    sleeve_l_mask = _component_touching_region(raw_sl, seed_l)

    return {
        "g_cx": float(g_cx),
        "tx0": float(tx0),
        "tx1": float(tx1),
        "torso_w": float(torso_w),
        "torso_h": float(torso_h),
        "sh_y_l": float(sh_y_l),
        "sh_y_r": float(sh_y_r),
        "neck_y": float(neck_y),
        "gy0": float(gy0),
        "armpit_y_l": float(armpit_y_l),
        "armpit_y_r": float(armpit_y_r),
        "gy_hem": float(gy1),
        "is_hood": is_hood,
        "torso_mask": torso_mask,
        "sleeve_r_mask": sleeve_r_mask,
        "sleeve_l_mask": sleeve_l_mask,
    }


def _build_sleeve_mesh(
    sleeve_mask: np.ndarray,
    sh_root: np.ndarray,
    armpit_pt: np.ndarray,
    p_sh_top: np.ndarray,
    p_armpit: np.ndarray,
    p_sh: np.ndarray,
    p_elbow: np.ndarray,
    p_wrist: np.ndarray,
    outward_dir: np.ndarray,
    down_dir: np.ndarray,
    torso_h: float,
    p_sh_w: float,
) -> tuple[list[np.ndarray], list[np.ndarray], bool]:
    """Build bounded 8-vertex / 6-triangle sleeve mesh (shoulder->bicep->elbow->cuff) with zero bicep gaps."""
    if int(sleeve_mask.sum()) < 80:
        return [], [], False

    ys, xs = np.where(sleeve_mask)
    pts_xy = np.stack([xs, ys], axis=1).astype(np.float32)
    s_origin = 0.5 * (sh_root + armpit_pt)
    dists = np.linalg.norm(pts_xy - s_origin[None, :], axis=1)
    max_d = float(dists.max())
    if max_d < 12.0:
        return [], [], False

    is_long = (max_d / max(torso_h, 1.0)) > 0.54
    far_pts = pts_xy[dists >= 0.88 * max_d]
    cuff_center = far_pts.mean(axis=0).astype(np.float32)

    s_axis = cuff_center - s_origin
    s_len = max(float(np.linalg.norm(s_axis)), 1.0)
    s_dir = s_axis / s_len
    s_perp = _unit_perp(s_dir)
    if float(np.dot(sh_root - s_origin, s_perp)) < 0:
        s_perp = -s_perp

    rel = pts_xy - s_origin[None, :]
    t_proj = rel @ s_dir
    w_proj = rel @ s_perp

    def _section_min_max(t_frac: float, default_r: float) -> tuple[np.ndarray, np.ndarray]:
        t_val = t_frac * s_len
        band = np.abs(t_proj - t_val) <= max(10.0, 0.12 * s_len)
        base_c = s_origin + t_val * s_dir
        if np.sum(band) < 6:
            return base_c + default_r * s_perp, base_c - default_r * s_perp
        w_hi = float(np.percentile(w_proj[band], 99)) + 3.0
        w_lo = float(np.percentile(w_proj[band], 1)) - 3.0
        return base_c + w_hi * s_perp, base_c + w_lo * s_perp

    t_armp = float(np.dot(armpit_pt - s_origin, s_dir)) / s_len
    t_sh = float(np.dot(sh_root - s_origin, s_dir)) / s_len
    t_root_max = max(t_armp, t_sh, 0.05)

    root_r = max(10.0, 0.50 * float(np.linalg.norm(sh_root - armpit_pt)))
    if is_long:
        t_bi = min(0.55, max(0.36, t_root_max + 0.16))
        t_mid = min(0.78, max(0.60, t_bi + 0.22))
        b_out, b_in = _section_min_max(t_bi, root_r * 0.90)
        m_out, m_in = _section_min_max(t_mid, root_r * 0.80)
        c_out, c_in = _section_min_max(0.98, root_r * 0.66)
    else:
        t_bi = min(0.62, max(0.42, t_root_max + 0.18))
        t_mid = min(0.84, max(0.68, t_bi + 0.20))
        b_out, b_in = _section_min_max(t_bi, root_r * 0.92)
        m_out, m_in = _section_min_max(t_mid, root_r * 0.84)
        c_out, c_in = _section_min_max(0.98, root_r * 0.76)
    c_out = c_out + s_dir * 6.0
    c_in = c_in + s_dir * 6.0

    src_pts = [sh_root, armpit_pt, b_out, b_in, m_out, m_in, c_out, c_in]

    u_upper = p_elbow - p_sh
    u_fore = p_wrist - p_elbow
    upper_len = max(float(np.linalg.norm(u_upper)), 12.0)
    fore_len = max(float(np.linalg.norm(u_fore)), 12.0)

    ref_out = outward_dir * 0.72 - down_dir * 0.68
    p_perp_up = _unit_perp(u_upper)
    if float(np.dot(p_perp_up, ref_out)) < 0:
        p_perp_up = -p_perp_up
    p_perp_fore = _unit_perp(u_fore)
    if float(np.dot(p_perp_fore, p_perp_up)) < 0:
        p_perp_fore = -p_perp_fore

    p_r_bi = max(14.0, 0.26 * p_sh_w)
    p_r_mid = max(13.0, 0.23 * p_sh_w)
    p_r_cuff = max(10.5, 0.17 * p_sh_w)

    if is_long:
        p_arm_c = 0.5 * (p_sh_top + p_armpit)
        p_bi_c = p_arm_c + (p_elbow - p_arm_c) * 0.48
        p_mid_c = p_elbow
        p_mid_perp = p_perp_up + p_perp_fore
        mn = float(np.linalg.norm(p_mid_perp))
        p_mid_perp = p_mid_perp / mn if mn > 1e-4 else p_perp_up
        p_cuff_c = p_elbow + (u_fore / fore_len) * (0.94 * fore_len)
        dst_pts = [
            p_sh_top,
            p_armpit,
            p_bi_c + p_r_bi * p_perp_up,
            p_bi_c - p_r_bi * p_perp_up,
            p_mid_c + p_r_mid * p_mid_perp,
            p_mid_c - p_r_mid * p_mid_perp,
            p_cuff_c + p_r_cuff * p_perp_fore,
            p_cuff_c - p_r_cuff * p_perp_fore,
        ]
    else:
        reach = float(np.clip((s_len / max(0.45 * torso_h, 1.0)) * 0.56, 0.36, 0.62))
        p_sh_c = 0.5 * (p_sh_top + p_armpit)
        p_bi_c = p_sh_c + (u_upper / upper_len) * (0.42 * reach * upper_len)
        p_mid_c = p_sh_c + (u_upper / upper_len) * (0.72 * reach * upper_len)
        p_cuff_c = p_sh_c + (u_upper / upper_len) * (reach * upper_len)
        dst_pts = [
            p_sh_top,
            p_armpit,
            p_bi_c + p_r_bi * p_perp_up,
            p_bi_c - p_r_bi * p_perp_up,
            p_mid_c + p_r_mid * p_perp_up,
            p_mid_c - p_r_mid * p_perp_up,
            p_cuff_c + p_r_cuff * p_perp_up,
            p_cuff_c - p_r_cuff * p_perp_up,
        ]

    return src_pts, dst_pts, is_long


def warp_flatlay_top(
    p_np: np.ndarray,
    g_np: np.ndarray,
    g_mask: np.ndarray,
    p_pts_raw: dict[int, np.ndarray],
    p_mask: np.ndarray,
) -> tuple[np.ndarray, np.ndarray, bool]:
    """Warp a flat-lay top/polo/shirt/hoodie/jacket onto the person via bounded watertight triangles."""
    ph, pw = p_np.shape[:2]
    info = _analyze_flatlay_top(g_mask)
    pts = _complete_person_anchors(p_pts_raw, p_mask, ph, pw)
    g_src, core_mask = _prepare_fringe_free_src(g_np, g_mask)
    torso_core = info["torso_mask"] & core_mask

    r_sh, l_sh, neck = pts[2], pts[5], pts[1]
    r_hip, l_hip = pts[8], pts[11]
    sh_vec = l_sh - r_sh
    sh_w = max(float(np.linalg.norm(sh_vec)), pw * 0.14)
    sh_dir = sh_vec / sh_w
    down = np.array([-sh_dir[1], sh_dir[0]], dtype=np.float32)
    if down[1] < 0:
        down = -down

    g_cx = info["g_cx"]
    tx0, tx1 = info["tx0"], info["tx1"]
    tw = info["torso_w"]
    th = info["torso_h"]
    y_armp = 0.5 * (info["armpit_y_l"] + info["armpit_y_r"])
    y_waist = info["neck_y"] + 0.56 * th
    y_col_top = max(0.0, info["gy0"] - 4.0)

    # 15 Torso + collar vertices (14 = top-center collar back so center collar/placket never leaves a V-hole!)
    src_t = [
        np.array([g_cx, info["neck_y"]], dtype=np.float32),          # 0 neck_C
        np.array([g_cx, y_armp], dtype=np.float32),                  # 1 chest_C
        np.array([g_cx, y_waist], dtype=np.float32),                 # 2 waist_C
        np.array([g_cx, info["gy_hem"] + 4.0], dtype=np.float32),    # 3 hem_C
        np.array([tx0 - 4.0, info["sh_y_l"] - 4.0], dtype=np.float32),  # 4 sh_R
        np.array([tx0 - 4.0, info["armpit_y_l"]], dtype=np.float32),    # 5 armp_R
        np.array([tx0 - 6.0, y_waist], dtype=np.float32),               # 6 waist_R
        np.array([tx0 - 6.0, info["gy_hem"] + 4.0], dtype=np.float32),  # 7 hem_R
        np.array([tx1 + 4.0, info["sh_y_r"] - 4.0], dtype=np.float32),  # 8 sh_L
        np.array([tx1 + 4.0, info["armpit_y_r"]], dtype=np.float32),    # 9 armp_L
        np.array([tx1 + 6.0, y_waist], dtype=np.float32),               # 10 waist_L
        np.array([tx1 + 6.0, info["gy_hem"] + 4.0], dtype=np.float32),  # 11 hem_L
        np.array([g_cx - 0.26 * tw, y_col_top], dtype=np.float32),      # 12 col_R
        np.array([g_cx + 0.26 * tw, y_col_top], dtype=np.float32),      # 13 col_L
        np.array([g_cx, y_col_top], dtype=np.float32),                  # 14 col_top_C
    ]

    p_r_sh = r_sh - sh_dir * (0.16 * sh_w) - down * (0.12 * sh_w)
    p_l_sh = l_sh + sh_dir * (0.16 * sh_w) - down * (0.12 * sh_w)
    p_neck = neck + down * (0.04 * sh_w)
    p_col_r = neck - sh_dir * (0.20 * sh_w) - down * (0.15 * sh_w)
    p_col_l = neck + sh_dir * (0.20 * sh_w) - down * (0.15 * sh_w)
    p_col_c = neck - down * (0.13 * sh_w)

    hip_mid = 0.5 * (r_hip + l_hip)
    sh_mid = 0.5 * (r_sh + l_sh)
    p_spine = hip_mid - sh_mid
    p_torso_len = max(float(np.linalg.norm(p_spine)), sh_w * 1.15)
    g_ratio = th / max(tw, 1.0)
    target_len = float(np.clip(sh_w * g_ratio * 1.05, 0.94 * p_torso_len, 1.12 * p_torso_len))
    spine_dir = p_spine / p_torso_len

    p_chest_c = sh_mid + spine_dir * (0.30 * target_len)
    p_waist_c = sh_mid + spine_dir * (0.58 * target_len)
    p_hem_c = sh_mid + spine_dir * target_len

    hip_w = max(float(np.linalg.norm(l_hip - r_hip)), 0.78 * sh_w)
    hem_dir = (l_hip - r_hip) / max(float(np.linalg.norm(l_hip - r_hip)), 1.0)

    p_r_armp = p_r_sh + down * (0.34 * sh_w) + sh_dir * (0.08 * sh_w)
    p_l_armp = p_l_sh + down * (0.34 * sh_w) - sh_dir * (0.08 * sh_w)

    # Fit torso cleanly to person's shoulders/waist without inflating to cover loose outerwear coats
    waist_r_half = 0.52 * sh_w
    waist_l_half = 0.52 * sh_w
    hem_r_half = max(0.54 * sh_w, 0.56 * hip_w)
    hem_l_half = max(0.54 * sh_w, 0.56 * hip_w)

    if int(p_mask.sum()) > 300:
        pys, pxs = np.where(p_mask)
        b_w = np.abs(pys - p_waist_c[1]) <= max(10.0, 0.10 * p_torso_len)
        if np.sum(b_w) > 10:
            bx0, bx1 = float(np.percentile(pxs[b_w], 1)), float(np.percentile(pxs[b_w], 99))
            if p_waist_c[0] - bx0 < 0.65 * sh_w:
                waist_r_half = max(waist_r_half, p_waist_c[0] - bx0 + 4.0)
            if bx1 - p_waist_c[0] < 0.65 * sh_w:
                waist_l_half = max(waist_l_half, bx1 - p_waist_c[0] + 4.0)
        b_h = np.abs(pys - p_hem_c[1]) <= max(10.0, 0.10 * p_torso_len)
        if np.sum(b_h) > 10:
            bx0, bx1 = float(np.percentile(pxs[b_h], 1)), float(np.percentile(pxs[b_h], 99))
            if p_hem_c[0] - bx0 < 0.68 * sh_w:
                hem_r_half = max(hem_r_half, p_hem_c[0] - bx0 + 4.0)
            if bx1 - p_hem_c[0] < 0.68 * sh_w:
                hem_l_half = max(hem_l_half, bx1 - p_hem_c[0] + 4.0)

    dst_t = [
        p_neck,
        p_chest_c,
        p_waist_c,
        p_hem_c,
        p_r_sh,
        p_r_armp,
        p_waist_c - hem_dir * waist_r_half,
        p_hem_c - hem_dir * hem_r_half,
        p_l_sh,
        p_l_armp,
        p_waist_c + hem_dir * waist_l_half,
        p_hem_c + hem_dir * hem_l_half,
        p_col_r,
        p_col_l,
        p_col_c,
    ]

    torso_tris = [
        (0, 14, 12), (0, 13, 14),
        (0, 12, 4), (0, 4, 5), (0, 5, 1),
        (0, 13, 8), (0, 8, 9), (0, 9, 1),
        (1, 5, 6), (1, 6, 2), (1, 2, 10), (1, 10, 9),
        (2, 6, 7), (2, 7, 3), (2, 3, 11), (2, 11, 10),
    ]
    comp_g, comp_m = _warp_triangle_mesh(g_src, torso_core, src_t, dst_t, torso_tris, (ph, pw))

    sleeve_tris = [(0, 2, 3), (0, 3, 1), (2, 4, 5), (2, 5, 3), (4, 6, 7), (4, 7, 5)]
    sr_src, sr_dst, long_r = _build_sleeve_mesh(
        info["sleeve_r_mask"] & core_mask,
        src_t[4], src_t[5],
        p_r_sh, p_r_armp, r_sh, pts[3], pts[4],
        -sh_dir, down, th, sh_w,
    )
    sl_src, sl_dst, long_l = _build_sleeve_mesh(
        info["sleeve_l_mask"] & core_mask,
        src_t[8], src_t[9],
        p_l_sh, p_l_armp, l_sh, pts[6], pts[7],
        +sh_dir, down, th, sh_w,
    )

    for sl_m_src, sl_s, sl_d in (
        (info["sleeve_r_mask"] & core_mask, sr_src, sr_dst),
        (info["sleeve_l_mask"] & core_mask, sl_src, sl_dst),
    ):
        if not sl_s:
            continue
        sg, sm = _warp_triangle_mesh(g_src, sl_m_src, sl_s, sl_d, sleeve_tris, (ph, pw))
        if not np.any(sm):
            continue
        only_sl = sm & ~comp_m
        both = sm & comp_m
        comp_g[only_sl] = sg[only_sl]
        comp_m = comp_m | sm
        if np.any(both):
            sa = cv2.GaussianBlur(sm.astype(np.float32), (0, 0), sigmaX=1.8)[both][..., None]
            comp_g[both] = (sg[both].astype(np.float32) * sa + comp_g[both].astype(np.float32) * (1.0 - sa)).clip(0, 255).astype(np.uint8)

    return comp_g, comp_m, (long_r or long_l)


def warp_flatlay_bottom(
    p_np: np.ndarray,
    g_np: np.ndarray,
    g_mask: np.ndarray,
    p_pts_raw: dict[int, np.ndarray],
    p_mask: np.ndarray,
) -> tuple[np.ndarray, np.ndarray]:
    """Warp flat-lay trousers/jeans or skirt cleanly along seated/standing leg triangles."""
    ph, pw = p_np.shape[:2]
    ys, xs = np.where(g_mask)
    if len(xs) == 0:
        return np.zeros_like(p_np), np.zeros((ph, pw), dtype=bool)

    g_src, core_mask = _prepare_fringe_free_src(g_np, g_mask)
    gx0, gx1 = int(xs.min()), int(xs.max())
    gy0, gy1 = int(ys.min()), int(ys.max())
    gh, gw = max(1, gy1 - gy0), max(1, gx1 - gx0)
    g_cx = int(round(float(np.median(xs))))

    split_rows = 0
    for frac in np.linspace(0.58, 0.90, 9):
        ry = min(gy1, gy0 + int(round(frac * gh)))
        band = g_mask[ry, max(0, g_cx - max(2, gw // 25)) : min(g_mask.shape[1], g_cx + max(2, gw // 25) + 1)]
        if not np.any(band):
            split_rows += 1
    is_pants = split_rows >= 4

    pts = _complete_person_anchors(p_pts_raw, p_mask, ph, pw)
    r_hip = pts.get(8, np.array([pw * 0.40, ph * 0.48], dtype=np.float32))
    l_hip = pts.get(11, np.array([pw * 0.60, ph * 0.48], dtype=np.float32))
    hip_vec = l_hip - r_hip
    hip_w = max(float(np.linalg.norm(hip_vec)), pw * 0.16)
    hip_dir = hip_vec / hip_w
    down = np.array([0.0, 1.0], dtype=np.float32)

    p_ys, _ = np.where(p_mask)
    p_y0 = float(p_ys.min()) if len(p_ys) > 0 else float(min(r_hip[1], l_hip[1]))
    waist_y = p_y0 if len(p_ys) > 0 and abs(p_y0 - 0.5 * float(r_hip[1] + l_hip[1])) < 0.8 * hip_w else 0.5 * float(r_hip[1] + l_hip[1])
    p_r_w = np.array([r_hip[0] - 0.36 * hip_w, waist_y - 4.0], dtype=np.float32)
    p_l_w = np.array([l_hip[0] + 0.36 * hip_w, waist_y - 4.0], dtype=np.float32)

    r_knee = pts.get(9, p_r_w + down * (1.35 * hip_w))
    l_knee = pts.get(12, p_l_w + down * (1.35 * hip_w))
    r_ank = pts.get(10, r_knee + (r_knee - p_r_w) * 0.95)
    l_ank = pts.get(13, l_knee + (l_knee - p_l_w) * 0.95)

    if not is_pants:
        w_sp = _span_at_row(g_mask[min(gy1, gy0 + int(0.05 * gh))], g_cx) or (gx0, gx1)
        m_sp = _span_at_row(g_mask[min(gy1, gy0 + int(0.50 * gh))], g_cx) or (gx0, gx1)
        h_sp = _span_at_row(g_mask[max(gy0, gy1 - int(0.06 * gh))], g_cx) or (gx0, gx1)
        src_s = [
            np.array([w_sp[0] - 4.0, gy0 - 2.0], dtype=np.float32),
            np.array([w_sp[1] + 4.0, gy0 - 2.0], dtype=np.float32),
            np.array([m_sp[0] - 4.0, gy0 + 0.50 * gh], dtype=np.float32),
            np.array([m_sp[1] + 4.0, gy0 + 0.50 * gh], dtype=np.float32),
            np.array([h_sp[0] - 4.0, gy1 + 4.0], dtype=np.float32),
            np.array([h_sp[1] + 4.0, gy1 + 4.0], dtype=np.float32),
        ]
        hem_mid = 0.5 * (0.5 * (r_knee + r_ank) + 0.5 * (l_knee + l_ank))
        hem_half = max(0.95 * hip_w, 0.55 * float(np.linalg.norm(l_knee - r_knee)) + 0.35 * hip_w)
        dst_s = [
            p_r_w, p_l_w,
            0.5 * (p_r_w + r_knee) - hip_dir * (0.20 * hip_w),
            0.5 * (p_l_w + l_knee) + hip_dir * (0.20 * hip_w),
            hem_mid - hip_dir * hem_half, hem_mid + hip_dir * hem_half,
        ]
        tris_s = [(0, 2, 3), (0, 3, 1), (2, 4, 5), (2, 5, 3)]
        return _warp_triangle_mesh(g_src, core_mask, src_s, dst_s, tris_s, (ph, pw))

    crotch_y = gy0 + int(0.36 * gh)
    for ry in range(gy0 + int(0.22 * gh), gy0 + int(0.58 * gh)):
        if not g_mask[ry, g_cx]:
            crotch_y = ry
            break

    h_img, w_img = g_mask.shape
    yy, xx = np.ogrid[:h_img, :w_img]
    pelvis_mask = core_mask & (yy <= crotch_y + 4)
    r_leg_mask = _largest_component(core_mask & (yy >= crotch_y - 8) & (xx <= g_cx + 4))
    l_leg_mask = _largest_component(core_mask & (yy >= crotch_y - 8) & (xx >= g_cx - 4))

    w_sp = _span_at_row(g_mask[min(gy1, gy0 + int(0.05 * gh))], g_cx) or (gx0, gx1)
    p_crotch = 0.5 * (r_hip + l_hip) + down * (0.22 * hip_w)
    p_pelv_l = r_hip - hip_dir * (0.46 * hip_w) + down * (0.22 * hip_w)
    p_pelv_r = l_hip + hip_dir * (0.46 * hip_w) + down * (0.22 * hip_w)

    pelvis_src = [
        np.array([w_sp[0] - 4.0, gy0 - 2.0], dtype=np.float32),  # 0 W_R
        np.array([g_cx, gy0 - 2.0], dtype=np.float32),           # 1 W_C
        np.array([w_sp[1] + 4.0, gy0 - 2.0], dtype=np.float32),  # 2 W_L
        np.array([gx0 - 4.0, crotch_y + 4.0], dtype=np.float32), # 3 C_R
        np.array([g_cx, crotch_y + 4.0], dtype=np.float32),      # 4 C_C
        np.array([gx1 + 4.0, crotch_y + 4.0], dtype=np.float32), # 5 C_L
    ]
    pelvis_dst = [p_r_w, 0.5 * (p_r_w + p_l_w), p_l_w, p_pelv_l, p_crotch, p_pelv_r]
    pelvis_tris = [(0, 3, 4), (0, 4, 1), (1, 4, 5), (1, 5, 2)]
    comp_g, comp_m = _warp_triangle_mesh(g_src, pelvis_mask, pelvis_src, pelvis_dst, pelvis_tris, (ph, pw))

    def _warp_leg(leg_m: np.ndarray, p_top: np.ndarray, p_kn: np.ndarray, p_an: np.ndarray, side: int):
        if int(leg_m.sum()) < 80:
            return None, None
        lys, lxs = np.where(leg_m)
        ly0, ly1 = int(lys.min()), int(lys.max())
        lh = max(1, ly1 - ly0)

        def _row_bounds(y_val: int) -> tuple[float, float]:
            band = lxs[np.abs(lys - y_val) <= 6]
            if len(band) < 2:
                m = float(np.median(lxs))
                return m - 24.0, m + 24.0
            return float(np.percentile(band, 1)) - 4.0, float(np.percentile(band, 99)) + 4.0

        y_t = ly0
        y_k = ly0 + int(0.48 * lh)
        y_b = ly1 + 4
        tx0, tx1 = _row_bounds(y_t + 4)
        kx0, kx1 = _row_bounds(y_k)
        bx0, bx1 = _row_bounds(ly1 - 4)

        src_l = [
            np.array([tx0, y_t], dtype=np.float32),
            np.array([tx1, y_t], dtype=np.float32),
            np.array([kx0, y_k], dtype=np.float32),
            np.array([kx1, y_k], dtype=np.float32),
            np.array([bx0, y_b], dtype=np.float32),
            np.array([bx1, y_b], dtype=np.float32),
        ]

        # Generous leg widths + downward thigh shift so 100% of p_mask seated/standing legs are covered
        r_thigh = max(28.0, 0.82 * hip_w)
        r_knee = max(22.0, 0.56 * hip_w)
        r_ank = max(17.0, 0.38 * hip_w)

        u_up = p_kn - p_top
        u_lo = p_an - p_kn
        perp_up = _unit_perp(u_up)
        if perp_up[0] < 0:
            perp_up = -perp_up
        perp_lo = _unit_perp(u_lo)
        if perp_lo[0] < 0:
            perp_lo = -perp_lo
        perp_k = perp_up + perp_lo
        kn_norm = float(np.linalg.norm(perp_k))
        perp_k = perp_k / kn_norm if kn_norm > 1e-4 else perp_up

        p_top_c = p_top + side * hip_dir * (0.04 * hip_w) + down * (0.30 * hip_w)
        dst_l = [
            p_top_c - r_thigh * perp_up,
            p_top_c + r_thigh * perp_up,
            p_kn - r_knee * perp_k,
            p_kn + r_knee * perp_k,
            p_an - r_ank * perp_lo,
            p_an + r_ank * perp_lo,
        ]
        leg_tris = [(0, 2, 3), (0, 3, 1), (2, 4, 5), (2, 5, 3)]
        return _warp_triangle_mesh(g_src, leg_m, src_l, dst_l, leg_tris, (ph, pw))

    for leg_m, pt_h, pt_k, pt_a, side in ((r_leg_mask, r_hip, r_knee, r_ank, -1), (l_leg_mask, l_hip, l_knee, l_ank, +1)):
        lg, lm = _warp_leg(leg_m, pt_h, pt_k, pt_a, side)
        if lm is not None and np.any(lm):
            only_l = lm & ~comp_m
            both_l = lm & comp_m
            comp_g[only_l] = lg[only_l]
            comp_m = comp_m | lm
            if np.any(both_l):
                la = cv2.GaussianBlur(lm.astype(np.float32), (0, 0), sigmaX=1.8)[both_l][..., None]
                comp_g[both_l] = (lg[both_l].astype(np.float32) * la + comp_g[both_l].astype(np.float32) * (1.0 - la)).clip(0, 255).astype(np.uint8)

    if int(p_mask.sum()) > 500:
        p_low_band = cv2.dilate(p_mask.astype(np.uint8), np.ones((5, 5), np.uint8), iterations=1) > 0
        clipped = comp_m & p_low_band
        if int(clipped.sum()) > 0.65 * int(p_mask.sum()):
            # Fill any small inner-thigh/crotch gap of p_low_band from nearest warped denim/trouser fabric so zero gray band remains
            gap = p_mask & ~clipped
            if np.any(gap) and np.any(clipped):
                inv = (~clipped).astype(np.uint8)
                _, lbl = cv2.distanceTransformWithLabels(inv, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
                gys, gxs = np.where(clipped)
                comp_g[gap] = comp_g[gys[lbl[gap] - 1], gxs[lbl[gap] - 1]]
                clipped = clipped | gap
            comp_m = clipped

    return comp_g, comp_m


def warp_flatlay_dress(
    p_np: np.ndarray,
    g_np: np.ndarray,
    g_mask: np.ndarray,
    p_pts_raw: dict[int, np.ndarray],
    p_mask: np.ndarray,
) -> tuple[np.ndarray, np.ndarray]:
    """Warp a flat-lay dress cleanly via bounded bodice+skirt triangles, preserving collarbone neckline."""
    ph, pw = p_np.shape[:2]
    ys, xs = np.where(g_mask)
    if len(xs) == 0:
        return np.zeros_like(p_np), np.zeros((ph, pw), dtype=bool)

    g_src, core_mask = _prepare_fringe_free_src(g_np, g_mask)
    gx0, gx1 = int(xs.min()), int(xs.max())
    gy0, gy1 = int(ys.min()), int(ys.max())
    gh, _ = max(1, gy1 - gy0), max(1, gx1 - gx0)
    g_cx = int(round(float(np.median(xs))))

    def _row_sp(frac: float) -> tuple[float, float]:
        ry = min(gy1, max(gy0, gy0 + int(round(frac * gh))))
        sp = _span_at_row(g_mask[ry], g_cx)
        if sp is None:
            return float(gx0), float(gx1)
        return float(sp[0]) - 4.0, float(sp[1]) + 4.0

    sh_l, sh_r = _row_sp(0.06)
    wa_l, wa_r = _row_sp(0.32)
    hi_l, hi_r = _row_sp(0.55)
    he_l, he_r = _row_sp(0.95)

    # Detect front neckline dip (below back-zipper interior edge!) on scoop/sweetheart dresses
    center_col = g_mask[gy0 : gy1 + 1, max(0, g_cx - 4) : min(g_mask.shape[1], g_cx + 5)]
    c_ys, _ = np.where(center_col)
    first_c = gy0 + int(c_ys.min()) if len(c_ys) > 0 else gy0 + int(0.08 * gh)
    # Scoop / sweetheart neck dips cleanly at least ~14% of dress height from shoulder strap peak
    neck_front_y = max(float(first_c), float(gy0 + 0.14 * gh))

    # Exclude interior back-lining above the curved sweetheart neckline `(sh_l -> neck_front_y -> sh_r)`
    h_img, w_img = core_mask.shape
    yy, xx = np.ogrid[:h_img, :w_img]
    t_curve = np.clip((xx - g_cx) / max(0.5 * (sh_r - sh_l), 1.0), -1.0, 1.0)
    neck_curve_y = neck_front_y - (neck_front_y - gy0) * (t_curve ** 2)
    dress_mask = core_mask & (yy >= neck_curve_y - 2.0)

    pts = _complete_person_anchors(p_pts_raw, p_mask, ph, pw)
    r_sh, l_sh, neck = pts[2], pts[5], pts[1]
    r_hip, l_hip = pts[8], pts[11]
    sh_vec = l_sh - r_sh
    sh_w = max(float(np.linalg.norm(sh_vec)), pw * 0.14)
    sh_dir = sh_vec / sh_w
    down = np.array([-sh_dir[1], sh_dir[0]], dtype=np.float32)
    if down[1] < 0:
        down = -down

    hip_mid = 0.5 * (r_hip + l_hip)
    sh_mid = 0.5 * (r_sh + l_sh)
    waist_mid = sh_mid + (hip_mid - sh_mid) * 0.62
    r_ank = pts.get(10, hip_mid + down * (2.2 * sh_w) - sh_dir * (0.45 * sh_w))
    l_ank = pts.get(13, hip_mid + down * (2.2 * sh_w) + sh_dir * (0.45 * sh_w))
    hem_mid = 0.5 * (r_ank + l_ank) - down * (0.08 * sh_w)

    hip_w = max(float(np.linalg.norm(l_hip - r_hip)), 0.78 * sh_w)
    waist_half = 0.44 * sh_w
    hem_half = max(0.88 * sh_w, 0.55 * hip_w * ((he_r - he_l) / max(hi_r - hi_l, 1.0)))

    src = [
        np.array([g_cx, neck_front_y], dtype=np.float32),       # 0 neck_front
        np.array([sh_l, gy0 - 2.0], dtype=np.float32),          # 1 sh_R
        np.array([sh_r, gy0 - 2.0], dtype=np.float32),          # 2 sh_L
        np.array([wa_l, gy0 + 0.32 * gh], dtype=np.float32),    # 3 wa_R
        np.array([wa_r, gy0 + 0.32 * gh], dtype=np.float32),    # 4 wa_L
        np.array([hi_l, gy0 + 0.55 * gh], dtype=np.float32),    # 5 hi_R
        np.array([hi_r, gy0 + 0.55 * gh], dtype=np.float32),    # 6 hi_L
        np.array([he_l, gy1 + 4.0], dtype=np.float32),          # 7 he_R
        np.array([he_r, gy1 + 4.0], dtype=np.float32),          # 8 he_L
    ]
    dst = [
        neck + down * (0.26 * sh_w),
        r_sh + sh_dir * (0.06 * sh_w),
        l_sh - sh_dir * (0.06 * sh_w),
        waist_mid - sh_dir * waist_half,
        waist_mid + sh_dir * waist_half,
        r_hip - sh_dir * (0.24 * hip_w),
        l_hip + sh_dir * (0.24 * hip_w),
        hem_mid - sh_dir * hem_half,
        hem_mid + sh_dir * hem_half,
    ]
    tris = [
        (0, 1, 3), (0, 3, 4), (0, 4, 2),
        (3, 5, 6), (3, 6, 4),
        (5, 7, 8), (5, 8, 6),
    ]
    return _warp_triangle_mesh(g_src, dress_mask, src, dst, tris, (ph, pw))


def apply_studio_relight_and_clarity(
    warped_g: np.ndarray,
    p_np: np.ndarray,
    fg_mask: np.ndarray,
    p_mask: np.ndarray,
) -> np.ndarray:
    """Transfer gentle low-frequency directional lighting from person torso/legs and apply ring-free clarity."""
    g_lab = cv2.cvtColor(warped_g, cv2.COLOR_RGB2LAB).astype(np.float32)

    if np.any(fg_mask) and np.any(p_mask):
        p_lab = cv2.cvtColor(p_np, cv2.COLOR_RGB2LAB).astype(np.float32)
        p_l_mean = float(np.mean(p_lab[..., 0][p_mask]))
        g_l_mean = float(np.mean(g_lab[..., 0][fg_mask]))
        l_shift = float(np.clip((p_l_mean - g_l_mean) * 0.18, -9.0, 9.0))
        if abs(l_shift) > 0.6:
            g_lab[..., 0] = np.clip(g_lab[..., 0] + l_shift, 0, 255)

        pm_f = p_mask.astype(np.float32)
        p_denom = np.maximum(cv2.GaussianBlur(pm_f, (0, 0), sigmaX=24.0), 1e-4)
        p_low_l = cv2.GaussianBlur(p_lab[..., 0] * pm_f, (0, 0), sigmaX=24.0) / p_denom
        rel_shade = np.clip(p_low_l - p_l_mean, -22.0, 22.0) * 0.24
        shade_blend = cv2.GaussianBlur(pm_f, (0, 0), sigmaX=12.0)
        g_lab[..., 0] = np.clip(g_lab[..., 0] + rel_shade * shade_blend, 0, 255)

    l_ch = g_lab[..., 0]
    m_f = fg_mask.astype(np.float32)
    denom = np.maximum(cv2.GaussianBlur(m_f, (0, 0), sigmaX=1.1), 1e-4)
    l_blur = cv2.GaussianBlur(l_ch * m_f, (0, 0), sigmaX=1.1) / denom
    delta = np.clip(l_ch - l_blur, -18.0, 18.0)
    l_sharp = np.clip(l_ch + 0.32 * delta, 0, 255)

    fg_inner = cv2.erode(fg_mask.astype(np.uint8), np.ones((5, 5), np.uint8), iterations=1) > 0
    g_lab[..., 0][fg_inner] = l_sharp[fg_inner]
    return cv2.cvtColor(g_lab.astype(np.uint8), cv2.COLOR_LAB2RGB).astype(np.float32)
