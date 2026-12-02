import { useEffect, useRef, useState, useCallback } from 'react';
import { transitions, stops, works, links, photos } from './media.config.js';
import { FrameStore } from './frames.js';
import Player from './Player.jsx';
import IQadamPanel from './IQadamPanel.jsx';
import Simulator from './Simulator.jsx';

// Виртуалды жол: әр аялдамада DW ұзындықтағы «тұрақты аймақ», аялдамалар арасында TR ұзындықтағы өту.
// Бірлік — экран биіктігі (1 = бір экран биіктігіндей айналдыру).
const DW = 0.5, TR = 1.25;
const N = stops.length;
const S = stops.map((_, k) => k * (DW + TR));          // аялдама аймағының басы
const C = S.map((s) => s + DW / 2);                      // аялдама ортасы
const TOTAL = S[N - 1] + DW;
const FW = 1280, FH = 720;
const base = import.meta.env.BASE_URL;

// v (жол позициясы) → u (камера: 0..N-1, бүтін сан = аялдама)
function camOf(v) {
  for (let k = 0; k < N; k++) {
    if (v <= S[k] + DW) return k;
    if (k < N - 1 && v < S[k + 1]) return k + (v - S[k] - DW) / TR;
  }
  return N - 1;
}
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

function coverRect(W, H, focus) {
  const s = Math.max(W / FW, H / FH);
  const dw = FW * s, dh = FH * s;
  const ox = clamp(W / 2 - focus * dw, W - dw, 0);
  const oy = (H - dh) / 2;
  return { ox, oy, dw, dh };
}

