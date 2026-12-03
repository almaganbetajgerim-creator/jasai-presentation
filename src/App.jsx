import { useEffect, useRef, useState, useCallback } from 'react';
import { transitions, stops, works, links, photos, events } from './media.config.js';
import { FrameStore } from './frames.js';
import Player from './Player.jsx';
import IQadamPanel from './IQadamPanel.jsx';
import Simulator from './Simulator.jsx';
import Events from './Events.jsx';

// Виртуалды жол: әр аялдамада DW ұзындықтағы «тұрақты аймақ», аялдамалар арасында TR ұзындықтағы өту.
// Бірлік — экран биіктігі (1 = бір экран биіктігіндей айналдыру).
const DW = 0.5, TR = 1.25;
const N = stops.length;
const S = stops.map((_, k) => k * (DW + TR));
const C = S.map((s) => s + DW / 2);
const TOTAL = S[N - 1] + DW;
const FW = 1280, FH = 720;
const base = import.meta.env.BASE_URL;
const SMOOTH = 5.5; // камераның инерциясы: аз болса — жұмсағырақ

function camOf(v) {
  for (let k = 0; k < N; k++) {
    if (v <= S[k] + DW) return k;
    if (k < N - 1 && v < S[k + 1]) return k + (v - S[k] - DW) / TR;
  }
  return N - 1;
}
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const ease = (x) => x * x * (3 - 2 * x); // өту басы мен соңын жұмсарту
function nearestIdx(v) {
  let best = 0;
  C.forEach((c, k) => { if (Math.abs(c - v) < Math.abs(C[best] - v)) best = k; });
  return best;
}
// Кадрды экранға орналастыру: әдетте cover; тар экранда сахнаның басты нысаны (span) толық сыюы үшін кішірейеді
function coverRect(W, H, focus, span = 1) {
  const cover = Math.max(W / FW, H / FH);
  const s = Math.min(cover, W / (FW * span));
  const dw = FW * s, dh = FH * s;
  const oy = dh >= H ? (H - dh) / 2 : (H - dh) * 0.42;
  return { ox: clamp(W / 2 - focus * dw, W - dw, 0), oy, dw, dh, letter: dh < H - 1 };
}

const IconExpand = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="square">
    <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
  </svg>
);
const IconCollapse = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="square">
    <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />
  </svg>
);
const IconList = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
    <path d="M8 6h12M8 12h12M8 18h12" /><circle cx="4" cy="6" r=".6" fill="currentColor" /><circle cx="4" cy="12" r=".6" fill="currentColor" /><circle cx="4" cy="18" r=".6" fill="currentColor" />
  </svg>
);
const ArrowDown = () => (
  <svg viewBox="0 0 16 40" width="12" height="30" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round">
    <path d="M8 2v35M3 32l5 5 5-5" />
  </svg>
);

// Тікбұрышты (w×h) кадрдағы төрт бұрышқа (TL, TR, BR, BL) салатын CSS matrix3d
function quadMatrix(w, h, p) {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = p;
  const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3;
  const dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
  const den = dx1 * dy2 - dx2 * dy1;
  const g = (dx3 * dy2 - dx2 * dy3) / den, k = (dx1 * dy3 - dx3 * dy1) / den;
  const a = x1 - x0 + g * x1, b = x3 - x0 + k * x3, d = y1 - y0 + g * y1, e = y3 - y0 + k * y3;
  return `matrix3d(${a / w},${d / w},0,${g / w},${b / h},${e / h},0,${k / h},0,0,1,0,${x0},${y0},0,1)`;
}
const SW = 300, SH = 400; // экран-медианың ішкі өлшемі

function ScreenMedia({ ev, rect }) {
  const pts = ev.quad.map(([x, y]) => [rect.ox + x * rect.dw, rect.oy + y * rect.dh]);
  const style = { width: SW, height: SH, transform: quadMatrix(SW, SH, pts) };
  if (!/\.mp4$/i.test(ev.media)) return <img className="screen-media" style={style} src={ev.media} alt="" aria-hidden="true" />;
  return <ScreenVideo src={ev.media} style={style} />;
}

