import { FilesetResolver, PoseLandmarker, ImageSegmenter } from '@mediapipe/tasks-vision';

let visionInitPromise = null;
let poseLandmarker = null;
let imageSegmenter = null;
let visionBackendLabel = 'initializing';

/**
 * Lazily initialize MediaPipe PoseLandmarker and Multiclass ImageSegmenter
 * using bundled local WASM & .task/.tflite assets under /mediapipe/.
 */
export async function ensureVisionModels() {
  if (poseLandmarker && imageSegmenter) {
    return { poseLandmarker, imageSegmenter, engine: visionBackendLabel };
  }
  if (!visionInitPromise) {
    visionInitPromise = (async () => {
      const vision = await FilesetResolver.forVisionTasks('/mediapipe/wasm');
      const loadModel = async (creator, modelPath, extraOpts = {}) => {
        return creator(vision, {
          baseOptions: { modelAssetPath: modelPath, delegate: 'CPU' },
          runningMode: 'IMAGE',
          ...extraOpts
        });
      };

      const [plRes, segRes] = await Promise.allSettled([
        loadModel(
          (v, o) => PoseLandmarker.createFromOptions(v, o),
          '/mediapipe/models/pose_landmarker_lite.task',
          { numPoses: 1, minPoseDetectionConfidence: 0.3, minPosePresenceConfidence: 0.3 }
        ),
        loadModel(
          (v, o) => ImageSegmenter.createFromOptions(v, o),
          '/mediapipe/models/selfie_multiclass_256x256.tflite',
          { outputCategoryMask: false, outputConfidenceMasks: true }
        )
      ]);
      poseLandmarker = plRes.status === 'fulfilled' ? plRes.value : null;
      imageSegmenter = segRes.status === 'fulfilled' ? segRes.value : null;
      if (!poseLandmarker && !imageSegmenter) {
        throw new Error('MediaPipe vision models failed to initialize');
      }
      visionBackendLabel = (poseLandmarker && imageSegmenter)
        ? 'MediaPipe Pose + Multiclass Seg'
        : (poseLandmarker ? 'MediaPipe PoseLandmarker' : 'MediaPipe ImageSegmenter');
      return { poseLandmarker, imageSegmenter, engine: visionBackendLabel };
    })();
  }
  try {
    return await visionInitPromise;
  } catch (err) {
    visionInitPromise = null;
    throw err;
  }
}

export function loadImageElement(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not load image for try-on'));
    img.src = src;
  });
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / Math.max(1e-5, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function sampleMaskBilinear(arr, mw, mh, u, v) {
  if (!arr || mw <= 0 || mh <= 0) return 0;
  const x = clamp(u, 0, 1) * (mw - 1);
  const y = clamp(v, 0, 1) * (mh - 1);
  const x0 = Math.floor(x), y0 = Math.floor(y);
  const x1 = Math.min(mw - 1, x0 + 1), y1 = Math.min(mh - 1, y0 + 1);
  const fx = x - x0, fy = y - y0;
  const i00 = arr[y0 * mw + x0];
  const i10 = arr[y0 * mw + x1];
  const i01 = arr[y1 * mw + x0];
  const i11 = arr[y1 * mw + x1];
  return (i00 * (1 - fx) + i10 * fx) * (1 - fy) + (i01 * (1 - fx) + i11 * fx) * fy;
}

/**
 * Fallback face/shoulder detector used only if MediaPipe WASM/Pose finds no person.
 */
async function detectHeuristicFallbackZones(personImg) {
  const aw = 160, ah = 160;
  const ac = document.createElement('canvas');
  ac.width = aw; ac.height = ah;
  const actx = ac.getContext('2d');
  actx.drawImage(personImg, 0, 0, aw, ah);
  const data = actx.getImageData(0, 0, aw, ah).data;

  const corners = [0, (aw - 1) * 4, (aw * 4) * 4, (aw * 4 + aw - 1) * 4];
  let br = 0, bg = 0, bb = 0;
  corners.forEach(i => { br += data[i]; bg += data[i + 1]; bb += data[i + 2]; });
  br /= 4; bg /= 4; bb /= 4;

  let faceBox = null;
  if (typeof window !== 'undefined' && 'FaceDetector' in window) {
    try {
      const detector = new window.FaceDetector({ fastMode: false, maxDetectedFaces: 2 });
      const faces = await detector.detect(personImg);
      if (faces && faces.length > 0) {
        const best = faces.reduce((a, b) =>
          (b.boundingBox.width * b.boundingBox.height) > (a.boundingBox.width * a.boundingBox.height) ? b : a
        );
        const pW = personImg.naturalWidth || 768;
        const pH = personImg.naturalHeight || 1024;
        const bbRect = best.boundingBox;
        faceBox = {
          cx: (bbRect.x + bbRect.width / 2) / pW,
          topY: bbRect.y / pH,
          chinY: (bbRect.y + bbRect.height) / pH,
          faceW: bbRect.width / pW,
          faceH: bbRect.height / pH
        };
      }
    } catch { /* fallback below */ }
  }

  if (!faceBox) {
    const gridN = 16;
    const cellW = aw / gridN, cellH = ah / gridN;
    const skinMask = new Uint8Array(aw * ah);
    const cellCounts = new Int32Array(gridN * gridN);
    for (let y = Math.floor(ah * 0.04); y < Math.floor(ah * 0.88); y++) {
      for (let x = Math.floor(aw * 0.08); x < Math.floor(aw * 0.92); x++) {
        const idx = (y * aw + x) * 4;
        const r = data[idx], g = data[idx + 1], b = data[idx + 2];
        const bgDiff = Math.abs(r - br) + Math.abs(g - bg) + Math.abs(b - bb);
        const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
        const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
        const isSkin = r > 55 && g > 35 && b > 20 && r > g && r > b && (r - Math.min(g, b)) > 12 &&
          cb >= 75 && cb <= 132 && cr >= 132 && cr <= 178 && bgDiff > 28;
        if (isSkin) {
          skinMask[y * aw + x] = 1;
          cellCounts[Math.min(gridN - 1, Math.floor(y / cellH)) * gridN + Math.min(gridN - 1, Math.floor(x / cellW))]++;
        }
      }
    }
    let bestScore = 0, bestGx = 8, bestGy = 4;
    for (let gy = 1; gy < gridN - 2; gy++) {
      for (let gx = 1; gx < gridN - 2; gx++) {
        let sum = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) sum += cellCounts[(gy + dy) * gridN + (gx + dx)];
        if (sum > bestScore) { bestScore = sum; bestGx = gx; bestGy = gy; }
      }
    }
    if (bestScore > 25) {
      const px = ((bestGx + 0.5) / gridN) * aw, py = ((bestGy + 0.5) / gridN) * ah;
      const x0 = Math.max(0, Math.floor(px - aw * 0.18)), x1 = Math.min(aw - 1, Math.ceil(px + aw * 0.18));
      const y0 = Math.max(0, Math.floor(py - ah * 0.20)), y1 = Math.min(ah - 1, Math.ceil(py + ah * 0.22));
      let sx = 0, cnt = 0, minX = aw, maxX = 0, minY = ah, maxY = 0;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (skinMask[y * aw + x]) {
        sx += x; cnt++; if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
      }
      if (cnt > 18) {
        faceBox = {
          cx: (sx / cnt) / aw,
          topY: minY / ah,
          chinY: maxY / ah,
          faceW: Math.max(0.09, (maxX - minX) / aw),
          faceH: Math.max(0.11, (maxY - minY) / ah)
        };
      }
    }
  }
  if (!faceBox) faceBox = { cx: 0.5, topY: 0.10, chinY: 0.26, faceW: 0.16, faceH: 0.16 };

  const centerX = clamp(faceBox.cx, 0.16, 0.84);
  const chinY = clamp(faceBox.chinY, 0.12, 0.86);
  const faceH = clamp(faceBox.faceH, 0.08, 0.45);
  const faceW = clamp(faceBox.faceW, 0.07, 0.40);
  const shoulderY = clamp(chinY + Math.max(0.02, faceH * 0.20), 0.16, 0.90);
  const torsoW = clamp(faceW * 2.75, 0.26, 0.84);
  const torsoH = Math.max(0.24, faceH * 2.55);

  return {
    source: 'Heuristic Fallback',
    hasPose: false,
    centerX,
    topY: faceBox.topY,
    chinY,
    faceH,
    faceW,
    shoulderY,
    shoulderSpanNorm: torsoW,
    tiltRad: 0,
    yawFactor: 0,
    leftShoulder: { x: centerX - torsoW * 0.5, y: shoulderY },
    rightShoulder: { x: centerX + torsoW * 0.5, y: shoulderY },
    leftElbow: { x: centerX - torsoW * 0.58, y: shoulderY + torsoH * 0.42 },
    rightElbow: { x: centerX + torsoW * 0.58, y: shoulderY + torsoH * 0.42 },
    leftWrist: null,
    rightWrist: null,
    leftHip: { x: centerX - torsoW * 0.42, y: shoulderY + torsoH * 0.82 },
    rightHip: { x: centerX + torsoW * 0.42, y: shoulderY + torsoH * 0.82 },
    waistY: clamp(shoulderY + torsoH * 0.72, 0.28, 1.35),
    hemY: clamp(shoulderY + torsoH * 1.08, 0.35, 1.55),
    torsoW,
    neckCenter: { x: centerX, y: (chinY + shoulderY) * 0.5 }
  };
}

