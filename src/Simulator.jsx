import { useEffect, useRef, useState } from 'react';

const PUSH = 2.0;        // түрткіден кейінгі жылдамдық қосындысы, м/с
const FRICTION_A = 0.6;  // үйкеліс кезіндегі баяулау, м/с²
const MARK_DT = 0.5;     // белгілер аралығы, с
const VIEW_M = 8;        // экранда көрінетін жол ұзындығы, м
const fmt = (n, d = 2) => n.toFixed(d).replace('.', ',');

export default function Simulator({ onClose }) {
  const wrap = useRef(null);
  const cv = useRef(null);
  const sim = useRef({ x: 0.6, v: 0, t: 0, started: false, paused: false, friction: false, marks: [], nextMark: 0, camX: 0, stopped: false });
  const [ui, setUi] = useState({ v: 0, t: 0, dx: null, paused: false, friction: false, stopped: false, started: false });

  const sync = () => {
    const s = sim.current;
    const m = s.marks;
    const dx = m.length > 1 ? m[m.length - 1].x - m[m.length - 2].x : null;
    setUi({ v: s.v, t: s.t, dx, paused: s.paused, friction: s.friction, stopped: s.stopped, started: s.started });
  };

  const push = () => {
    const s = sim.current;
    if (!s.started) { s.started = true; s.marks = [{ x: s.x, t: 0 }]; s.nextMark = MARK_DT; }
    s.v = Math.min(6, s.v + PUSH); s.stopped = false; s.paused = false; sync();
  };
  const reset = () => {
    Object.assign(sim.current, { x: 0.6, v: 0, t: 0, started: false, paused: false, marks: [], nextMark: 0, camX: 0, stopped: false });
    sync();
  };
  const togglePause = () => { sim.current.paused = !sim.current.paused; sync(); };
  const toggleFriction = () => { sim.current.friction = !sim.current.friction; sync(); };
  const fullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else wrap.current?.requestFullscreen?.().catch(() => {});
  };

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && !document.fullscreenElement) { e.preventDefault(); onClose(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    const c = cv.current, ctx = c.getContext('2d');
    let raf, last = performance.now(), acc = 0, uiAcc = 0;
    const H_STEP = 1 / 240;

    const physics = (dt) => {
      const s = sim.current;
      if (!s.started || s.paused || s.stopped) return;
      let a = 0;
      if (s.friction && s.v > 0) a = -FRICTION_A;
      let nv = s.v + a * dt;
      if (s.friction && nv <= 0) {
        // тоқтау сәтін дәл есептеу
        const tStop = s.v / FRICTION_A;
        s.x += s.v * tStop / 2; s.t += tStop; s.v = 0; s.stopped = true;
        return;
      }
      s.x += (s.v + nv) / 2 * dt; s.v = nv; s.t += dt;
      while (s.t >= s.nextMark - 1e-9) {
        // белгіні дәл уақыт сәтіндегі орынға қою
        const back = s.t - s.nextMark;
        s.marks.push({ x: s.x - s.v * back, t: s.nextMark });
        s.nextMark += MARK_DT;
      }
    };

    const draw = () => {
      const s = sim.current;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const W = c.clientWidth, H = c.clientHeight;
      if (c.width !== Math.round(W * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const ppm = W / VIEW_M;
      // көрініс аймағы арбаның артынан жұмсақ жылжиды
      const want = Math.max(0, s.x - VIEW_M * 0.55);
      s.camX += (want - s.camX) * 0.08;
      const X = (m) => (m - s.camX) * ppm;
      const railY = H * 0.62;

      ctx.clearRect(0, 0, W, H);
      // тақта бетінің жарығы
      const g = ctx.createRadialGradient(W * 0.5, H * 0.35, 0, W * 0.5, H * 0.4, W * 0.7);
      g.addColorStop(0, 'rgba(255,249,239,.06)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

      // рельс
      ctx.strokeStyle = '#B9C4C2'; ctx.lineWidth = 6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, railY); ctx.lineTo(W, railY); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(0, railY - 2); ctx.lineTo(W, railY - 2); ctx.stroke();

      // метр шкаласы
      ctx.fillStyle = 'rgba(240,235,220,.75)'; ctx.font = `${Math.max(12, H * 0.032)}px "Golos Text", "Segoe UI", sans-serif`; ctx.textAlign = 'center';
      const m0 = Math.floor(s.camX), m1 = Math.ceil(s.camX + VIEW_M);
      for (let m = m0; m <= m1; m++) {
        const x = X(m);
        ctx.strokeStyle = 'rgba(240,235,220,.6)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x, railY + 8); ctx.lineTo(x, railY + 22); ctx.stroke();
        ctx.fillText(`${m} м`, x, railY + 22 + H * 0.04);
        for (let q = 1; q < 4; q++) {
          const xx = X(m + q / 4);
          ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(xx, railY + 8); ctx.lineTo(xx, railY + 15); ctx.stroke();
        }
      }

      // уақыт белгілері
      const markY = railY - H * 0.2;
      ctx.font = `600 ${Math.max(11, H * 0.026)}px "Golos Text", "Segoe UI", sans-serif`;
      s.marks.forEach((mk, i) => {
        const x = X(mk.x);
        if (x < -40 || x > W + 40) return;
        ctx.strokeStyle = 'rgba(201,162,107,.6)'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 5]);
        ctx.beginPath(); ctx.moveTo(x, markY); ctx.lineTo(x, railY - 4); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = '#C9A26B'; ctx.beginPath(); ctx.arc(x, markY, Math.max(5, H * 0.012), 0, Math.PI * 2); ctx.fill();
        if (i % 2 === 0) { ctx.fillStyle = 'rgba(240,235,220,.85)'; ctx.fillText(`${fmt(mk.t, 1)} с`, x, markY - H * 0.035); }
        // аралық
        if (i > 0) {
          const px = X(s.marks[i - 1].x);
          ctx.strokeStyle = 'rgba(201,162,107,.4)'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(px, markY); ctx.lineTo(x, markY); ctx.stroke();
        }
      });

      // арба
      const cw = 1.1 * ppm, ch = cw * 0.42, cx = X(s.x), wr = ch * 0.32;
      const body = railY - wr * 2 - ch;
      ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(cx, railY + 4, cw * 0.55, 6, 0, 0, Math.PI * 2); ctx.fill();
      const rg = ctx.createLinearGradient(0, body, 0, body + ch);
      rg.addColorStop(0, '#F0453A'); rg.addColorStop(1, '#A8151A');
      ctx.fillStyle = rg; roundRect(ctx, cx - cw / 2, body, cw, ch, ch * 0.18); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.25)'; roundRect(ctx, cx - cw / 2 + 6, body + 5, cw - 12, ch * 0.22, 4); ctx.fill();
      ctx.fillStyle = '#C21E22'; roundRect(ctx, cx - cw * 0.12, body - ch * 0.55, cw * 0.24, ch * 0.6, 4); ctx.fill();
      [-0.3, 0.3].forEach((o) => {
        ctx.fillStyle = '#1E2422'; ctx.beginPath(); ctx.arc(cx + o * cw, railY - wr, wr, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#9AA5A3'; ctx.beginPath(); ctx.arc(cx + o * cw, railY - wr, wr * 0.4, 0, Math.PI * 2); ctx.fill();
      });
      // жылдамдық векторы
      if (s.v > 0.01) {
        const len = s.v * ppm * 0.45, y = body - ch * 0.9;
        ctx.strokeStyle = '#FFF9EF'; ctx.fillStyle = '#FFF9EF'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(cx, y); ctx.lineTo(cx + len, y); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx + len + 12, y); ctx.lineTo(cx + len, y - 8); ctx.lineTo(cx + len, y + 8); ctx.fill();
        ctx.font = `italic 600 ${Math.max(13, H * 0.035)}px Lora, Cambria, serif`; ctx.textAlign = 'left';
        ctx.fillText('v', cx + len + 18, y + 6); ctx.textAlign = 'center';
      }
    };

    const loop = (now) => {
      const dt = Math.min(0.1, (now - last) / 1000); last = now;
      acc += dt;
      while (acc >= H_STEP) { physics(H_STEP); acc -= H_STEP; }
      draw();
      uiAcc += dt; if (uiAcc > 0.08) { uiAcc = 0; sync(); }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const status = !ui.started ? 'Арба тыныштықта: v = 0' : ui.stopped ? 'Арба тоқтады және орнында тұр' : ui.paused ? 'Кідіртілді' : ui.friction ? 'Үйкеліс арбаны баяулатуда' : 'Үйкеліс жоқ: арба бірқалыпты қозғалады';

  return (
    <div className="modal sim-modal" role="dialog" aria-modal="true" aria-label="Ньютонның бірінші заңы">
      <div className="sim" ref={wrap}>
        <div className="sim-head">
          <h2>«Ньютонның бірінші заңы»</h2>
          <div className="sim-tools">
            <button className="ui-btn ghost" onClick={fullscreen}>Толық экран</button>
            <button className="ui-btn ghost" onClick={onClose}>Жабу ✕</button>
          </div>
        </div>
        <div className="board">
          <canvas ref={cv} className="sim-canvas" aria-label="Тегіс жолдағы қызыл арба" />
          <div className="readout" aria-live="polite">
            <div><span>Жылдамдық</span><b>{fmt(ui.v)} м/с</b></div>
            <div><span>Уақыт</span><b>{fmt(ui.t, 1)} с</b></div>
            <div><span>Соңғы аралық ({fmt(MARK_DT, 1)} с)</span><b>{ui.dx === null ? '—' : fmt(ui.dx) + ' м'}</b></div>
          </div>
          <div className="status">{status}</div>
        </div>
        <div className="controls">
          <button className="ui-btn big" onClick={push}>Түрткі беру</button>
          <button className={'switch' + (ui.friction ? ' on' : '')} role="switch" aria-checked={ui.friction} onClick={toggleFriction}>
            <i /> Үйкеліс: {ui.friction ? 'қосулы' : 'өшірулі'}
          </button>
          <button className="ui-btn ghost" onClick={togglePause} disabled={!ui.started || ui.stopped}>{ui.paused ? 'Жалғастыру' : 'Кідірту'}</button>
          <button className="ui-btn ghost" onClick={reset}>Қайта бастау</button>
        </div>
        <p className="law">Қорытқы күш нөлге тең болса, дене тыныштық күйін сақтайды немесе бірқалыпты түзу сызықты қозғалады.</p>
      </div>
    </div>
  );
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
