import { ClearPanoTourData } from '@/services/scene-search-service';

/**
 * Generates a self-contained WebGL 360° equirectangular panorama viewer for
 * ClearPano tour JSON with:
 *  - Background preloading of neighboring scenes for zero-delay transitions
 *  - Two-phase cinematic walkthrough transitions (smooth turn toward doorway +
 *    3D perspective dolly-zoom morph with radial motion & direction alignment)
 *  - Guided auto-walkthrough ("Play Tour") mode so scenes flow like a video
 */
export function buildClearPanoViewerHtml(
  tour: ClearPanoTourData,
  initialSceneId?: string
): string {
  const safeTourJson = JSON.stringify(tour).replace(/<\//g, '<\\/');
  const safeInitialId = JSON.stringify(
    initialSceneId || tour.startingPanoramaId || tour.scenes[0]?.id || ''
  );

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html, body {
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: #070510;
    color: #fff;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    touch-action: none;
    user-select: none;
  }
  canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    cursor: grab;
  }
  canvas:active { cursor: grabbing; }
  #hotspots {
    position: absolute;
    inset: 0;
    pointer-events: none;
    overflow: hidden;
    transition: opacity 0.22s ease;
  }
  .hotspot {
    position: absolute;
    width: 48px;
    height: 32px;
    margin-left: -24px;
    margin-top: -16px;
    cursor: pointer;
    pointer-events: auto;
    transition: transform 0.18s ease;
  }
  .hotspot:hover { transform: scale(1.16); }
  .hotspot.area {
    width: 132px;
    height: 70px;
    margin-left: -66px;
    margin-top: -35px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
  }
  .hotspot.area svg {
    width: 36px;
    height: 26px;
    filter: drop-shadow(0 2px 6px rgba(0,0,0,0.75));
  }
  .hotspot.area .scene-name {
    color: #fff;
    font-size: 12px;
    font-weight: 700;
    text-shadow: 0 1px 6px rgba(0,0,0,0.9);
    white-space: nowrap;
  }
  .hotspot.info {
    width: 34px;
    height: 34px;
    margin-left: -17px;
    margin-top: -17px;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.94);
    color: #111827;
    display: flex;
    align-items: center;
    justify-content: center;
    font-weight: 800;
    font-style: italic;
    font-size: 17px;
    box-shadow: 0 4px 16px rgba(0,0,0,0.45);
    border: 2px solid rgba(124, 58, 237, 0.75);
  }
  #scene-indicator {
    position: absolute;
    top: 14px;
    left: 14px;
    background: rgba(10, 8, 22, 0.88);
    border: 1px solid rgba(196, 170, 255, 0.35);
    padding: 7px 14px;
    border-radius: 999px;
    font-size: 13px;
    font-weight: 700;
    color: #fff;
    pointer-events: none;
    z-index: 20;
    box-shadow: 0 4px 12px rgba(0,0,0,0.35);
  }
  #walk-controls {
    position: absolute;
    top: 14px;
    right: 14px;
    display: flex;
    align-items: center;
    gap: 6px;
    z-index: 25;
  }
  .walk-btn {
    border: 1px solid rgba(196, 170, 255, 0.35);
    background: rgba(12, 9, 28, 0.90);
    color: #fff;
    border-radius: 999px;
    height: 34px;
    padding: 0 12px;
    font-size: 12px;
    font-weight: 700;
    cursor: pointer;
    display: flex;
    align-items: center;
    gap: 6px;
    box-shadow: 0 3px 10px rgba(0,0,0,0.35);
    transition: background 0.15s ease, transform 0.12s ease;
  }
  .walk-btn:hover { background: rgba(124, 58, 237, 0.65); }
  .walk-btn:active { transform: scale(0.96); }
  .walk-btn.playing {
    background: linear-gradient(135deg, #7C3AED, #C026D3);
    border-color: rgba(255,255,255,0.45);
  }
  .walk-btn.icon-only {
    width: 34px;
    padding: 0;
    justify-content: center;
    font-size: 15px;
  }
  #scene-strip {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    background: linear-gradient(to top, rgba(6,5,14,0.92), rgba(6,5,14,0.45), transparent);
    padding: 16px 14px 12px;
    display: flex;
    gap: 10px;
    overflow-x: auto;
    z-index: 20;
  }
  #scene-strip::-webkit-scrollbar { height: 5px; }
  #scene-strip::-webkit-scrollbar-thumb {
    background: rgba(196, 170, 255, 0.35);
    border-radius: 4px;
  }
  .thumb-card {
    flex: 0 0 auto;
    width: 108px;
    cursor: pointer;
    border-radius: 10px;
    overflow: hidden;
    border: 2px solid rgba(255,255,255,0.18);
    background: rgba(15,12,30,0.9);
    transition: transform 0.15s ease, border-color 0.15s ease;
  }
  .thumb-card:hover { transform: translateY(-2px); border-color: rgba(196,170,255,0.65); }
  .thumb-card.active {
    border-color: #9B5CFF;
    box-shadow: 0 0 18px rgba(155,92,255,0.65);
  }
  .thumb-card img {
    width: 100%;
    height: 54px;
    object-fit: cover;
    display: block;
    background: #141126;
  }
  .thumb-label {
    padding: 5px 6px;
    font-size: 11px;
    font-weight: 700;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    text-align: center;
    color: rgba(255,255,255,0.92);
  }
  #loading-badge {
    position: absolute;
    top: 56px;
    right: 14px;
    background: rgba(10, 8, 22, 0.85);
    border: 1px solid rgba(196,170,255,0.3);
    padding: 6px 12px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 700;
    color: #C4AAFF;
    z-index: 25;
    display: none;
  }
  #info-modal {
    position: fixed;
    inset: 0;
    background: rgba(5, 4, 12, 0.84);
    display: none;
    align-items: center;
    justify-content: center;
    padding: 20px;
    z-index: 50;
  }
  #info-box {
    width: 100%;
    max-width: 420px;
    background: #140E29;
    border: 1px solid rgba(196, 170, 255, 0.35);
    border-radius: 18px;
    padding: 20px;
    box-shadow: 0 20px 60px rgba(0,0,0,0.65);
  }
  #info-title {
    font-size: 16px;
    font-weight: 800;
    color: #C4AAFF;
    margin-bottom: 8px;
  }
  #info-content {
    font-size: 13px;
    line-height: 1.55;
    color: rgba(255,255,255,0.88);
    white-space: pre-line;
    max-height: 55vh;
    overflow-y: auto;
  }
  #info-close {
    margin-top: 14px;
    width: 100%;
    border: none;
    background: #7C3AED;
    color: #fff;
    padding: 10px;
    border-radius: 10px;
    font-weight: 700;
    cursor: pointer;
  }