/**
 * Analyze user photo with MediaPipe PoseLandmarker + Multiclass ImageSegmenter.
 * Computes exact pixel masks (bg, hair, bodySkin, faceSkin, clothes), outer silhouette
 * shoulder span, shoulder slope, jaw/chin protect boundary, and ambient room lighting.
 */
export async function analyzePersonForTryOn(personImg) {
  const pW = personImg.naturalWidth || personImg.width || 768;
  const pH = personImg.naturalHeight || personImg.height || 1024;
  const aspect = pW / Math.max(1, pH);

  // Normalized analysis canvas (keeps full image without cropping/distortion)
  const workW = aspect >= 1.0 ? 720 : 576;
  const workH = Math.round(workW / Math.max(0.45, Math.min(2.2, aspect)));
  const workCanvas = document.createElement('canvas');
  workCanvas.width = workW;
  workCanvas.height = workH;
  const wCtx = workCanvas.getContext('2d', { willReadFrequently: true });
  wCtx.drawImage(personImg, 0, 0, workW, workH);
  const workPixels = wCtx.getImageData(0, 0, workW, workH).data;

  let poseResult = null;
  let segMasks = null;

  try {
    const { poseLandmarker: pl, imageSegmenter: seg } = await ensureVisionModels();
    if (pl) {
      poseResult = pl.detect(workCanvas);
    }
    if (seg) {
      const segRes = seg.segment(workCanvas);
      if (segRes?.confidenceMasks && segRes.confidenceMasks.length >= 5) {
        const cm0 = segRes.confidenceMasks[0];
        const mw = cm0.width, mh = cm0.height;
        segMasks = {
          w: mw,
          h: mh,
          bg: new Float32Array(cm0.getAsFloat32Array()),
          hair: new Float32Array(segRes.confidenceMasks[1].getAsFloat32Array()),
          bodySkin: new Float32Array(segRes.confidenceMasks[2].getAsFloat32Array()),
          faceSkin: new Float32Array(segRes.confidenceMasks[3].getAsFloat32Array()),
          clothes: new Float32Array(segRes.confidenceMasks[4].getAsFloat32Array())
        };
      }
      segRes?.close?.();
    }
  } catch (err) {
    console.warn('MediaPipe CV fallback engaged:', err);
  }

  let body = null;
  const lms = poseResult?.landmarks?.[0];
  if (lms && lms.length >= 25 && (lms[11].visibility ?? 1) > 0.25 && (lms[12].visibility ?? 1) > 0.25) {
    // Ensure viewer-left (smaller X) is shL and viewer-right is shR
    const flipped = lms[12].x < lms[11].x;
    const rawShL = flipped ? lms[12] : lms[11];
    const rawShR = flipped ? lms[11] : lms[12];
    const rawElL = flipped ? lms[14] : lms[13];
    const rawElR = flipped ? lms[13] : lms[14];
    const rawWrL = flipped ? lms[16] : lms[15];
    const rawWrR = flipped ? lms[15] : lms[16];
    const rawHipL = flipped ? lms[24] : lms[23];
    const rawHipR = flipped ? lms[23] : lms[24];
    const nose = lms[0];
    const earL = flipped ? lms[8] : lms[7];
    const earR = flipped ? lms[7] : lms[8];
    const mouthL = flipped ? lms[10] : lms[9];
    const mouthR = flipped ? lms[9] : lms[10];

    const boneSpanDx = rawShR.x - rawShL.x;
    const boneSpanDy = rawShR.y - rawShL.y;
    const boneSpan = Math.max(0.10, Math.hypot(boneSpanDx, boneSpanDy));
    const tiltRad = clamp(Math.atan2(boneSpanDy, Math.max(0.04, boneSpanDx)), -0.45, 0.45);
    const yawFactor = clamp(((rawShL.z ?? 0) - (rawShR.z ?? 0)) * 1.8, -0.45, 0.45);

    const earW = Math.hypot((earR.x - earL.x), (earR.y - earL.y));
    const faceW = clamp(Math.max(earW * 0.95, boneSpan * 0.42), 0.08, 0.38);
    const faceH = clamp(faceW * 1.28 * aspect, 0.10, 0.46);
    const mouthY = (mouthL.y + mouthR.y) * 0.5;
    let chinY = clamp(mouthY + faceH * 0.25, nose.y + 0.03, 0.90);

    // Refine chinY precisely using MediaPipe faceSkin bottom edge along center-face column
    if (segMasks) {
      const mw = segMasks.w, mh = segMasks.h;
      const nx = clamp(nose.x, 0.1, 0.9);
      const scanStart = Math.max(0, Math.floor(mouthY * mh));
      const scanEnd = Math.min(mh - 1, Math.floor(Math.min(0.94, ((rawShL.y + rawShR.y) * 0.5) + 0.04) * mh));
      let lastFaceRow = -1;
      for (let r = scanStart; r <= scanEnd; r++) {
        let rowScore = 0;
        for (let dx = -2; dx <= 2; dx++) {
          const c = clamp(Math.round(nx * mw) + dx, 0, mw - 1);
          rowScore += segMasks.faceSkin[r * mw + c];
        }
        if (rowScore / 5 > 0.36) lastFaceRow = r;
      }
      if (lastFaceRow > scanStart) {
        chinY = clamp(lastFaceRow / mh, nose.y + 0.03, 0.90);
      }
    }

    const shMidX = (rawShL.x + rawShR.x) * 0.5;
    const shMidY = (rawShL.y + rawShR.y) * 0.5;
    const safeShMidY = Math.max(shMidY, chinY + Math.max(0.018, faceH * 0.16));
    const shYShift = safeShMidY - shMidY;

    // Measure true outer shoulder contour using segmentation mask so fitted seams cover outer shoulders/coats
    let outerL = rawShL.x - boneSpan * 0.22;
    let outerR = rawShR.x + boneSpan * 0.22;
    if (segMasks) {
      const mw = segMasks.w, mh = segMasks.h;
      const syL = clamp(Math.round((rawShL.y + shYShift + 0.032) * mh), 0, mh - 1);
      const syR = clamp(Math.round((rawShR.y + shYShift + 0.032) * mh), 0, mh - 1);
      const maxReach = Math.round(boneSpan * 0.72 * mw);
      const startL = clamp(Math.round(rawShL.x * mw), 0, mw - 1);
      for (let x = startL; x >= Math.max(0, startL - maxReach); x--) {
        const fg = segMasks.clothes[syL * mw + x] + segMasks.bodySkin[syL * mw + x];
        if (fg < 0.28) { outerL = Math.min(outerL, x / mw); break; }
        outerL = x / mw;
      }
      const startR = clamp(Math.round(rawShR.x * mw), 0, mw - 1);
      for (let x = startR; x <= Math.min(mw - 1, startR + maxReach); x++) {
        const fg = segMasks.clothes[syR * mw + x] + segMasks.bodySkin[syR * mw + x];
        if (fg < 0.28) { outerR = Math.max(outerR, x / mw); break; }
        outerR = x / mw;
      }
    }
    outerL = clamp(outerL, shMidX - boneSpan * 0.98, rawShL.x - boneSpan * 0.18);
    outerR = clamp(outerR, rawShR.x + boneSpan * 0.18, shMidX + boneSpan * 0.98);
    const outerSpan = Math.max(boneSpan * 1.42, outerR - outerL);

    // Compute torso axis perpendicular to shoulder slope
    const axisX = -Math.sin(tiltRad);
    const axisY = Math.cos(tiltRad);
    const expectedTorsoLen = outerSpan * 1.28 * aspect;

    const hipsVisible = rawHipL.y < 0.96 && rawHipR.y < 0.96 &&
      ((rawHipL.y + rawHipR.y) * 0.5 - safeShMidY) > boneSpan * 0.72 &&
      (rawHipL.visibility ?? 1) > 0.35 && (rawHipR.visibility ?? 1) > 0.35;

    const leftHip = hipsVisible
      ? { x: rawHipL.x, y: rawHipL.y }
      : { x: (outerL + shMidX) * 0.5 + outerSpan * 0.08 + axisX * expectedTorsoLen, y: rawShL.y + shYShift + axisY * expectedTorsoLen };
    const rightHip = hipsVisible
      ? { x: rawHipR.x, y: rawHipR.y }
      : { x: (outerR + shMidX) * 0.5 - outerSpan * 0.08 + axisX * expectedTorsoLen, y: rawShR.y + shYShift + axisY * expectedTorsoLen };

    const leftElbow = (rawElL.visibility ?? 0) > 0.28
      ? { x: rawElL.x, y: rawElL.y + shYShift * 0.4 }
      : { x: outerL - outerSpan * 0.06 + axisX * expectedTorsoLen * 0.46, y: rawShL.y + shYShift + expectedTorsoLen * 0.46 };
    const rightElbow = (rawElR.visibility ?? 0) > 0.28
      ? { x: rawElR.x, y: rawElR.y + shYShift * 0.4 }
      : { x: outerR + outerSpan * 0.06 + axisX * expectedTorsoLen * 0.46, y: rawShR.y + shYShift + expectedTorsoLen * 0.46 };

    body = {
      source: 'MediaPipe PoseLandmarker + Multiclass Seg',
      hasPose: true,
      centerX: clamp(shMidX, 0.14, 0.86),
      topY: clamp(nose.y - faceH * 0.45, 0.02, 0.8),
      chinY,
      faceH,
      faceW,
      shoulderY: safeShMidY,
      shoulderSpanNorm: outerSpan,
      tiltRad,
      yawFactor,
      leftShoulder: { x: outerL, y: rawShL.y + shYShift },
      rightShoulder: { x: outerR, y: rawShR.y + shYShift },
      leftElbow,
      rightElbow,
      leftWrist: (rawWrL.visibility ?? 0) > 0.35 ? { x: rawWrL.x, y: rawWrL.y } : null,
      rightWrist: (rawWrR.visibility ?? 0) > 0.35 ? { x: rawWrR.x, y: rawWrR.y } : null,
      leftHip,
      rightHip,
      waistY: (safeShMidY + (leftHip.y + rightHip.y) * 0.5) * 0.54,
      hemY: (leftHip.y + rightHip.y) * 0.5 + outerSpan * 0.18 * aspect,
      torsoW: outerSpan,
      neckCenter: { x: (nose.x + shMidX) * 0.5, y: clamp((chinY + safeShMidY) * 0.5, chinY, safeShMidY) }
    };
  }

  if (!body) {
    body = await detectHeuristicFallbackZones(personImg);
    if (segMasks) body.source = 'Multiclass Seg + Anatomy Anchor';
  }

  // Estimate room ambient lighting, skin RGB & directional light bias
  let skinR = 178, skinG = 136, skinB = 110, skinCount = 0;
  let personLumaSum = 0, personLumaCount = 0;
  let leftFaceLuma = 0, leftFaceN = 0, rightFaceLuma = 0, rightFaceN = 0;
  const cxPx = body.centerX * workW;

  for (let y = 0; y < workH; y += 2) {
    const v = y / workH;
    for (let x = 0; x < workW; x += 2) {
      const u = x / workW;
      const bgP = segMasks ? sampleMaskBilinear(segMasks.bg, segMasks.w, segMasks.h, u, v) : 0.2;
      if (bgP > 0.55) continue;
      const idx = (y * workW + x) * 4;
      const r = workPixels[idx], g = workPixels[idx + 1], b = workPixels[idx + 2];
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;

      const skinP = segMasks
        ? Math.max(
            sampleMaskBilinear(segMasks.faceSkin, segMasks.w, segMasks.h, u, v),
            sampleMaskBilinear(segMasks.bodySkin, segMasks.w, segMasks.h, u, v)
          )
        : (v >= body.topY && v <= body.chinY && Math.abs(u - body.centerX) < body.faceW * 0.55 ? 0.8 : 0);

      if (skinP > 0.52) {
        skinR += r; skinG += g; skinB += b; skinCount++;
        if (v <= body.chinY + 0.04) {
          if (x < cxPx) { leftFaceLuma += luma; leftFaceN++; }
          else { rightFaceLuma += luma; rightFaceN++; }
        }
      }
      if (v >= body.topY && v <= Math.min(0.98, body.shoulderY + 0.35)) {
        personLumaSum += luma;
        personLumaCount++;
      }
    }
  }

  const avgSkin = skinCount > 10
    ? [Math.round(skinR / skinCount), Math.round(skinG / skinCount), Math.round(skinB / skinCount)]
    : [185, 142, 118];
  const personLuma = personLumaCount > 20 ? personLumaSum / personLumaCount : 135;
  const lightBiasX = (leftFaceN > 8 && rightFaceN > 8)
    ? clamp(((leftFaceLuma / leftFaceN) - (rightFaceLuma / rightFaceN)) / 55, -0.8, 0.8)
    : 0.18;

  return {
    personImg,
    pW,
    pH,
    workW,
    workH,
    segMasks,
    body,
    lighting: {
      avgSkin,
      personLuma,
      lightBiasX
    }
  };
}

