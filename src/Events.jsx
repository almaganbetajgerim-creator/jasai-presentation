import { useEffect, useRef, useState } from 'react';

// Галереядағы іс-шаралар: каталог карточкасы, Instagram сілтемесі жаңа қойындыда
export default function Events({ events, start = 0, onClose }) {
  const [i, setI] = useState(start);
  const box = useRef(null);
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); onClose(); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); setI((x) => Math.min(events.length - 1, x + 1)); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); setI((x) => Math.max(0, x - 1)); }
    };
    window.addEventListener('keydown', onKey);
    box.current?.focus();
    return () => window.removeEventListener('keydown', onKey);
  }, [events.length, onClose]);
  const ev = events[i];

  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label="Іс-шаралар" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet ev-sheet" ref={box} tabIndex={-1}>
        <div className="sheet-head">
          <div className="ev-tabs" role="tablist" aria-label="Іс-шаралар">
            {events.map((e, k) => (
              <button key={e.url} role="tab" aria-selected={k === i} className={'ev-tab' + (k === i ? ' on' : '')} onClick={() => setI(k)}>
                <span className="bs-n">{k + 1}</span>{e.date}
              </button>
            ))}
          </div>
          <button className="ui-btn ghost" onClick={onClose}>Жабу ✕</button>
        </div>
        <div className="ev-body" key={i}>
          {ev.media && (/\.mp4$/i.test(ev.media)
            ? <video className="ev-media" src={ev.media} controls autoPlay muted playsInline preload="metadata" />
            : <img className="ev-media" src={ev.media} alt={ev.title} />)}
          <div className="ev-text">
          <div className="eyebrow">{ev.date}</div>
          <h2>{ev.title}</h2>
          <p className="lead">{ev.text}</p>
          <div className="ev-actions">
            <a className="ui-btn" href={ev.url} target="_blank" rel="noopener noreferrer">Instagram-да көру <span aria-hidden="true">↗</span></a>
            <span className="card-note">Жазба мектептің Instagram парақшасында ашылады (интернет қажет).</span>
          </div>
        </div>
          </div>
      </div>
    </div>
  );
}