export default function App() {
  const canvasRef = useRef(null);
  const st = useRef({ v: C[0], target: C[0], animTo: null, lastWheel: 0, barrier: null, dir: 0, modal: false, touchY: null, lastDrawKey: '', lastImg: null });
  const store = useRef(null);
  const [atStop, setAtStop] = useState(0);
  const [moving, setMoving] = useState(false);
  const [near, setNear] = useState(0);
  const [rect, setRect] = useState(null);
  const [progress, setProgress] = useState(0);
  const [modal, setModal] = useState(null); // 'player' | 'iqadam' | 'sim'
  const reduced = typeof window !== 'undefined' && (window.matchMedia('(prefers-reduced-motion: reduce)').matches || /[?&]static/.test(location.search));
  const [staticMode, setStaticMode] = useState(reduced);
  const [loadError, setLoadError] = useState(false);

  st.current.modal = !!modal;
  if (import.meta.env.DEV) window.__jas = { st: st.current, C, TOTAL };

  // ─── навигация ───
  const goStop = useCallback((k) => {
    const s = st.current;
    k = clamp(k, 0, N - 1);
    s.animTo = C[k];
    s.barrier = null;
  }, []);
  const nearestStop = () => {
    const v = st.current.target;
    let best = 0;
    C.forEach((c, k) => { if (Math.abs(c - v) < Math.abs(C[best] - v)) best = k; });
    return best;
  };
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
    const fs = new FrameStore((l, t, f) => {
      setProgress(l / t);
      if (f > 20 && l < 5) setLoadError(true);
    });
    store.current = fs;
    fs.start(0);
    // Құрылғы баяу болса (бірінші өту 15 с ішінде жүктелмесе) — статикалық режим
    const to = setTimeout(() => { if (!fs.ready[0].every(Boolean)) setStaticMode(true); }, 15000);
    return () => clearTimeout(to);
  }, []);

  // ─── енгізу: дөңгелек, тачпад, сенсор, пернетақта ───
  useEffect(() => {
    const s = st.current;
    const H = () => window.innerHeight;
    const startGesture = (dir) => {
      // Бір қимыл келесі аялдамадан аса алмайды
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
        // статикалық режим: бір қимыл = бір аялдама
        if (s.barrier !== null && s.target !== s.barrier) { s.target = s.barrier; s.v = s.barrier; }
        return;
      }
      let t = clamp(s.target + deltaUnits, 0, TOTAL);
      if (s.barrier !== null) t = dir > 0 ? Math.min(t, s.barrier) : Math.max(t, s.barrier);
      else t = dir > 0 ? Math.min(t, C[N - 1]) : Math.max(t, C[0]);
      s.target = t;
    };
    const onWheel = (e) => {
      if (s.modal) return; // панель ішінде өз айналдыруы жұмыс істейді
      e.preventDefault();
      let d = e.deltaY;
      if (e.deltaMode === 1) d *= 40; else if (e.deltaMode === 2) d *= H();
      d = clamp(d, -160, 160);
      move(d / H());
    };
    const onTouchStart = (e) => { if (!s.modal) { s.touchY = e.touches[0].clientY; s.lastWheel = 0; } };
    const onTouchMove = (e) => {
      if (s.modal || s.touchY === null) return;
      e.preventDefault();
      const y = e.touches[0].clientY; const d = (s.touchY - y) * 1.6; s.touchY = y;
      move(d / H());
    };
    const onTouchEnd = () => { s.touchY = null; };
    const onKey = (e) => {
      if (s.modal) return; // ашық элемент пернетақтаны өзі басқарады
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

  const staticModeRef = useRef(staticMode);
  staticModeRef.current = staticMode;

  // ─── сурет салу циклы ───
  useEffect(() => {
    const cv = canvasRef.current;
    const ctx = cv.getContext('2d');
    const s = st.current;
    let raf, last = performance.now(), prevStop = -2, prevNear = -1, prevMoving = null, prevRectKey = '';
    const photoImgs = photos.map((p) => { const i = new Image(); i.src = base + p; return i; });
    let fadeFrom = null, fadeT = 1;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      cv.width = Math.round(window.innerWidth * dpr);
      cv.height = Math.round(window.innerHeight * dpr);
      s.lastDrawKey = '';
    };
    resize();
    window.addEventListener('resize', resize);

    const frameFor = (u) => {
      const fs = store.current;
      if (!fs) return null;
      if (u <= 0) return fs.get(0, 0);
      const t = Math.min(transitions.length - 1, Math.ceil(u) - 1);
      const frac = clamp(u - t, 0, 1);
      const i = Math.round(frac * (transitions[t].count - 1));
      return fs.get(t, i);
    };

    const loop = (now) => {
      const dt = Math.min(0.1, (now - last) / 1000); last = now;
      // пернетақта анимациясы: тұрақты жылдамдықпен келесі аялдамаға
      if (s.animTo !== null) {
        const sp = (TR + DW) / 1.9; // бір өту ≈ 1,9 с
        const d = s.animTo - s.target;
        if (Math.abs(d) < sp * dt) { s.target = s.animTo; s.animTo = null; }
        else s.target += Math.sign(d) * sp * dt;
      }
      if (staticModeRef.current) s.v = s.target;
      else {
        s.v += (s.target - s.v) * (1 - Math.exp(-dt * 9));
        if (Math.abs(s.target - s.v) < 0.0005) s.v = s.target;
      }
      const u = camOf(s.v);
      const k0 = Math.floor(u), k1 = Math.min(N - 1, k0 + 1), f = u - k0;
      const focus = stops[k0].focus + (stops[k1].focus - stops[k0].focus) * f;
      const W = cv.width, Hh = cv.height;
      const r = coverRect(W, Hh, focus);

      let img;
      if (staticModeRef.current) {
        const k = Math.round(u);
        img = (store.current && store.current.stopReady(k)) ? frameFor(k) : photoImgs[k];
        if (img !== s.lastImg && s.lastImg) { fadeFrom = s.lastImg; fadeT = 0; }
      } else img = frameFor(u);
      if (!img || !(img.complete ?? true) || !img.naturalWidth) img = s.lastImg; // соңғы дайын кадрды ұстау
      fadeT = Math.min(1, fadeT + dt / 0.35);
      const key = `${W}x${Hh}|${img && img.src}|${fadeT}`;
      if (img && key !== s.lastDrawKey) {
        if (fadeFrom && fadeT < 1) {
          ctx.globalAlpha = 1; ctx.drawImage(fadeFrom, r.ox, r.oy, r.dw, r.dh);
          ctx.globalAlpha = fadeT; ctx.drawImage(img, r.ox, r.oy, r.dw, r.dh); ctx.globalAlpha = 1;
        } else ctx.drawImage(img, r.ox, r.oy, r.dw, r.dh);
        s.lastDrawKey = key; s.lastImg = img;
      }

      // аялдамада тұрмыз ба?
      const k = nearestIdx(s.v);
      const resting = Math.abs(s.v - C[k]) <= DW / 2 + 1e-4 && Math.abs(s.target - s.v) < 0.004 && s.animTo === null;
      const isMoving = !resting;
      if (isMoving !== prevMoving) { prevMoving = isMoving; setMoving(isMoving); }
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

  const toggleFs = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.().catch(() => {});
  };

  // кадр координатасын экранға аудару
  const place = (h) => rect && h ? {
    left: rect.ox + h.x * rect.dw, top: rect.oy + h.y * rect.dh, width: h.w * rect.dw, height: h.h * rect.dh,
  } : null;

  const cur = atStop;
  const active = cur >= 0 ? cur : -1;
  const stopNow = cur >= 0 ? stops[cur] : null;
  const hot = stopNow && place(stopNow.hot);

  return (
    <div className="app">
      <canvas ref={canvasRef} className="stage" aria-hidden="true" />
      {progress < 0.05 && !loadError && <div className="loading">Жүктелуде…</div>}

      <header className="top">
        <div className="brand">JasAI <span>клубы</span></div>
        <button className="ui-btn ghost" onClick={toggleFs}>Толық экран</button>
      </header>

      <nav className="dots" aria-label="Сахналар">
        {stops.map((s, i) => (
          <button key={s.id} className={'dot' + (i === near ? ' on' : '')}
            onClick={() => goStop(i)} aria-label={s.label}>
            <span className="dl">{s.label}</span><i />
          </button>
        ))}
      </nav>

      {/* Сахна әрекеттері — тек аялдамада */}
      <div className={'acts' + (moving ? ' hide' : '')}>
        {cur === 0 && (
          <div className="hint">Жалғастыру үшін төмен айналдырыңыз <b>⌄</b></div>
        )}

        {cur === 1 && hot && (
          <>
            <button className="hot" style={hot} onClick={() => setModal('player')} aria-label="Клуб жұмысының бейнесін көру" />
            <div className="tag" style={{ left: hot.left, top: hot.top + hot.height + 14 }}>
              <div className="eyebrow">Клуб жұмыстары</div>
              <button className="ui-btn" onClick={() => setModal('player')}>▶ Бейнені көру</button>
            </div>
          </>
        )}

        {cur === 2 && hot && (
          <>
            <button className="hot" style={hot} onClick={() => setModal('iqadam')} aria-label="IQadam жобасы туралы" />
            <div className="tag center" style={{ left: hot.left + hot.width / 2, top: hot.top + hot.height + 14 }}>
              <div className="motto">«Жас ұстаздың ақылды алғашқы қадамы»</div>
              <button className="ui-btn" onClick={() => setModal('iqadam')}>Жоба туралы</button>
            </div>
          </>
        )}

        {cur === 3 && hot && (
          <div className="tag side" style={{ left: hot.left + hot.width + 22, top: hot.top + hot.height * 0.38 }}>
            <div className="eyebrow">ҚМЖ көмекшісі</div>
            <div className="handle">@kmzh_helper_bot</div>
            <a className="ui-btn" href={links.bot} target="_blank" rel="noopener noreferrer">Ботты ашу ↗</a>
            <div className="note">Суреттегі хат алмасу — иллюстрация. Бот Telegram-да жаңа қойындыда ашылады.</div>
          </div>
        )}

        {cur === 4 && hot && (
          <>
            <button className="hot" style={hot} onClick={() => setModal('sim')} aria-label="Симуляторды іске қосу" />
            <div className="tag center" style={{ left: hot.left + hot.width / 2, top: hot.top + hot.height + 14 }}>
              <button className="ui-btn" onClick={() => setModal('sim')}>Симуляторды іске қосу</button>
            </div>
          </>
        )}
      </div>

      {modal === 'player' && <Player works={works} onClose={() => setModal(null)} />}
      {modal === 'iqadam' && <IQadamPanel siteUrl={links.iqadamSite} onClose={() => setModal(null)} />}
      {modal === 'sim' && <Simulator onClose={() => setModal(null)} />}
    </div>
  );
}

function nearestIdx(v) {
  let best = 0;
  C.forEach((c, k) => { if (Math.abs(c - v) < Math.abs(C[best] - v)) best = k; });
  return best;
}