/**
 * Extract clean transparent garment cutout from 2D studio image or 3D canvas render,
 * remove background fringe, and compute tight bounding box + neckline geometry.
 */
export function extractCleanGarment(garmentImg, alreadyTransparent = false) {
  const maxS = 680;
  const scale = Math.min(1, maxS / Math.max(garmentImg.naturalWidth || 512, garmentImg.naturalHeight || 512));
  const w = Math.max(64, Math.round((garmentImg.naturalWidth || 512) * scale));
  const h = Math.max(64, Math.round((garmentImg.naturalHeight || 512) * scale));
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(garmentImg, 0, 0, w, h);
  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;

  if (!alreadyTransparent) {
    const corners = [0, (w - 1) * 4, ((h - 1) * w) * 4, ((h - 1) * w + (w - 1)) * 4];
    let br = 0, bg = 0, bb = 0, ba = 0;
    corners.forEach(i => { br += d[i]; bg += d[i + 1]; bb += d[i + 2]; ba += d[i + 3]; });
    br /= 4; bg /= 4; bb /= 4; ba /= 4;
    const cornerLuma = 0.299 * br + 0.587 * bg + 0.114 * bb;

    if (ba > 235 && cornerLuma > 188) {
      const total = w * h;
      const visited = new Uint8Array(total);
      const queue = new Int32Array(total);
      let head = 0, tail = 0;

      const pushIfBg = (x, y) => {
        if (x < 0 || x >= w || y < 0 || y >= h) return;
        const p = y * w + x;
        if (visited[p]) return;
        const idx = p * 4;
        const dist = Math.hypot(d[idx] - br, d[idx + 1] - bg, d[idx + 2] - bb);
        const luma = 0.299 * d[idx] + 0.587 * d[idx + 1] + 0.114 * d[idx + 2];
        // Studio background has dist <= 12; white/cream cuffs (dist ~21, luma ~230) are strictly preserved
        const maxDist = (y > h * 0.62 && luma > 215) ? 13 : 19;
        if (dist < maxDist) {
          visited[p] = 1;
          queue[tail++] = p;
        }
      };

      for (let x = 0; x < w; x++) { pushIfBg(x, 0); pushIfBg(x, h - 1); }
      for (let y = 1; y < h - 1; y++) { pushIfBg(0, y); pushIfBg(w - 1, y); }
      while (head < tail) {
        const p = queue[head++];
        const x = p % w, y = (p / w) | 0;
        d[p * 4 + 3] = 0;
        pushIfBg(x + 1, y); pushIfBg(x - 1, y);
        pushIfBg(x, y + 1); pushIfBg(x, y - 1);
      }

      // Crisp 1.5px edge feather without eroding light cuffs
      for (let y = 1; y < h - 1; y++) {
        for (let x = 1; x < w - 1; x++) {
          const p = y * w + x;
          if (visited[p]) continue;
          if (visited[p - 1] || visited[p + 1] || visited[p - w] || visited[p + w]) {
            const idx = p * 4;
            const dist = Math.hypot(d[idx] - br, d[idx + 1] - bg, d[idx + 2] - bb);
            if (dist < 28) {
              const t = clamp((dist - 12) / 16, 0.25, 1);
              d[idx + 3] = Math.round(t * d[idx + 3]);
            }
          }
        }
      }
      ctx.putImageData(imgData, 0, 0);
    }
  }

  // Tight non-transparent bounding box
  let minX = w, minY = h, maxX = -1, maxY = -1;
  let lumaSum = 0, rSum = 0, gSum = 0, bSum = 0, pxCount = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      if (d[idx + 3] > 20) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        rSum += d[idx]; gSum += d[idx + 1]; bSum += d[idx + 2];
        lumaSum += 0.299 * d[idx] + 0.587 * d[idx + 1] + 0.114 * d[idx + 2];
        pxCount++;
      }
    }
  }
  if (maxX <= minX || maxY <= minY) return { canvas: c, meanLuma: 140, collarDipRatio: 0.12 };

  const cw = maxX - minX + 1, ch = maxY - minY + 1;
  const cropped = document.createElement('canvas');
  cropped.width = cw; cropped.height = ch;
  cropped.getContext('2d').drawImage(c, minX, minY, cw, ch, 0, 0, cw, ch);

  // Measure center collar scoop depth + torso core width vs hanging sleeves
  const cData = cropped.getContext('2d').getImageData(0, 0, cw, ch).data;
  const midX = Math.floor(cw * 0.5);
  let collarRow = 0;
  for (let y = 0; y < Math.floor(ch * 0.28); y++) {
    const a = cData[(y * cw + midX) * 4 + 3];
    if (a > 40) { collarRow = y; break; }
  }

  // Helper to measure opaque pixel span width fraction at normalized row ratio
  const measureRowStats = (yPx) => {
    const row = clamp(yPx, 0, ch - 1);
    const runs = [];
    let inRun = false, runStart = 0, rMin = cw, rMax = -1;
    for (let x = 0; x < cw; x++) {
      const opq = cData[(row * cw + x) * 4 + 3] > 45;
      if (opq) {
        if (x < rMin) rMin = x;
        if (x > rMax) rMax = x;
        if (!inRun) { inRun = true; runStart = x; }
      } else if (inRun) {
        inRun = false; runs.push([runStart, x - 1]);
      }
    }
    if (inRun) runs.push([runStart, cw - 1]);
    return {
      widthFrac: rMax > rMin ? (rMax - rMin) / cw : 0,
      runs
    };
  };

  // Detect separated OR pressed-together long sleeves vs short-sleeve garments:
  // Long sleeves keep width >= 76% at forearm rows (0.68..0.80) or show 2+ runs / overhanging cuffs
  let coreL = 0.16, coreR = 0.84, hasLongSleeves = false;
  const runRows = [0.68, 0.74, 0.80];
  let coreLAcc = 0, coreRAcc = 0, coreHits = 0, wideForearmHits = 0;
  for (const ry of runRows) {
    const { widthFrac, runs } = measureRowStats(Math.round(ch * ry));
    const centerRun = runs.find(([s, e]) => s <= midX + cw * 0.08 && e >= midX - cw * 0.08);
    if (runs.length >= 2 && centerRun && (centerRun[1] - centerRun[0]) / cw < 0.74) {
      coreLAcc += centerRun[0] / cw;
      coreRAcc += centerRun[1] / cw;
      coreHits++;
      hasLongSleeves = true;
    } else if (widthFrac >= 0.78) {
      wideForearmHits++;
    }
  }
  const cuffStats = measureRowStats(Math.round(ch * 0.90));
  const centerAtBottomGap = cuffStats.runs.length >= 2 && !cuffStats.runs.some(([s, e]) => s <= midX && e >= midX);
  if (wideForearmHits >= 2 || centerAtBottomGap) {
    hasLongSleeves = true;
  }
  if (coreHits > 0) {
    coreL = clamp(coreLAcc / coreHits, 0.14, 0.34);
    coreR = clamp(coreRAcc / coreHits, 0.66, 0.86);
  } else if (hasLongSleeves) {
    // Pressed-together long sleeves (e.g. tailored shirt): use standard ~18% outer sleeve border bands
    coreL = 0.18;
    coreR = 0.82;
  }
  const coreSpan = Math.max(0.48, coreR - coreL);

  // Detect true raised-hood crown (hoodie where top 5% is narrow < 34% width while shoulders widen below)
  const topCrownFrac = measureRowStats(Math.floor(ch * 0.05)).widthFrac;
  let shoulderRow = 0;
  if (topCrownFrac > 0 && topCrownFrac < 0.34) {
    for (let y = 0; y < Math.floor(ch * 0.38); y++) {
      if (measureRowStats(y).widthFrac >= 0.54) { shoulderRow = y; break; }
    }
  }
  const vShoulderTop = clamp(shoulderRow / Math.max(1, ch), 0, 0.28);

  return {
    canvas: cropped,
    meanLuma: pxCount > 0 ? lumaSum / pxCount : 145,
    meanRgb: pxCount > 0 ? [rSum / pxCount, gSum / pxCount, bSum / pxCount] : [145, 145, 145],
    collarDipRatio: clamp(collarRow / Math.max(1, ch), 0.03, 0.22),
    vShoulderTop,
    uCoreL: coreL,
    uCoreR: coreR,
    coreSpan,
    hasLongSleeves
  };
}