// Видеоны canvas-қа салады; қара жолақтарды (letterbox) өзі тауып, кесіп тастайды
// Экран видеолары сайт ашылғанда бір рет жүктеледі — галереяға келгенде бірден көрінеді
const vcache = new Map();
function screenVideo(src) {
  let v = vcache.get(src);
  if (!v) {
    v = document.createElement('video');
    // iOS Safari: атрибуттар src-тен бұрын, элемент бетте болуы керек
    for (const a of ['muted', 'loop', 'playsinline', 'webkit-playsinline', 'autoplay']) v.setAttribute(a, '');
    v.muted = true; v.defaultMuted = true; v.preload = 'auto';
    v.className = 'vsrc';
    v.src = src;
    document.body.appendChild(v);
    v.load();
    vcache.set(src, v);
  }
  return v;
}
let preloaded = false;
function preloadScreens() {
  if (preloaded) return; preloaded = true;
  // Үнемдеу режимінде автоойнату тыйылса — бірінші түртуде қосамыз
  const kick = () => vcache.forEach((v) => v.dataset.on && v.paused && v.play().catch(() => {}));
  for (const e of ['pointerdown', 'touchstart', 'keydown', 'wheel']) window.addEventListener(e, kick, { passive: true });
  for (const ev of events) {
    if (/\.mp4$/i.test(ev.media)) screenVideo(ev.media);
    else if (ev.media) new Image().src = ev.media;
  }
}

function ScreenVideo({ src, style }) {
  const cv = useRef(null);
  useEffect(() => {
    const v = screenVideo(src);
    v.dataset.on = '1';
    v.play().catch(() => {});
    const probe = document.createElement('canvas'); probe.width = 18; probe.height = 32;
    const pc = probe.getContext('2d', { willReadFrequently: true });
    const ctx = cv.current.getContext('2d');
    let band = [0, 1], n = 0, raf;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      if (v.readyState < 2) return;
      const vw = v.videoWidth, vh = v.videoHeight;
      if (n++ % 12 === 0) {
        pc.drawImage(v, 0, 0, 18, 32);
        const d = pc.getImageData(0, 0, 18, 32).data;
        const lit = (y) => { let m = 0; for (let x = 0; x < 18; x++) { const i = (y * 18 + x) * 4; m += d[i] + d[i + 1] + d[i + 2]; } return m / 54 > 14; };
        let t = 0, b = 31;
        while (t < 31 && !lit(t)) t++;
        while (b > t && !lit(b)) b--;
        band = b - t < 4 ? [0, 1] : [t / 32, (b + 1) / 32];
      }
      const sy0 = band[0] * vh, sh0 = (band[1] - band[0]) * vh;
      const k = Math.max(SW / vw, SH / sh0);
      const sw = SW / k, sh = SH / k;
      ctx.drawImage(v, (vw - sw) / 2, sy0 + (sh0 - sh) / 2, sw, sh, 0, 0, SW, SH);
    };
    loop();
    return () => { cancelAnimationFrame(raf); delete v.dataset.on; v.pause(); };
  }, [src]);
  return <canvas ref={cv} className="screen-media" width={SW} height={SH} style={style} aria-hidden="true" />;
}

