import { useEffect, useRef, useState } from 'react';

const base = import.meta.env.BASE_URL;

export default function Player({ works, onClose }) {
  const [idx, setIdx] = useState(0);
  const vid = useRef(null);
  const closeBtn = useRef(null);

  const close = () => {
    const v = vid.current;
    if (v) { v.pause(); v.removeAttribute('src'); v.load(); } // дыбысты толық тоқтату
    onClose();
  };

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); close(); } };
    window.addEventListener('keydown', onKey);
    vid.current?.focus();
    return () => window.removeEventListener('keydown', onKey);
  }, []); // eslint-disable-line

  useEffect(() => {
    const v = vid.current;
    if (v) { v.load(); v.play().catch(() => {}); }
  }, [idx]);

  if (!works.length) {
    return (
      <div className="modal" role="dialog" aria-modal="true" aria-label="Клуб жұмыстары">
        <div className="sheet narrow">
          <h2>Клуб жұмыстары</h2>
          <p>Бейне әлі қосылмаған. Файлды public/media/works/ ішіне салып, src/media.config.js файлына жазыңыз.</p>
          <button className="ui-btn" onClick={close} ref={closeBtn}>Жабу</button>
        </div>
      </div>
    );
  }

  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label="Клуб жұмыстары">
      <div className="player">
        <div className="player-head">
          <h2>{works[idx].title}</h2>
          <button className="ui-btn ghost" onClick={close} ref={closeBtn}>Жабу ✕</button>
        </div>
        <video ref={vid} className="pv" controls playsInline preload="auto" tabIndex={0}>
          <source src={base + works[idx].src} type="video/mp4" />
        </video>
        {works.length > 1 && (
          <div className="works">
            {works.map((w, i) => (
              <button key={w.src} className={'work' + (i === idx ? ' on' : '')} onClick={() => setIdx(i)}>{w.title}</button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