/**
 * Photometrically grade garment canvas to match room exposure, warm/cool tint,
 * cylindrical chest shading, and subtle collarbone under-chin ambient occlusion.
 */
function createLitGarmentCanvas(garmentInfo, lighting, matchLight = true) {
  const src = garmentInfo.canvas;
  const w = src.width, h = src.height;
  const out = document.createElement('canvas');
  out.width = w; out.height = h;
  const ctx = out.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(src, 0, 0);

  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;

  // Compute safe exposure gain so studio-lit garments adapt naturally to indoor/outdoor lighting
  const targetLuma = clamp(lighting.personLuma * 1.06, 82, 188);
  const rawGain = matchLight ? clamp(targetLuma / Math.max(60, garmentInfo.meanLuma), 0.62, 1.18) : 1.0;
  const gain = 0.35 + 0.65 * rawGain; // Preserve deep darks/bright whites without muddying contrast

  // Subtle ambient warm/cool tint derived from skin/room light
  const sRgb = lighting.avgSkin || [180, 140, 118];
  const sMean = (sRgb[0] + sRgb[1] + sRgb[2]) / 3 || 140;
  const tR = matchLight ? clamp(1 + ((sRgb[0] / sMean) - 1) * 0.14, 0.92, 1.08) : 1;
  const tG = matchLight ? clamp(1 + ((sRgb[1] / sMean) - 1) * 0.14, 0.94, 1.06) : 1;
  const tB = matchLight ? clamp(1 + ((sRgb[2] / sMean) - 1) * 0.14, 0.90, 1.08) : 1;
  const bias = lighting.lightBiasX || 0;

  for (let y = 0; y < h; y++) {
    const v = y / Math.max(1, h - 1);
    // Gentle under-chin shadow near top collar + subtle hem shadow
    const collarAO = v < 0.14 ? 0.88 + 0.12 * (v / 0.14) : 1.0;
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const a = d[idx + 3];
      if (a < 4) continue;
      const u = x / Math.max(1, w - 1);

      // 2.5D cylindrical chest wrap lighting + directional room key light
      const cyl = 0.86 + 0.17 * Math.sin(Math.PI * u) + bias * (0.5 - u) * 0.15;
      const mul = gain * cyl * collarAO;

      d[idx] = clamp(Math.round(d[idx] * mul * tR), 0, 255);
      d[idx + 1] = clamp(Math.round(d[idx + 1] * mul * tG), 0, 255);
      d[idx + 2] = clamp(Math.round(d[idx + 2] * mul * tB), 0, 255);
    }
  }
  ctx.putImageData(imgData, 0, 0);
  return out;
}