</style>
</head>
<body>
  <canvas id="canvas"></canvas>
  <div id="hotspots"></div>
  <div id="scene-indicator">Loading...</div>
  <div id="walk-controls">
    <button id="btn-prev" class="walk-btn icon-only" title="Previous scene">&#8249;</button>
    <button id="btn-play" class="walk-btn" title="Smooth guided video walkthrough">&#9654; Play Tour</button>
    <button id="btn-next" class="walk-btn icon-only" title="Next scene">&#8250;</button>
  </div>
  <div id="loading-badge">Loading 360° panorama...</div>
  <div id="scene-strip"></div>

  <div id="info-modal">
    <div id="info-box">
      <div id="info-title">Info</div>
      <div id="info-content"></div>
      <button id="info-close">Close</button>
    </div>
  </div>

<script>
(function() {
  const TOUR = ${safeTourJson};
  const INITIAL_ID = ${safeInitialId};
  const SCENES = (TOUR.scenes || []).filter(s => !s.isFloorPlan);
  const PI = Math.PI;
  const IS_MOBILE = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '') || window.innerWidth <= 768;

  let currentSceneId = null;
  let gl, program, tex1, tex2, quadBuf;
  let yaw = 0, pitch = 0, fov = 90;
  let yawFrom = 0, pitchFrom = 0;
  let fov1 = 90, fov2 = 90;
  let tex1Shift = 0;
  let blend = 0;
  let motionBlur = 0;
  let isTransitioning = false;
  let queuedScene = null;
  let needsRender = true;

  let isDragging = false;
  let lastX = 0, lastY = 0;
  let velYaw = 0, velPitch = 0;
  let pinchDist = 0, pinchFov = 90;

  let isAutoPlaying = false;
  let autoPlayTimer = null;

  const imgCache = {};
  const inflightCache = {};
  let gpuMaxTex = null;

  // Full-screen quad raycast shaders allow independent 3D perspective FOV
  // (authentic forward dolly-zoom + radial motion blur) on both scenes during morph!
  const vsSrc = \`
    attribute vec2 aPos;
    varying vec2 vNdc;
    void main() {
      vNdc = aPos;
      gl_Position = vec4(aPos, 0.0, 1.0);
    }
  \`;

  const fsSrc = \`
    precision mediump float;
    varying vec2 vNdc;
    uniform sampler2D uTex1;
    uniform sampler2D uTex2;
    uniform mat3 uInvView1;
    uniform mat3 uInvView2;
    uniform float uFov1;
    uniform float uFov2;
    uniform float uAspect;
    uniform float uBlend;
    uniform float uTex1Shift;
    uniform float uMotionBlur;

    const float TWO_PI = 6.28318530718;
    const float PI_VAL = 3.14159265359;

    vec2 dirToEquirect(vec3 dir, float shiftU) {
      vec3 d = normalize(dir);
      float theta = acos(clamp(d.y, -1.0, 1.0));
      float phi = atan(d.x, d.z);
      float u = 1.0 - fract(phi / TWO_PI + shiftU);
      float v = theta / PI_VAL;
      return vec2(u, v);
    }

    vec3 sampleDollyBlur(sampler2D tex, vec2 ndc, mat3 invView, float fovDeg, float shiftU, float blurAmt) {
      float tanHalf = tan(radians(fovDeg) * 0.5);
      if (blurAmt <= 0.001) {
        vec3 rd = normalize(vec3(ndc.x * uAspect * tanHalf, ndc.y * tanHalf, -1.0));
        return texture2D(tex, dirToEquirect(invView * rd, shiftU)).rgb;
      }
      // Subtle 4-tap radial dolly motion blur along optical flow toward screen center
      vec3 acc = vec3(0.0);
      for (int i = 0; i < 4; i++) {
        float t = float(i) / 3.0 - 0.5;
        vec2 p = ndc * (1.0 - t * blurAmt);
        vec3 rd = normalize(vec3(p.x * uAspect * tanHalf, p.y * tanHalf, -1.0));
        acc += texture2D(tex, dirToEquirect(invView * rd, shiftU)).rgb;
      }
      return acc * 0.25;
    }

    void main() {
      vec3 col1 = sampleDollyBlur(uTex1, vNdc, uInvView1, uFov1, uTex1Shift, uMotionBlur);
      if (uBlend <= 0.001) {
        gl_FragColor = vec4(col1, 1.0);
        return;
      }
      vec3 col2 = sampleDollyBlur(uTex2, vNdc, uInvView2, uFov2, 0.0, uMotionBlur * 0.65);
      if (uBlend >= 0.999) {
        gl_FragColor = vec4(col2, 1.0);
        return;
      }
      gl_FragColor = vec4(mix(col1, col2, uBlend), 1.0);
    }
  \`;

  function wrapDeg(a) {
    return ((((a + 180) % 360) + 360) % 360) - 180;
  }

  function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  function easeOutQuint(t) {
    return 1 - Math.pow(1 - t, 5);
  }

  function getImageUrl(scene) {
    return scene.webpUrl || scene.editedImageUrl || scene.imageUrl || scene.thumbnailWebpUrl || scene.thumbnailUrl || '';
  }

  function getThumbUrl(scene) {
    return scene.thumbnailWebpUrl || scene.thumbnailUrl || getImageUrl(scene);
  }

  function sceneDisplayLabel(scene) {
    const info = (scene.hotspots || []).find(h => h.type === 'info');
    if (info && /^scene\\s*\\d+$/i.test(scene.name || '')) {
      const desc = (info.description || '').split(/[\\n,]/)[0].trim();
      const shortDesc = desc.length > 22 ? desc.slice(0, 20) + '...' : desc;
      return scene.name + ' · ' + (info.title ? info.title + ' ' : '') + shortDesc;
    }
    return scene.name || 'Scene';
  }

  // Inverse of ClearPano's viewMatrix (transpose of orthonormal 3x3 rotation matrix)
  function invViewMatrix3(yDeg, pDeg) {
    const yr = yDeg * PI / 180;
    const pr = pDeg * PI / 180;
    const cy = Math.cos(yr), sy = Math.sin(yr);
    const cp = Math.cos(pr), sp = Math.sin(pr);
    // Column-major transpose of viewMatrix3:
    return new Float32Array([
      cy,      0,   sy,
      sy * sp, cp, -cy * sp,
     -sy * cp, sp,  cy * cp
    ]);
  }

  function viewMatrix4(yDeg, pDeg) {
    const yr = yDeg * PI / 180;
    const pr = pDeg * PI / 180;
    const cy = Math.cos(yr), sy = Math.sin(yr);
    const cp = Math.cos(pr), sp = Math.sin(pr);
    return new Float32Array([
      cy, sy * sp, -sy * cp, 0,
      0,  cp,       sp,      0,
      sy, -cy * sp, cy * cp, 0,
      0,  0,        0,       1
    ]);
  }

  function fitForGpu(img) {
    if (!gl) return img;
    if (gpuMaxTex === null) gpuMaxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE) || 4096;
    const cap = IS_MOBILE ? Math.min(gpuMaxTex, 2048) : gpuMaxTex;
    if (img.width <= cap && img.height <= cap) return img;
    const scale = Math.min(cap / img.width, cap / img.height);
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.floor(img.width * scale));
    c.height = Math.max(1, Math.floor(img.height * scale));
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c;
  }

  function fetchPanorama(url, showBadge) {
    if (!url) return Promise.resolve(null);
    if (imgCache[url]) return Promise.resolve(imgCache[url]);
    if (inflightCache[url]) return inflightCache[url];

    const badge = document.getElementById('loading-badge');
    if (showBadge) badge.style.display = 'block';

    inflightCache[url] = new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        const fitted = fitForGpu(img);
        imgCache[url] = fitted;
        delete inflightCache[url];
        if (showBadge) badge.style.display = 'none';
        resolve(fitted);
      };
      img.onerror = () => {
        delete inflightCache[url];
        if (showBadge) badge.style.display = 'none';
        resolve(null);
      };
      img.src = url;
    });
    return inflightCache[url];
  }

  function uploadTexture(source, targetTex) {
    if (!source) return;
    gl.bindTexture(gl.TEXTURE_2D, targetTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    needsRender = true;
  }

  function preloadNeighbors(scene) {
    if (!scene) return;
    const targets = new Set();
    const idx = SCENES.findIndex(s => s.id === scene.id);
    if (IS_MOBILE) {
      // On mobile, preload only the immediate next scene to conserve RAM & decode CPU
      if (idx >= 0 && SCENES[idx + 1]) targets.add(SCENES[idx + 1].id);
    } else {
      (scene.hotspots || []).forEach(hs => {
        if (hs.type === 'navigation' && hs.targetSceneId) targets.add(hs.targetSceneId);
      });
      if (idx >= 0) {
        if (SCENES[idx + 1]) targets.add(SCENES[idx + 1].id);
        if (SCENES[idx - 1]) targets.add(SCENES[idx - 1].id);
      }
    }
    targets.forEach(tid => {
      const s = SCENES.find(sc => sc.id === tid);
      if (s) fetchPanorama(getImageUrl(s), false);
    });
  }

  function showInfo(title, content) {
    stopAutoPlay();
    document.getElementById('info-title').textContent = title || 'Room Info';
    document.getElementById('info-content').textContent = content || '';
    document.getElementById('info-modal').style.display = 'flex';
  }

  function renderHotspots(scene) {
    const wrap = document.getElementById('hotspots');
    wrap.innerHTML = '';
    (scene.hotspots || []).forEach(hs => {
      if (hs.type === 'info') {
        const el = document.createElement('div');
        el.className = 'hotspot info';
        el.textContent = 'i';
        el.dataset.yaw = hs.position?.yaw || 0;
        el.dataset.pitch = hs.position?.pitch || 0;
        el.addEventListener('click', (e) => { e.stopPropagation(); showInfo(hs.title, hs.description); });
        el.addEventListener('touchend', (e) => { e.preventDefault(); e.stopPropagation(); showInfo(hs.title, hs.description); });
        wrap.appendChild(el);
      } else if (hs.type === 'navigation' && hs.targetSceneId) {
        const target = SCENES.find(s => s.id === hs.targetSceneId);
        if (!target) return;
        const isArea = hs.style === 'area';
        const el = document.createElement('div');
        el.className = isArea ? 'hotspot area' : 'hotspot';
        if (isArea) {
          el.innerHTML = '<svg viewBox="0 0 100 65"><polyline points="15,50 50,15 85,50" fill="none" stroke="rgba(255,255,255,0.95)" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/></svg><span class="scene-name">' + (target.name || 'Next') + '</span>';
        } else {
          el.innerHTML = '<svg viewBox="0 0 140 90"><ellipse cx="70" cy="45" rx="65" ry="40" fill="rgba(255,255,255,0.22)" stroke="rgba(255,255,255,0.92)" stroke-width="4"/><ellipse cx="70" cy="45" rx="38" ry="22" fill="rgba(255,255,255,0.9)"/></svg>';
        }
        el.dataset.yaw = hs.position?.yaw || 0;
        el.dataset.pitch = hs.position?.pitch || 0;
        el.addEventListener('click', (e) => {
          e.stopPropagation();
          stopAutoPlay();
          goToScene(hs.targetSceneId, true, hs);
        });
        el.addEventListener('touchend', (e) => {
          e.preventDefault();
          e.stopPropagation();
          stopAutoPlay();
          goToScene(hs.targetSceneId, true, hs);
        });
        wrap.appendChild(el);
      }
    });
  }

  function updateHotspots() {
    const canvas = document.getElementById('canvas');
    const aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
    const activeFov = isTransitioning ? fov1 : fov;
    const f = 1.0 / Math.tan((activeFov * PI / 180) / 2);
    const view = viewMatrix4(isTransitioning ? yawFrom : yaw, isTransitioning ? pitchFrom : pitch);

    document.querySelectorAll('.hotspot').forEach(el => {
      const hy = parseFloat(el.dataset.yaw) * PI / 180;
      const hp = parseFloat(el.dataset.pitch) * PI / 180;
      const x = -Math.cos(hp) * Math.sin(hy);
      const y = Math.sin(hp);
      const z = -Math.cos(hp) * Math.cos(hy);
      const vx = view[0]*x + view[4]*y + view[8]*z;
      const vy = view[1]*x + view[5]*y + view[9]*z;
      const vz = view[2]*x + view[6]*y + view[10]*z;
      if (vz >= 0) {
        el.style.visibility = 'hidden';
        el.style.pointerEvents = 'none';
        return;
      }
      const px = (vx / -vz) * f / aspect;
      const py = (vy / -vz) * f;
      el.style.left = ((px + 1) * 0.5 * canvas.clientWidth) + 'px';
      el.style.top = ((1 - py) * 0.5 * canvas.clientHeight) + 'px';
      el.style.visibility = 'visible';
      el.style.pointerEvents = 'auto';
    });
  }

  function updateThumbStrip() {
    document.querySelectorAll('.thumb-card').forEach(card => {
      const active = card.dataset.sceneId === currentSceneId;
      card.classList.toggle('active', active);
      if (active) card.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    });
  }

  function turnCameraSmooth(toYaw, toPitch, duration) {
    const fromYaw = yaw, fromPitch = pitch;
    const dYaw = wrapDeg(toYaw - fromYaw);
    const t0 = performance.now();
    return new Promise(resolve => {
      function step() {
        const raw = Math.min((performance.now() - t0) / duration, 1);
        const e = easeInOutCubic(raw);
        yaw = wrapDeg(fromYaw + dYaw * e);
        pitch = fromPitch + (toPitch - fromPitch) * e;
        needsRender = true;
        if (raw < 1) requestAnimationFrame(step);
        else resolve();
      }
      step();
    });
  }

  async function goToScene(sceneId, notifyParent, clickedHotspot) {
    const targetScene = SCENES.find(s => s.id === sceneId) || SCENES[0];
    if (!targetScene) return;
    if (isTransitioning) {
      queuedScene = { sceneId: targetScene.id, notifyParent, clickedHotspot };
      return;
    }
    if (currentSceneId === targetScene.id) return;

    const fromScene = SCENES.find(s => s.id === currentSceneId) || null;
    const firstLoad = currentSceneId === null;

    if (firstLoad) {
      currentSceneId = targetScene.id;
      document.getElementById('scene-indicator').textContent = sceneDisplayLabel(targetScene);
      updateThumbStrip();
      const img = await fetchPanorama(getImageUrl(targetScene), true);
      uploadTexture(img, tex1);
      yaw = -(targetScene.initialViewDirection?.yaw || 0);
      pitch = targetScene.initialViewDirection?.pitch || 0;
      fov1 = fov;
      fov2 = fov;
      renderHotspots(targetScene);
      preloadNeighbors(targetScene);
      return;
    }

    // Find physical hotspot connection if user used bottom strip / next button / search
    const forwardLink = clickedHotspot || (fromScene?.hotspots || []).find(
      h => h.type === 'navigation' && h.targetSceneId === targetScene.id
    );
    const returnLink = (targetScene.hotspots || []).find(
      h => h.type === 'navigation' && h.targetSceneId === fromScene?.id
    );

    isTransitioning = true;
    velYaw = 0;
    velPitch = 0;
    document.getElementById('hotspots').style.opacity = '0';

    // Phase 1: Turn smoothly toward doorway/corridor while fetching next scene panorama
    const imgPromise = fetchPanorama(getImageUrl(targetScene), !imgCache[getImageUrl(targetScene)]);
    const turnPromise = forwardLink
      ? turnCameraSmooth(-forwardLink.position.yaw, Math.max(-18, Math.min(18, (forwardLink.position.pitch || 0) * 0.35)), 240)
      : Promise.resolve();

    const [nextImg] = await Promise.all([imgPromise, turnPromise]);
    uploadTexture(nextImg, tex2);

    // Phase 2: Align camera direction + run 3D forward dolly-zoom video transition
    yawFrom = yaw;
    pitchFrom = pitch;

    let arrivalYaw;
    if (forwardLink && returnLink && isFinite(Number(returnLink.position?.yaw))) {
      // Face the exact same physical corridor direction we were walking!
      const walkDataYaw = wrapDeg(Number(returnLink.position.yaw) + 180);
      arrivalYaw = -walkDataYaw;
      tex1Shift = 0;
    } else {
      arrivalYaw = -(targetScene.initialViewDirection?.yaw || 0);
      tex1Shift = 0;
    }
    const arrivalPitch = targetScene.initialViewDirection?.pitch || 0;

    // Update UI & parent immediately on glide start so user sees target scene active
    currentSceneId = targetScene.id;
    document.getElementById('scene-indicator').textContent = sceneDisplayLabel(targetScene);
    updateThumbStrip();

    if (notifyParent && window.parent) {
      try {
        window.parent.postMessage({ type: 'CLEARPANO_SCENE_CHANGE', sceneId: targetScene.id, sceneName: targetScene.name }, '*');
      } catch {}
    }

    const baseFov = fov;
    const t0 = performance.now();
    const duration = forwardLink ? 720 : 540;

    await new Promise(resolve => {
      function step() {
        const raw = Math.min((performance.now() - t0) / duration, 1);
        const eased = easeInOutCubic(raw);
        const settle = easeOutQuint(raw);

        // Outgoing panorama zooms smoothly forward into the doorway;
        // incoming panorama rushes slightly forward into crisp resting FOV
        fov1 = baseFov * (1 - 0.38 * eased);
        fov2 = baseFov * (1.20 - 0.20 * settle);

        // Keep new scene camera fixed at arrival heading during crossfade
        yaw = arrivalYaw;
        pitch = arrivalPitch;

        // Smooth S-curve crossfade + optical dolly blur peaking mid-step
        blend = eased;
        motionBlur = Math.sin(raw * PI) * (forwardLink ? 0.055 : 0.032);
        needsRender = true;

        if (raw < 1) {
          requestAnimationFrame(step);
        } else {
          resolve();
        }
      }
      step();
    });

    // Swap tex2 -> tex1 cleanly
    const tmp = tex1; tex1 = tex2; tex2 = tmp;
    blend = 0;
    motionBlur = 0;
    tex1Shift = 0;
    fov1 = fov;
    fov2 = fov;
    yaw = arrivalYaw;
    pitch = arrivalPitch;
    isTransitioning = false;

    renderHotspots(targetScene);
    document.getElementById('hotspots').style.opacity = '1';
    needsRender = true;
    preloadNeighbors(targetScene);

    if (queuedScene) {
      const next = queuedScene;
      queuedScene = null;
      goToScene(next.sceneId, next.notifyParent, next.clickedHotspot);
    }
  }

  function stepScene(delta) {
    if (!SCENES.length) return;
    const idx = Math.max(0, SCENES.findIndex(s => s.id === currentSceneId));
    const nextIdx = (idx + delta + SCENES.length) % SCENES.length;
    goToScene(SCENES[nextIdx].id, true);
  }

  function updatePlayButton() {
    const btn = document.getElementById('btn-play');
    if (isAutoPlaying) {
      btn.classList.add('playing');
      btn.innerHTML = '&#10074;&#10074; Pause Tour';
    } else {
      btn.classList.remove('playing');
      btn.innerHTML = '&#9654; Play Tour';
    }
  }

  function stopAutoPlay() {
    if (!isAutoPlaying) return;
    isAutoPlaying = false;
    if (autoPlayTimer) {
      clearTimeout(autoPlayTimer);
      autoPlayTimer = null;
    }
    updatePlayButton();
  }

  async function runAutoPlayStep() {
    if (!isAutoPlaying || SCENES.length < 2) return;
    const idx = Math.max(0, SCENES.findIndex(s => s.id === currentSceneId));
    const nextScene = SCENES[(idx + 1) % SCENES.length];
    await goToScene(nextScene.id, true);
    if (!isAutoPlaying) return;
    autoPlayTimer = setTimeout(runAutoPlayStep, 2300);
  }

  function toggleAutoPlay() {
    if (isAutoPlaying) {
      stopAutoPlay();
      return;
    }
    isAutoPlaying = true;
    updatePlayButton();
    autoPlayTimer = setTimeout(runAutoPlayStep, 700);
  }

  function buildStrip() {
    const strip = document.getElementById('scene-strip');
    strip.innerHTML = '';
    SCENES.forEach(scene => {
      const card = document.createElement('div');
      card.className = 'thumb-card' + (scene.id === currentSceneId ? ' active' : '');
      card.dataset.sceneId = scene.id;
      const img = document.createElement('img');
      img.src = getThumbUrl(scene);
      img.alt = scene.name;
      const label = document.createElement('div');
      label.className = 'thumb-label';
      label.textContent = sceneDisplayLabel(scene);
      card.appendChild(img);
      card.appendChild(label);
      card.addEventListener('click', () => {
        stopAutoPlay();
        goToScene(scene.id, true);
      });
      strip.appendChild(card);
    });
  }

  function resize() {
    const canvas = document.getElementById('canvas');
    const w = window.innerWidth, h = window.innerHeight;
    const rawDpr = window.devicePixelRatio || 1;
    const dpr = IS_MOBILE ? Math.min(rawDpr, 1.5) : Math.min(rawDpr, 2);
    canvas.width = Math.max(1, Math.floor(w * dpr));
    canvas.height = Math.max(1, Math.floor(h * dpr));
    if (gl) gl.viewport(0, 0, canvas.width, canvas.height);
    needsRender = true;
  }

  function renderLoop() {
    if (gl) {
      let hasMotion = false;
      if (!isDragging && !isTransitioning) {
        if (Math.abs(velYaw) > 0.004 || Math.abs(velPitch) > 0.004) {
          yaw = wrapDeg(yaw + velYaw);
          pitch = Math.max(-85, Math.min(85, pitch + velPitch));
          velYaw *= 0.88;
          velPitch *= 0.88;
          hasMotion = true;
        } else {
          velYaw = 0;
          velPitch = 0;
          if (isAutoPlaying) {
            yaw = wrapDeg(yaw + 0.06);
            hasMotion = true;
          }
        }
      }

      if (needsRender || isDragging || isTransitioning || hasMotion) {
        needsRender = false;
        const canvas = document.getElementById('canvas');
        const aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
        gl.clearColor(0.03, 0.02, 0.06, 1);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.useProgram(program);

        const inv1 = invViewMatrix3(isTransitioning ? yawFrom : yaw, isTransitioning ? pitchFrom : pitch);
        const inv2 = invViewMatrix3(yaw, pitch);

        gl.uniformMatrix3fv(gl.getUniformLocation(program, 'uInvView1'), false, inv1);
        gl.uniformMatrix3fv(gl.getUniformLocation(program, 'uInvView2'), false, inv2);
        gl.uniform1f(gl.getUniformLocation(program, 'uFov1'), isTransitioning ? fov1 : fov);
        gl.uniform1f(gl.getUniformLocation(program, 'uFov2'), isTransitioning ? fov2 : fov);
        gl.uniform1f(gl.getUniformLocation(program, 'uAspect'), aspect);
        gl.uniform1f(gl.getUniformLocation(program, 'uBlend'), blend);
        gl.uniform1f(gl.getUniformLocation(program, 'uTex1Shift'), tex1Shift);
        gl.uniform1f(gl.getUniformLocation(program, 'uMotionBlur'), motionBlur);

        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex1);
        gl.uniform1i(gl.getUniformLocation(program, 'uTex1'), 0);
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex2);
        gl.uniform1i(gl.getUniformLocation(program, 'uTex2'), 1);

        const posLoc = gl.getAttribLocation(program, 'aPos');
        gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
        gl.enableVertexAttribArray(posLoc);
        gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

        gl.drawArrays(gl.TRIANGLES, 0, 6);
        if (!isTransitioning) updateHotspots();
      }
    }
    requestAnimationFrame(renderLoop);
  }

  function init() {
    const canvas = document.getElementById('canvas');
    gl = canvas.getContext('webgl', { antialias: true });
    if (!gl) return;

    const compile = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    };
    program = gl.createProgram();
    gl.attachShader(program, compile(gl.VERTEX_SHADER, vsSrc));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fsSrc));
    gl.linkProgram(program);
    gl.useProgram(program);

    quadBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1,-1, 1,-1, -1,1, -1,1, 1,-1, 1,1]),
      gl.STATIC_DRAW
    );

    const makeTex = () => {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([10, 8, 20, 255]));
      return t;
    };
    tex1 = makeTex();
    tex2 = makeTex();
    resize();
    window.addEventListener('resize', resize);

    canvas.addEventListener('mousedown', (e) => {
      stopAutoPlay();
      isDragging = true;
      velYaw = velPitch = 0;
      lastX = e.clientX;
      lastY = e.clientY;
    });
    window.addEventListener('mousemove', (e) => {
      if (!isDragging || isTransitioning) return;
      const dx = e.clientX - lastX, dy = e.clientY - lastY;
      const sens = 0.16 * (fov / 90);
      velYaw = -dx * sens;
      velPitch = -dy * sens;
      yaw = wrapDeg(yaw + velYaw);
      pitch = Math.max(-85, Math.min(85, pitch + velPitch));
      lastX = e.clientX; lastY = e.clientY;
    });
    window.addEventListener('mouseup', () => { isDragging = false; });
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      fov = Math.max(50, Math.min(115, fov + e.deltaY * 0.05));
      needsRender = true;
    }, { passive: false });

    canvas.addEventListener('touchstart', (e) => {
      stopAutoPlay();
      if (e.touches.length === 1) {
        isDragging = true;
        velYaw = velPitch = 0;
        lastX = e.touches[0].clientX;
        lastY = e.touches[0].clientY;
      } else if (e.touches.length === 2) {
        isDragging = false;
        pinchDist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
        pinchFov = fov;
      }
    }, { passive: true });
    canvas.addEventListener('touchmove', (e) => {
      e.preventDefault();
      if (e.touches.length === 1 && isDragging && !isTransitioning) {
        const dx = e.touches[0].clientX - lastX, dy = e.touches[0].clientY - lastY;
        const sens = 0.22 * (fov / 90);
        velYaw = -dx * sens;
        velPitch = -dy * sens;
        yaw = wrapDeg(yaw + velYaw);
        pitch = Math.max(-85, Math.min(85, pitch + velPitch));
        lastX = e.touches[0].clientX;
        lastY = e.touches[0].clientY;
      } else if (e.touches.length === 2 && pinchDist > 0) {
        const dist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
        fov = Math.max(50, Math.min(115, pinchFov * (pinchDist / dist)));
        needsRender = true;
      }
    }, { passive: false });
    canvas.addEventListener('touchend', () => { isDragging = false; });

    document.getElementById('btn-prev').addEventListener('click', () => { stopAutoPlay(); stepScene(-1); });
    document.getElementById('btn-next').addEventListener('click', () => { stopAutoPlay(); stepScene(1); });
    document.getElementById('btn-play').addEventListener('click', toggleAutoPlay);

    document.getElementById('info-close').addEventListener('click', () => {
      document.getElementById('info-modal').style.display = 'none';
    });
    document.getElementById('info-modal').addEventListener('click', (e) => {
      if (e.target.id === 'info-modal') document.getElementById('info-modal').style.display = 'none';
    });

    window.addEventListener('message', (e) => {
      if (!e.data) return;
      if (e.data.type === 'GO_TO_SCENE' && e.data.sceneId) {
        stopAutoPlay();
        goToScene(e.data.sceneId, false);
      } else if (e.data.type === 'TOGGLE_AUTOPLAY') {
        toggleAutoPlay();
      }
    });

    buildStrip();
    goToScene(INITIAL_ID, false);
    renderLoop();
  }

  init();
})();
</script>
</body>
</html>`;
}