export default function App() {
  const canvasRef = useRef(null);
  const st = useRef({ v: C[0], target: C[0], animTo: null, lastWheel: 0, barrier: null, dir: 0, modal: false, touchY: null, lastDrawKey: '', lastImg: null });
  const store = useRef(null);
  const [atStop, setAtStop] = useState(0);
  const [near, setNear] = useState(0);
  const [moving, setMoving] = useState(false);
  const [rect, setRect] = useState(null);
  const [ready, setReady] = useState(false);
  const [framesDone, setFramesDone] = useState(false);
  const screensRef = useRef(null);
  // Экран видеолары кадрлар жүктеліп біткен соң (немесе галереяға жақындағанда) жүктеледі — өтулерге кедергі болмайды
  useEffect(() => { if (framesDone || near === 1) preloadScreens(); }, [framesDone, near]);
  const [modal, setModal] = useState(null); // 'player' | 'iqadam' | 'sim' | 'ev'
  const [evIdx, setEvIdx] = useState(0);
  const closeModal = useCallback(() => setModal(null), []);
  const [sheet, setSheet] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [fs, setFs] = useState(false);
  const reduced = typeof window !== 'undefined' && (window.matchMedia('(prefers-reduced-motion: reduce)').matches || /[?&]static/.test(location.search));
  const [staticMode, setStaticMode] = useState(reduced);
  const staticModeRef = useRef(staticMode);
  staticModeRef.current = staticMode;

  st.current.modal = !!modal || sheet;
  if (import.meta.env.DEV) window.__jas = { st: st.current, C, TOTAL, store };

  const goStop = useCallback((k) => {
    const s = st.current;
    s.animTo = C[clamp(k, 0, N - 1)];
    s.barrier = null;
  }, []);
  const step = useCallback((d) => {
    const s = st.current;
    const v = s.animTo ?? s.target;
    let k;
    if (d > 0) { k = C.findIndex((c) => c > v + 1e-3); if (k < 0) k = N - 1; }
    else { k = -1; C.forEach((c, i) => { if (c < v - 1e-3) k = i; }); if (k < 0) k = 0; }
    goStop(k);
  }, [goStop]);

  // ─── кадрларды жүктеу ───
  useEffect(() => {
    const fsr = new FrameStore((l, tot, f) => { if (l > 6) setReady(true); if (l + f >= tot) setFramesDone(true); });
    store.current = fsr;
    fsr.start();
    const to = setTimeout(() => { if (fsr.loaded < transitions[0].count) setStaticMode(true); }, 15000);
    const onFs = () => setFs(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onFs);
    return () => { clearTimeout(to); document.removeEventListener('fullscreenchange', onFs); };
  }, []);

  // ─── енгізу ───
  useEffect(() => {
    const s = st.current;
    const H = () => window.innerHeight;
    const startGesture = (dir) => {
      const v = s.target;
      let b = null;
      if (dir > 0) { const k = C.findIndex((c) => c > v + 1e-3); b = k < 0 ? null : C[k]; }
      else { let k = -1; C.forEach((c, i) => { if (c < v - 1e-3) k = i; }); b = k < 0 ? null : C[k]; }
      s.barrier = b; s.dir = dir;
    };
    const move = (deltaUnits) => {
      if (s.modal) return;
      s.animTo = null;
      const now = performance.now();
      const dir = Math.sign(deltaUnits);
      if (!dir) return;
      if (now - s.lastWheel > 220 || dir !== s.dir) startGesture(dir);
      s.lastWheel = now;
      if (staticModeRef.current) {
        if (s.barrier !== null && s.target !== s.barrier) { s.target = s.barrier; s.v = s.barrier; }
        return;
      }
      let t = clamp(s.target + deltaUnits, 0, TOTAL);
      if (s.barrier !== null) t = dir > 0 ? Math.min(t, s.barrier) : Math.max(t, s.barrier);
      else t = dir > 0 ? Math.min(t, C[N - 1]) : Math.max(t, C[0]);
      s.target = t;
    };
    const onWheel = (e) => {
      if (s.modal) return;
      e.preventDefault();
      let d = e.deltaY;
      if (e.deltaMode === 1) d *= 40; else if (e.deltaMode === 2) d *= H();
      d = clamp(d, -140, 140);
      move(d / H());
    };
    const onTouchStart = (e) => { if (!s.modal) { s.touchY = e.touches[0].clientY; s.lastWheel = 0; } };
    const onTouchMove = (e) => {
      if (s.modal || s.touchY === null) return;
      if (e.target.closest && e.target.closest('button, a')) return;
      e.preventDefault();
      const y = e.touches[0].clientY; const d = (s.touchY - y) * 1.6; s.touchY = y;
      move(d / H());
    };
    const onTouchEnd = () => { s.touchY = null; };
    const onKey = (e) => {
      if (s.modal) return;
      if (['ArrowRight', 'PageDown', 'ArrowDown', ' '].includes(e.key)) { e.preventDefault(); step(1); }
      else if (['ArrowLeft', 'PageUp', 'ArrowUp'].includes(e.key)) { e.preventDefault(); step(-1); }
      else if (e.key === 'Home') { e.preventDefault(); goStop(0); }
      else if (e.key === 'End') { e.preventDefault(); goStop(N - 1); }
    };
    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('touchend', onTouchEnd);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('keydown', onKey);
    };
  }, [step, goStop]);

  // ─── сурет салу циклы ───
  useEffect(() => {
    const cv = canvasRef.current;
    const ctx = cv.getContext('2d', { alpha: false });
    const s = st.current;
    let raf, last = performance.now(), prevStop = -2, prevNear = -1, prevMoving = null, prevRectKey = '', wasScrolled = false;
    const photoImgs = photos.map((p) => { const i = new Image(); i.src = base + p; return i; });
    let fadeFrom = null, fadeT = 1;
    const bg = document.createElement('canvas'); bg.width = 48; bg.height = 27;
    const bctx = bg.getContext('2d');

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      cv.width = Math.round(window.innerWidth * dpr);
      cv.height = Math.round(window.innerHeight * dpr);
      ctx.imageSmoothingQuality = 'high';
      s.lastDrawKey = '';
    };
    resize();
    window.addEventListener('resize', resize);

    const loop = (now) => {
      const dt = Math.min(0.1, (now - last) / 1000); last = now;
      if (s.animTo !== null) {
        // пернетақта: ease-in-out қозғалыс
        if (s.animFrom === undefined || s.animGoal !== s.animTo) { s.animFrom = s.target; s.animGoal = s.animTo; s.animT = 0; }
        const dist = Math.abs(s.animGoal - s.animFrom);
        const dur = Math.max(0.6, dist / (TR + DW) * 2.2);
        s.animT = Math.min(1, s.animT + dt / dur);
        s.target = s.animFrom + (s.animGoal - s.animFrom) * ease(s.animT);
        if (s.animT >= 1) { s.target = s.animGoal; s.animTo = null; s.animFrom = undefined; }
      } else s.animFrom = undefined;
      if (staticModeRef.current) s.v = s.target;
      else {
        s.v += (s.target - s.v) * (1 - Math.exp(-dt * SMOOTH));
        if (Math.abs(s.target - s.v) < 0.0003) s.v = s.target;
      }
      if (!wasScrolled && Math.abs(s.target - C[0]) > 0.03) { wasScrolled = true; setScrolled(true); }

      const u = camOf(s.v);
      const k0 = Math.floor(u), k1 = Math.min(N - 1, k0 + 1), f = u - k0;
      const focus = stops[k0].focus + (stops[k1].focus - stops[k0].focus) * ease(f);
      const sp0 = stops[k0].span ?? 1, sp1 = stops[k1].span ?? 1;
      const span = sp0 + (sp1 - sp0) * ease(f);
      const W = cv.width, Hh = cv.height;
      const r = coverRect(W, Hh, focus, span);
      // тар экран: жоғарғы және төменгі бос жерді сол кадрдың бұлыңғыр жалғасымен толтыру
      const paint = (img, alpha = 1) => {
        if (r.letter) {
          bctx.globalAlpha = 1; bctx.drawImage(img, 0, 0, bg.width, bg.height);
          const bs = Math.max(W / bg.width, Hh / bg.height);
          ctx.globalAlpha = alpha; ctx.drawImage(bg, (W - bg.width * bs) / 2, (Hh - bg.height * bs) / 2, bg.width * bs, bg.height * bs);
          ctx.fillStyle = `rgba(23,17,13,${0.28 * alpha})`; ctx.fillRect(0, 0, W, Hh);
        }
        ctx.globalAlpha = alpha; ctx.drawImage(img, r.ox, r.oy, r.dw, r.dh); ctx.globalAlpha = 1;
      };
      const fsr = store.current;
      let key = '', drawn = false;

      if (staticModeRef.current) {
        const k = Math.round(u);
        const img = (fsr && fsr.stopFrame(k)) || (photoImgs[k].naturalWidth ? photoImgs[k] : null);
        if (img && img !== s.lastImg && s.lastImg) { fadeFrom = s.lastImg; fadeT = 0; }
        fadeT = Math.min(1, fadeT + dt / 0.35);
        key = `${W}x${Hh}|s${k}|${fadeT.toFixed(2)}|${!!img}`;
        if (img && key !== s.lastDrawKey) {
          if (fadeFrom && fadeT < 1) { paint(fadeFrom); paint(img, fadeT); }
          else paint(img);
          s.lastImg = img; drawn = true;
        }
      } else if (fsr) {
        fsr.setCamera(u);
        let t, fi;
        if (u <= 0) { t = 0; fi = 0; }
        else { t = Math.min(transitions.length - 1, Math.ceil(u) - 1); fi = clamp(u - t, 0, 1) * (transitions[t].count - 1); }
        const i0 = Math.floor(fi), i1 = Math.min(transitions[t].count - 1, i0 + 1), a = fi - i0;
        const img0 = fsr.get(t, i0);
        const blend = a > 0.02 && fsr.has(t, i0) && fsr.has(t, i1) ? fsr.bmp[t][i1] : null;
        key = `${W}x${Hh}|${t}:${i0}|${blend ? a.toFixed(2) : 0}|${Math.round(r.ox)}|${Math.round(r.dw)}|${!!img0}`;
        if (key !== s.lastDrawKey) {
          const img = img0 || s.lastImg; // соңғы дайын кадрды ұстау
          if (img) {
            paint(img);
            // көрші кадрлардың жұмсақ ауысуы — 24 к/с видео айналдыруда сатылы көрінбейді
            if (blend) { ctx.globalAlpha = a; ctx.drawImage(blend, r.ox, r.oy, r.dw, r.dh); ctx.globalAlpha = 1; }
            if (img0) s.lastImg = img0;
            drawn = true;
          }
        }
      }
      if (drawn) s.lastDrawKey = key;

      const k = nearestIdx(s.v);
      // Экрандағы видео камера қозғала бастағанда біртіндеп сөнеді, тоқтағанда біртіндеп жанады
      if (screensRef.current) {
        const d = Math.max(0, Math.abs(s.v - C[1]) - DW / 2);
        screensRef.current.style.opacity = String(Math.max(0, 1 - d / 0.12));
      }
      const resting = Math.abs(s.v - C[k]) <= DW / 2 + 1e-4 && Math.abs(s.target - s.v) < 0.004 && s.animTo === null;
      if (!resting !== prevMoving) { prevMoving = !resting; setMoving(!resting); }
      if (k !== prevNear) { prevNear = k; setNear(k); }
      if (resting && k !== prevStop) { prevStop = k; setAtStop(k); }
      if (!resting && prevStop !== -1) { prevStop = -1; setAtStop(-1); }
      const dpr = W / window.innerWidth;
      const rk = `${Math.round(r.ox)}|${Math.round(r.dw)}|${Math.round(r.oy)}|${dpr}`;
      if (rk !== prevRectKey) { prevRectKey = rk; setRect({ ox: r.ox / dpr, oy: r.oy / dpr, dw: r.dw / dpr, dh: r.dh / dpr }); }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); };
  }, []);

  useEffect(() => {
    if (!sheet) return;
    const onKey = (e) => { if (e.key === 'Escape') setSheet(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [sheet]);

  const toggleFs = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.().catch(() => {});
  };
  const place = (h) => rect && h ? { left: rect.ox + h.x * rect.dw, top: rect.oy + h.y * rect.dh, width: h.w * rect.dw, height: h.h * rect.dh } : null;
  const cur = atStop;
  const hot = cur >= 0 ? place(stops[cur].hot) : null;
  const fsLabel = fs ? 'Толық экраннан шығу' : 'Толық экран';

  return (
    <div className="app">
      <canvas ref={canvasRef} className="stage" aria-hidden="true" />
      <div className="veil" aria-hidden="true" />
      {!ready && <div className="loading">Жүктелуде…</div>}

      <button className="fs-btn" onClick={toggleFs} aria-label={fsLabel} title={fsLabel}>
        {fs ? <IconCollapse /> : <IconExpand />}
      </button>

      {/* Компьютер: ағымдағы сахна атауы және бес штрих */}
      <nav className="nav" aria-label="Сахналар">
        <div className="scene-name" aria-live="polite">{stops[near].label}</div>
        <div className="strokes">
          {stops.map((s, i) => (
            <button key={s.id} className={'stroke' + (i === near ? ' on' : '')} onClick={() => goStop(i)}
              aria-label={s.label} aria-current={i === near ? 'step' : undefined} title={s.label}><i /></button>
          ))}
        </div>
      </nav>

      {/* Телефон: «Бөлімдер» батырмасы және төменнен ашылатын мәзір */}
      <button className="sections-btn" onClick={() => setSheet(true)} aria-haspopup="dialog" aria-expanded={sheet}>
        <IconList /> Бөлімдер
      </button>
      {sheet && (
        <div className="sheet-wrap" onClick={(e) => e.target === e.currentTarget && setSheet(false)}>
          <div className="bsheet" role="dialog" aria-label="Бөлімдер">
            <div className="bsheet-grip" />
            {stops.map((s, i) => (
              <button key={s.id} className={'bs-item' + (i === near ? ' on' : '')} onClick={() => { setSheet(false); goStop(i); }}>
                <span className="bs-n">{i + 1}</span>{s.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className={'hint' + (scrolled || cur !== 0 ? ' gone' : '')} aria-hidden={scrolled}>
        <span>Төмен айналдырыңыз</span><ArrowDown />
      </div>

      {/* Сахна әрекеттері — тек аялдамада */}
      {near === 1 && rect && (
        <div className="screens" ref={screensRef} aria-hidden="true">
          {events.map((ev) => <ScreenMedia key={ev.media} ev={ev} rect={rect} />)}
        </div>
      )}

      <div className={'acts' + (moving ? ' hide' : '')}>
        {cur === 1 && hot && (
          <>
            <button className="hot" style={hot} onClick={() => setModal('player')} aria-label="Клуб жұмысының бейнесін көру" />
            {events.map((ev, k) => {
              const b = place(ev.hot);
              return (
                <button key={ev.url} className="hot ev-hot" style={b} onClick={() => { setEvIdx(k); setModal('ev'); }} aria-label={'Іс-шара: ' + ev.title} title={ev.date}>
                  <span className="ev-tag">{k + 1}</span>
                </button>
              );
            })}
            <div className="card row" style={{ left: hot.left, top: hot.top + hot.height + 16 }}>
              <button className="act" onClick={() => setModal('player')}><span className="play" aria-hidden="true" />Бейнені көру</button>
              <button className="act alt" onClick={() => { setEvIdx(0); setModal('ev'); }}>Іс-шаралар <span className="bs-n">{events.length}</span></button>
            </div>
          </>
        )}
        {cur === 2 && hot && (
          <>
            <button className="hot" style={hot} onClick={() => setModal('iqadam')} aria-label="IQadam жобасы туралы" />
            <div className="card center" style={{ left: hot.left + hot.width / 2, top: hot.top + hot.height + 16 }}>
              <div className="card-t">«Жас ұстаздың ақылды алғашқы қадамы»</div>
              <button className="act" onClick={() => setModal('iqadam')}>Жоба туралы</button>
            </div>
          </>
        )}
        {cur === 3 && hot && (
          <div className="card side" style={{ left: hot.left + hot.width + 24, top: hot.top + hot.height * 0.42 }}>
            <div className="card-t">@kmzh_helper_bot</div>
            <a className="act" href={links.bot} target="_blank" rel="noopener noreferrer">Ботты ашу <span aria-hidden="true">↗</span></a>
            <div className="card-note">Суреттегі хат алмасу — иллюстрация. Бот Telegram-да жаңа қойындыда ашылады.</div>
          </div>
        )}
        {cur === 4 && hot && (
          <>
            <button className="hot" style={hot} onClick={() => setModal('sim')} aria-label="Симуляторды іске қосу" />
            <div className="card center" style={{ left: hot.left + hot.width / 2, top: hot.top + hot.height + 16 }}>
              <button className="act" onClick={() => setModal('sim')}>Симуляторды іске қосу</button>
            </div>
          </>
        )}
      </div>

      {modal === 'player' && <Player works={works} onClose={() => setModal(null)} />}
      {modal === 'iqadam' && <IQadamPanel siteUrl={links.iqadamSite} onClose={() => setModal(null)} />}
      {modal === 'sim' && <Simulator onClose={() => setModal(null)} />}
      {modal === 'ev' && <Events events={events} start={evIdx} onClose={closeModal} />}
    </div>
  );
}