/**
 * Draw textured triangle with 0.5px UV overlap to avoid raster hairline seams.
 */
function drawTexturedTriangle(ctx, img, sx0, sy0, sx1, sy1, sx2, sy2, dx0, dy0, dx1, dy1, dx2, dy2) {
  const denom = sx0 * (sy1 - sy2) - sy0 * (sx1 - sx2) + (sx1 * sy2 - sx2 * sy1);
  if (Math.abs(denom) < 1e-4) return;

  // Expand destination triangle slightly outward from centroid to prevent subpixel seams
  const cx = (dx0 + dx1 + dx2) / 3, cy = (dy0 + dy1 + dy2) / 3;
  const expand = (x, y) => {
    const vx = x - cx, vy = y - cy;
    const len = Math.hypot(vx, vy) || 1;
    return [x + (vx / len) * 0.55, y + (vy / len) * 0.55];
  };
  const [ex0, ey0] = expand(dx0, dy0);
  const [ex1, ey1] = expand(dx1, dy1);
  const [ex2, ey2] = expand(dx2, dy2);

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(ex0, ey0);
  ctx.lineTo(ex1, ey1);
  ctx.lineTo(ex2, ey2);
  ctx.closePath();
  ctx.clip();

  const a = (dx0 * (sy1 - sy2) - dx1 * (sy0 - sy2) + dx2 * (sy0 - sy1)) / denom;
  const b = (dy0 * (sy1 - sy2) - dy1 * (sy0 - sy2) + dy2 * (sy0 - sy1)) / denom;
  const c = (dx0 * (sx2 - sx1) - dx1 * (sx2 - sx0) + dx2 * (sx1 - sx0)) / denom;
  const d = (dy0 * (sx2 - sx1) - dy1 * (sx2 - sx0) + dy2 * (sx1 - sx0)) / denom;
  const e = (dx0 * (sx1 * sy2 - sx2 * sy1) - dx1 * (sx0 * sy2 - sx2 * sy0) + dx2 * (sx0 * sy1 - sx1 * sy0)) / denom;
  const f = (dy0 * (sx1 * sy2 - sx2 * sy1) - dy1 * (sx0 * sy2 - sx2 * sy0) + dy2 * (sx0 * sy1 - sx1 * sy0)) / denom;

  ctx.transform(a, b, c, d, e, f);
  ctx.drawImage(img, 0, 0);
  ctx.restore();
}

/**
 * Warp garment across a 14x12 piecewise-affine UV grid matching shoulder slope,
 * cylindrical chest curvature, waist taper, and elbow-angled sleeve drape.
 */
