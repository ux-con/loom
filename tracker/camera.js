// Finds your eyes in the camera's picture and tells the page around it where they are: three numbers, in millimetres
// from where you were when it started. Each picture is looked at once and dropped; none is kept, shown or sent.
import { FaceLandmarker, FilesetResolver } from './mediapipe/vision_bundle.mjs';

const video = document.querySelector('video');
const tell = (m) => parent.postMessage({ loom: m }, location.origin);
const APART = 63, VIEW = 70; // eyes this far apart (mm), a camera this wide (degrees): close enough for a page
let rest = null, first = [], seen = null, last = -1;

function look(finder) {
  if (video.currentTime !== last && video.readyState >= 2) {
    last = video.currentTime;
    const r = finder.detectForVideo(video, performance.now()), f = r.faceLandmarks && r.faceLandmarks[0];
    if (!f || f.length < 478) { if (seen !== false) tell({ state: 'lost' }); seen = false; } else {
      const w = video.videoWidth, h = video.videoHeight, a = f[468], b = f[473];
      const m = r.facialTransformationMatrixes && r.facialTransformationMatrixes[0] && r.facialTransformationMatrixes[0].data;
      const turn = m ? Math.max(0.5, Math.hypot(m[0], m[1]) / (Math.hypot(m[0], m[1], m[2]) || 1)) : 1; // a turned head isn't a far one
      const lens = w / 2 / Math.tan((VIEW * Math.PI) / 360);
      const z = (APART * lens * turn) / Math.max(4, Math.hypot((a.x - b.x) * w, (a.y - b.y) * h));
      const p = { x: -((a.x + b.x) / 2 - 0.5) * w * z / lens, y: ((a.y + b.y) / 2 - 0.5) * h * z / lens, z };
      if (!rest) { first.push(p); if (first.length >= 8) rest = ['x', 'y'].reduce((o, k) => ({ ...o, [k]: first.reduce((s, q) => s + q[k], 0) / first.length }), {}); }
      if (rest) { seen = true; tell({ state: 'eye', x: p.x - rest.x, y: p.y - rest.y, z: p.z }); }
    }
  }
  requestAnimationFrame(() => look(finder));
}

(async () => {
  try {
    video.srcObject = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } } });
    video.play().catch(() => {});
    tell({ state: 'loading' });
    const files = await FilesetResolver.forVisionTasks(new URL('./mediapipe/wasm', import.meta.url).href);
    const make = (delegate) => FaceLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: new URL('./mediapipe/face_landmarker.task', import.meta.url).href, delegate }, runningMode: 'VIDEO', numFaces: 1, outputFacialTransformationMatrixes: true });
    const finder = await make('GPU').catch(() => make('CPU'));
    tell({ state: 'lost' });
    look(finder);
  } catch (e) { tell({ state: 'failed', why: e && e.name }); }
})();