function drawMeshWarpedGarment(ctx, texCanvas, geom) {
  const nx = 16, ny = 14;
  const sw = texCanvas.width, sh = texCanvas.height;
  const uCoreL = geom.uCoreL ?? 0.16;
  const uCoreR = geom.uCoreR ?? 0.84;
  const coreSpan = Math.max(0.40, uCoreR - uCoreL);

  const mapPoint = (u, v) => {
    const topL = geom.topL, topR = geom.topR;
    const botL = geom.botL, botR = geom.botR;

    // Normalize torso-space U where u=uCoreL maps to shoulderL (0) and u=uCoreR maps to shoulderR (1)
    const uBody = (u - uCoreL) / coreSpan;
    const uClamped = clamp(uBody, 0, 1);

    const taper = geom.isBottom ? 0 : Math.sin(Math.PI * clamp(v * 1.1, 0, 1)) * 0.05;
    const leftX = topL.x * (1 - v) + botL.x * v + (topR.x - topL.x) * taper;
    const leftY = topL.y * (1 - v) + botL.y * v;
    const rightX = topR.x * (1 - v) + botR.x * v - (topR.x - topL.x) * taper;
    const rightY = topR.y * (1 - v) + botR.y * v;

    let x = leftX * (1 - uClamped) + rightX * uClamped;
    let y = leftY * (1 - uClamped) + rightY * uClamped;

    // Cylindrical shoulder-to-hem vertical curve + torso yaw perspective
    const barrel = Math.sin(Math.PI * uClamped);
    y += (1 - v) * geom.torsoH * 0.022 * barrel + v * geom.torsoH * 0.02 * barrel;
    x += (geom.yawFactor || 0) * geom.torsoW * 0.05 * (0.5 - Math.abs(uClamped - 0.5));

    // Articulated sleeve centerline mapping (only for true long-sleeve tops)
    if (!geom.isBottom && geom.armL && geom.armR) {
      const armT = clamp((v - (geom.vShoulderTop || 0)) / Math.max(0.45, 1 - (geom.vShoulderTop || 0)), 0, 1);
      if (uBody < 0) {
        const sleeveDepth = clamp(-uBody / Math.max(0.08, uCoreL / coreSpan), 0, 1.1);
        const armPt = geom.armL(armT);
        // Smooth blend at shoulder seam (armT near 0), full arm-centerline tracking down to cuff
        const yMix = smoothstep(0.04, 0.28, armT) * smoothstep(0, 0.18, sleeveDepth);
        const xTarget = armPt.x + (0.5 - sleeveDepth) * geom.torsoW * 0.22;
        const clampedX = Math.min(leftX - geom.torsoW * 0.02, xTarget);
        const xMix = clamp(sleeveDepth * 1.15, 0, 1) * smoothstep(0.02, 0.20, armT);
        x = x * (1 - xMix) + clampedX * xMix;
        y = y * (1 - yMix) + armPt.y * yMix;
      } else if (uBody > 1) {
        const sleeveDepth = clamp((uBody - 1) / Math.max(0.08, (1 - uCoreR) / coreSpan), 0, 1.1);
        const armPt = geom.armR(armT);
        const yMix = smoothstep(0.04, 0.28, armT) * smoothstep(0, 0.18, sleeveDepth);
        const xTarget = armPt.x - (0.5 - sleeveDepth) * geom.torsoW * 0.22;
        const clampedX = Math.max(rightX + geom.torsoW * 0.02, xTarget);
        const xMix = clamp(sleeveDepth * 1.15, 0, 1) * smoothstep(0.02, 0.20, armT);
        x = x * (1 - xMix) + clampedX * xMix;
        y = y * (1 - yMix) + armPt.y * yMix;
      }
    }

    return [x, y];
  };

  const pts = [];
  for (let iy = 0; iy <= ny; iy++) {
    const v = iy / ny;
    const row = [];
    for (let ix = 0; ix <= nx; ix++) {
      const u = ix / nx;
      row.push(mapPoint(u, v));
    }
    pts.push(row);
  }

  for (let iy = 0; iy < ny; iy++) {
    const sy0 = (iy / ny) * sh, sy1 = ((iy + 1) / ny) * sh;
    for (let ix = 0; ix < nx; ix++) {
      const sx0 = (ix / nx) * sw, sx1 = ((ix + 1) / nx) * sw;
      const [x00, y00] = pts[iy][ix];
      const [x10, y10] = pts[iy][ix + 1];
      const [x01, y01] = pts[iy + 1][ix];
      const [x11, y11] = pts[iy + 1][ix + 1];

      drawTexturedTriangle(ctx, texCanvas, sx0, sy0, sx1, sy0, sx0, sy1, x00, y00, x10, y10, x01, y01);
      drawTexturedTriangle(ctx, texCanvas, sx1, sy0, sx1, sy1, sx0, sy1, x10, y10, x11, y11, x01, y01);
    }
  }
}

/**
 * Render professional CV pose & segmentation visualization for Preprocess Pose/Mask.
 */
export async function runProfessionalPreprocess(analysis, category) {
  const { personImg, pW, pH, segMasks, body } = analysis;
  const aspect = pW / Math.max(1, pH);
  const W = aspect >= 1.05 ? 864 : 576;
  const H = Math.round(W / Math.max(0.5, Math.min(1.85, aspect)));
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  ctx.drawImage(personImg, 0, 0, W, H);

  // Overlay subtle semantic tint for existing clothes (sky cyan) and body/face foreground (emerald)
  if (segMasks) {
    const ov = ctx.getImageData(0, 0, W, H);
    const od = ov.data;
    const mw = segMasks.w, mh = segMasks.h;
    for (let y = 0; y < H; y++) {
      const v = y / H;
      for (let x = 0; x < W; x++) {
        const u = x / W;
        const cP = sampleMaskBilinear(segMasks.clothes, mw, mh, u, v);
        const sP = sampleMaskBilinear(segMasks.faceSkin, mw, mh, u, v) + sampleMaskBilinear(segMasks.bodySkin, mw, mh, u, v);
        const idx = (y * W + x) * 4;
        if (cP > 0.42) {
          od[idx] = Math.round(od[idx] * 0.65 + 56 * 0.35);
          od[idx + 1] = Math.round(od[idx + 1] * 0.65 + 189 * 0.35);
          od[idx + 2] = Math.round(od[idx + 2] * 0.65 + 248 * 0.35);
        } else if (sP > 0.48) {
          od[idx] = Math.round(od[idx] * 0.80 + 52 * 0.20);
          od[idx + 1] = Math.round(od[idx + 1] * 0.80 + 211 * 0.20);
          od[idx + 2] = Math.round(od[idx + 2] * 0.80 + 153 * 0.20);
        }
      }
    }
    ctx.putImageData(ov, 0, 0);
  }

  const pt = p => [p.x * W, p.y * H];
  const [shLx, shLy] = pt(body.leftShoulder);
  const [shRx, shRy] = pt(body.rightShoulder);
  const [elLx, elLy] = pt(body.leftElbow);
  const [elRx, elRy] = pt(body.rightElbow);
  const [hpLx, hpLy] = pt(body.leftHip);
  const [hpRx, hpRy] = pt(body.rightHip);

  // Fitted torso wireframe polygon
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(shLx, shLy);
  ctx.lineTo(shRx, shRy);
  ctx.lineTo(hpRx, hpRy);
  ctx.lineTo(hpLx, hpLy);
  ctx.closePath();
  ctx.stroke();

  // Arm & collar bone lines
  ctx.strokeStyle = '#34d399';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(elLx, elLy); ctx.lineTo(shLx, shLy);
  ctx.lineTo((shLx + shRx) / 2, body.chinY * H);
  ctx.lineTo(shRx, shRy); ctx.lineTo(elRx, elRy);
  ctx.stroke();

  // Chin protection boundary arc
  ctx.strokeStyle = '#f59e0b';
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo((shLx + shRx) / 2 - W * 0.14, body.chinY * H);
  ctx.lineTo((shLx + shRx) / 2 + W * 0.14, body.chinY * H);
  ctx.stroke();
  ctx.setLineDash([]);

  // Anatomical joint dots
  [[shLx, shLy], [shRx, shRy], [elLx, elLy], [elRx, elRy], [hpLx, hpLy], [hpRx, hpRy]].forEach(([jx, jy]) => {
    if (jx < 0 || jx > W || jy < 0 || jy > H) return;
    ctx.fillStyle = '#0b0e14';
    ctx.beginPath(); ctx.arc(jx, jy, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath(); ctx.arc(jx, jy, 3.6, 0, Math.PI * 2); ctx.fill();
  });

  // Telemetry HUD badge
  ctx.fillStyle = 'rgba(9, 12, 18, 0.86)';
  ctx.fillRect(14, 14, 332, 52);
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
  ctx.lineWidth = 1;
  ctx.strokeRect(14, 14, 332, 52);
  ctx.fillStyle = '#7dd3fc';
  ctx.font = 'bold 12px Inter, system-ui, sans-serif';
  ctx.fillText(`CV POSE & SEGMENTATION · ${category.toUpperCase()}`, 26, 35);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '11px monospace';
  const tiltDeg = ((body.tiltRad * 180) / Math.PI).toFixed(1);
  ctx.fillText(`${body.source.slice(0, 26)} · Tilt ${tiltDeg}° · Span ${(body.torsoW * 100).toFixed(0)}%`, 26, 54);

  return {
    url: c.toDataURL('image/png'),
    name: `pose_seg_${category}.png`,
    body
  };
}

/**
 * Full-resolution, pixel-composited Virtual Try-On renderer:
 * 1. Neutralizes exposed old high-collar shirt in the neck/collar V opening
 * 2. Warps room-lit garment via 14x12 piecewise-affine UV mesh onto true outer shoulders
 * 3. Masks out background spillage via MediaPipe person foreground contour
 * 4. Re-composites real head/hair/face/neck & forearms cleanly in front of the garment
 */
export function renderProfessionalTryOnComposite(ctxData, fit = { xPct: 0, yPct: 0, scalePct: 100, matchLight: true }) {
  const { analysis, garmentInfo, bottomInfo, category } = ctxData;
  const { personImg, pW, pH, segMasks, body, lighting } = analysis;

  const imgAspect = pW / Math.max(1, pH);
  const outW = imgAspect >= 1.1 ? 960 : 768;
  const outH = Math.max(480, Math.min(1080, Math.round(outW / Math.max(0.55, Math.min(1.85, imgAspect)))));

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });

  // 1. Base person photograph (full natural framing)
  ctx.drawImage(personImg, 0, 0, outW, outH);

  const offX = (fit.xPct || 0) / 100;
  const offY = (fit.yPct || 0) / 100;
  const scaleMul = (fit.scalePct || 100) / 100;
  const matchLight = fit.matchLight !== false;

  const shL = { x: (body.leftShoulder.x + offX) * outW, y: (body.leftShoulder.y + offY) * outH };
  const shR = { x: (body.rightShoulder.x + offX) * outW, y: (body.rightShoulder.y + offY) * outH };
  const shMid = { x: (shL.x + shR.x) * 0.5, y: (shL.y + shR.y) * 0.5 };
  const elL = { x: (body.leftElbow.x + offX) * outW, y: (body.leftElbow.y + offY) * outH };
  const elR = { x: (body.rightElbow.x + offX) * outW, y: (body.rightElbow.y + offY) * outH };
  const hpL = { x: (body.leftHip.x + offX) * outW, y: (body.leftHip.y + offY) * outH };
  const hpR = { x: (body.rightHip.x + offX) * outW, y: (body.rightHip.y + offY) * outH };

  // Scale shoulders symmetrically around shoulder center
  const scalePt = (p, center, s) => ({
    x: center.x + (p.x - center.x) * s,
    y: center.y + (p.y - center.y) * s
  });
  const sTopL = scalePt(shL, shMid, scaleMul);
  const sTopR = scalePt(shR, shMid, scaleMul);
  const sBotL = scalePt(hpL, shMid, scaleMul);
  const sBotR = scalePt(hpR, shMid, scaleMul);

  const torsoW = Math.hypot(sTopR.x - sTopL.x, sTopR.y - sTopL.y);
  const neckLiftY = Math.max(4, outH * 0.018);

  // Subtle neck-throat skin patch under the collar scoop so old dark collars don't poke inside neck opening
  if (category !== 'bottoms' && segMasks) {
    const neckR = lighting.avgSkin?.[0] ?? 176;
    const neckG = lighting.avgSkin?.[1] ?? 134;
    const neckB = lighting.avgSkin?.[2] ?? 112;
    const chinYpx = clamp((body.chinY + offY) * outH, 0, outH);
    const scoopYpx = chinYpx + Math.max(14, torsoW * (garmentInfo.collarDipRatio + 0.10));
    const neckHalfW = Math.max(16, (body.faceW * outW) * 0.52);

    ctx.save();
    ctx.beginPath();
    ctx.ellipse(shMid.x, (chinYpx + scoopYpx) * 0.52, neckHalfW, Math.max(14, (scoopYpx - chinYpx) * 0.65), 0, 0, Math.PI * 2);
    ctx.clip();
    const nGrad = ctx.createRadialGradient(shMid.x, chinYpx, 2, shMid.x, scoopYpx, neckHalfW * 1.4);
    nGrad.addColorStop(0, `rgba(${neckR},${neckG},${neckB},0.72)`);
    nGrad.addColorStop(0.75, `rgba(${Math.round(neckR * 0.85)},${Math.round(neckG * 0.85)},${Math.round(neckB * 0.85)},0.58)`);
    nGrad.addColorStop(1, `rgba(${neckR},${neckG},${neckB},0)`);
    ctx.fillStyle = nGrad;
    ctx.fillRect(shMid.x - neckHalfW, chinYpx - 6, neckHalfW * 2, scoopYpx - chinYpx + 18);
    ctx.restore();
  }

  // Render warped garment(s) into offscreen garment layer so we can composite & mask cleanly
  const gCanvas = document.createElement('canvas');
  gCanvas.width = outW; gCanvas.height = outH;
  const gCtx = gCanvas.getContext('2d', { willReadFrequently: true });

  const renderLayer = (gInfo, isBottomLayer) => {
    const litTex = createLitGarmentCanvas(gInfo, lighting, matchLight);
    const texAspect = litTex.width / Math.max(1, litTex.height);
    const coreSpan = isBottomLayer ? 1.0 : (gInfo.coreSpan || 0.68);
    const sElL = scalePt(elL, shMid, scaleMul);
    const sElR = scalePt(elR, shMid, scaleMul);
    const hipMid = { x: (sBotL.x + sBotR.x) * 0.5, y: (sBotL.y + sBotR.y) * 0.5 };
    const waistHipDist = Math.hypot(hipMid.x - shMid.x, hipMid.y - shMid.y);

    // Match shirt hem below shoulder seam (accounting for raised hood/collar height vShoulderTop!)
    const isLongGarment = category === 'one-pieces' || (!isBottomLayer && texAspect < 0.72);
    const bodySpanH = isBottomLayer
      ? (torsoW * 0.96) / Math.max(0.35, texAspect)
      : isLongGarment
        ? Math.max(waistHipDist * 1.45, torsoW / Math.max(0.35, texAspect))
        : clamp(waistHipDist * 1.16, torsoW * 1.10, torsoW * 1.48);

    const vSh = isBottomLayer ? 0 : (gInfo.vShoulderTop || 0);
    const layerH = bodySpanH / Math.max(0.65, 1 - vSh);
    const hoodLift = vSh * layerH;

    const axisX = -Math.sin(body.tiltRad || 0);
    const axisY = Math.cos(body.tiltRad || 0);

    const anchorTopL = isBottomLayer
      ? { x: sBotL.x, y: sBotL.y - layerH * 0.14 }
      : { x: sTopL.x - (sTopR.x - sTopL.x) * 0.04 - axisX * hoodLift, y: sTopL.y - neckLiftY - axisY * hoodLift };
    const anchorTopR = isBottomLayer
      ? { x: sBotR.x, y: sBotR.y - layerH * 0.14 }
      : { x: sTopR.x + (sTopR.x - sTopL.x) * 0.04 - axisX * hoodLift, y: sTopR.y - neckLiftY - axisY * hoodLift };

    const anchorBotL = { x: anchorTopL.x + axisX * layerH, y: anchorTopL.y + axisY * layerH };
    const anchorBotR = { x: anchorTopR.x + axisX * layerH, y: anchorTopR.y + axisY * layerH };

    // Polyline arm targets (Shoulder -> Elbow -> Wrist) scaled cleanly with fit scale
    const wrL = body.leftWrist
      ? scalePt({ x: (body.leftWrist.x + offX) * outW, y: (body.leftWrist.y + offY) * outH }, shMid, scaleMul)
      : { x: sElL.x + (sElL.x - sTopL.x) * 0.72, y: sElL.y + Math.max(torsoW * 0.35, (sElL.y - sTopL.y) * 0.85) };
    const wrR = body.rightWrist
      ? scalePt({ x: (body.rightWrist.x + offX) * outW, y: (body.rightWrist.y + offY) * outH }, shMid, scaleMul)
      : { x: sElR.x + (sElR.x - sTopR.x) * 0.72, y: sElR.y + Math.max(torsoW * 0.35, (sElR.y - sTopR.y) * 0.85) };

    const useArticulatedArms = !isBottomLayer && Boolean(gInfo.hasLongSleeves);

    const makeArmChain = (p0, p1, p2) => (t) => {
      if (t <= 0.50) {
        const k = t / 0.50;
        return { x: p0.x * (1 - k) + p1.x * k, y: p0.y * (1 - k) + p1.y * k };
      }
      const k = clamp((t - 0.50) / 0.50, 0, 1);
      return { x: p1.x * (1 - k) + p2.x * k, y: p1.y * (1 - k) + p2.y * k };
    };

    drawMeshWarpedGarment(gCtx, litTex, {
      topL: anchorTopL,
      topR: anchorTopR,
      botL: anchorBotL,
      botR: anchorBotR,
      torsoW: isBottomLayer ? torsoW * 0.96 : torsoW,
      torsoH: layerH,
      yawFactor: body.yawFactor || 0,
      isBottom: isBottomLayer,
      uCoreL: useArticulatedArms ? (gInfo.uCoreL ?? 0.18) : 0,
      uCoreR: useArticulatedArms ? (gInfo.uCoreR ?? 0.82) : 1,
      vShoulderTop: vSh,
      armL: useArticulatedArms ? makeArmChain({ x: sTopL.x, y: sTopL.y - neckLiftY }, sElL, wrL) : null,
      armR: useArticulatedArms ? makeArmChain({ x: sTopR.x, y: sTopR.y - neckLiftY }, sElR, wrR) : null
    });
  };

  if (category === 'bottoms') {
    renderLayer(garmentInfo, true);
  } else if (category === 'full-outfit' && bottomInfo) {
    renderLayer(bottomInfo, true);
    renderLayer(garmentInfo, false);
  } else {
    renderLayer(garmentInfo, false);
  }

  // Crisp silhouette clip outside the central torso box (prevents punching arm-gap holes in chest/waist)
  if (segMasks) {
    const gd = gCtx.getImageData(0, 0, outW, outH);
    const px = gd.data;
    const mw = segMasks.w, mh = segMasks.h;
    const isShortTop = category !== 'bottoms' && !garmentInfo.hasLongSleeves;
    const coreMinX = Math.min(sTopL.x, sBotL.x) - (isShortTop ? torsoW * 0.04 : -torsoW * 0.05);
    const coreMaxX = Math.max(sTopR.x, sBotR.x) + (isShortTop ? torsoW * 0.04 : -torsoW * 0.05);
    for (let y = 0; y < outH; y++) {
      const v = y / outH;
      for (let x = 0; x < outW; x++) {
        const idx = (y * outW + x) * 4;
        if (px[idx + 3] < 4) continue;
        // Keep central torso solid (prevents pocket/arm air gaps from notching chest/hem corners)
        if (x >= coreMinX && x <= coreMaxX && y >= shMid.y) continue;
        const u = x / outW;
        const bgP = sampleMaskBilinear(segMasks.bg, mw, mh, u, v);
        if (bgP > 0.56) {
          const keep = clamp((0.80 - bgP) / 0.24, 0, 1);
          px[idx + 3] = Math.round(px[idx + 3] * keep * keep);
        }
      }
    }
    gCtx.putImageData(gd, 0, 0);
  }

  // Subtle ambient contact shadow strictly clipped inside fitted foreground body
  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.drawImage(gCanvas, 0, 2);
  ctx.restore();

  // Draw the warped garment layer cleanly
  ctx.drawImage(gCanvas, 0, 0);

  // Foreground occlusion pass: restore face, hair, neck throat & raised forearms over the garment!
  if (segMasks) {
    const baseCanvas = document.createElement('canvas');
    baseCanvas.width = outW; baseCanvas.height = outH;
    const bCtx = baseCanvas.getContext('2d', { willReadFrequently: true });
    bCtx.drawImage(personImg, 0, 0, outW, outH);
    const fgImg = bCtx.getImageData(0, 0, outW, outH);
    const fd = fgImg.data;
    const curImg = ctx.getImageData(0, 0, outW, outH);
    const cd = curImg.data;
    const mw = segMasks.w, mh = segMasks.h;
    const chinYpx = (body.chinY + offY) * outH;
    const shYpx = shMid.y;
    const neckSpanHalf = Math.max(14, body.faceW * outW * 0.46);
    const maxDip = category === 'bottoms' ? 0 : Math.min(torsoW * 0.14, torsoW * ((garmentInfo.collarDipRatio || 0.09) * 0.9 + 0.025));

    for (let y = 0; y < outH; y++) {
      const v = y / outH;
      for (let x = 0; x < outW; x++) {
        const u = x / outW;
        const faceP = sampleMaskBilinear(segMasks.faceSkin, mw, mh, u, v);
        const hairP = sampleMaskBilinear(segMasks.hair, mw, mh, u, v);
        const bodySkinP = sampleMaskBilinear(segMasks.bodySkin, mw, mh, u, v);

        // Keep face & hair on top everywhere, plus natural U-scoop throat inside collar & exposed forearms
        let fgAlpha = Math.max(faceP, hairP);
        if (bodySkinP > 0.32) {
          const dxNorm = Math.abs(x - shMid.x) / neckSpanHalf;
          const scoopFactor = dxNorm < 1 ? (1 - dxNorm * dxNorm) : 0;
          const collarCutY = chinYpx + Math.max(6, (shYpx - chinYpx) * 0.50) + maxDip * scoopFactor;
          const inThroatZone = dxNorm < 1.12 && y <= collarCutY;
          const wrMaxY = Math.max(
            body.leftWrist ? (body.leftWrist.y + offY) * outH : elL.y + torsoW * 0.35,
            body.rightWrist ? (body.rightWrist.y + offY) * outH : elR.y + torsoW * 0.35
          );
          const outsideTorsoHem = x < Math.min(sTopL.x, sBotL.x) - torsoW * 0.06 || x > Math.max(sTopR.x, sBotR.x) + torsoW * 0.06 || y > Math.max(sBotL.y, sBotR.y) + torsoW * 0.18;
          const isHandOrForearm = outsideTorsoHem && (
            garmentInfo.hasLongSleeves
              ? (y > wrMaxY - outH * 0.025)
              : (y > Math.max(elL.y, elR.y))
          );
          if (inThroatZone || isHandOrForearm) {
            fgAlpha = Math.max(fgAlpha, bodySkinP);
          }
        }

        if (fgAlpha > 0.34) {
          const blend = clamp((fgAlpha - 0.34) / 0.38, 0, 1);
          const idx = (y * outW + x) * 4;
          cd[idx] = Math.round(cd[idx] * (1 - blend) + fd[idx] * blend);
          cd[idx + 1] = Math.round(cd[idx + 1] * (1 - blend) + fd[idx + 1] * blend);
          cd[idx + 2] = Math.round(cd[idx + 2] * (1 - blend) + fd[idx + 2] * blend);
        }
      }
    }
    ctx.putImageData(curImg, 0, 0);
  } else {
    // Clean head/chin protection above collar line when segmentation isn't present
    const chinProtectY = clamp((body.chinY + offY) * outH + Math.max(4, body.faceH * outH * 0.04), 0, outH);
    if (chinProtectY > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, outW, chinProtectY);
      ctx.clip();
      ctx.drawImage(personImg, 0, 0, outW, outH);
      ctx.restore();
    }
  }

  return canvas.toDataURL('image/png');
}
