import { useEffect, useRef } from 'react';

// Мазмұн JasUstaz.docx құжатынан алынды
const directions = [
  ['Жас ұстазға қажет заңдар', '«Педагог мәртебесі туралы», «Білім туралы» заңдар, Еңбек кодексі, баланың құқықтары, педагогикалық әдеп — түсінікті тілде.'],
  ['Құжаттар көмекшісі', 'ҚТЖ, ҚМЖ, сынып журналы, тәрбие жоспары, жиналыс хаттамасы, мінездеме, БЖБ/ТЖБ талдауы.'],
  ['Менің құқығым және міндетім', 'Мұғалімнің құқықтары мен міндеттері, жүктеме, еңбек демалысы, аттестаттау.'],
  ['Ата-анамен байланыс AI чаты', 'Жағдайды жазасыз — AI сыпайы, ресми жауап мәтінін құрастырады.'],
  ['Сабаққа тапсырма генераторы', 'Пән, сынып, тақырып → тест, деңгейлік тапсырма, квест, ойын, рефлексия, бағалау критерийі.'],
  ['Платформа және ойын идеялары', 'Quizizz, Wordwall, LearningApps үлгілері, квест сабақ, QR-код, «Қашып шығу бөлмесі».'],
  ['AI промпттар кітапханасы', 'ҚМЖ, тест, ата-анаға хат, тәрбие сағаты, мінездеме, БЖБ/ТЖБ талдауы промпттары.'],
];
const audience = ['Педагогикалық ЖОО-ны жаңа бітірген жас мамандар', 'Мектепке алғаш келген мұғалімдер', 'Өтілі 1–5 жылдық педагогтер', 'Ауыл және қала мектептерінің жас ұстаздары', 'Педагогикалық практикадағы студенттер'];
const results = ['Жас ұстаздың жұмысқа бейімделуі жеңілдейді', 'Құжат дайындауға кететін уақыт азаяды', 'Ата-анамен қарым-қатынас мәдениеті жақсарады', 'Сабақ сапасы артады', 'Мұғалімдер AI құралдарын тиімді қолдануды үйренеді'];
const targets = [['100+', 'нормативтік құжат'], ['500+', 'жас ұстаз (пилоттық кезең)'], ['1000+', 'промпт пен құжат үлгісі'], ['10 000+', 'AI сұраныс']];

export default function IQadamPanel({ siteUrl, onClose }) {
  const box = useRef(null);
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); onClose(); } };
    window.addEventListener('keydown', onKey);
    box.current?.focus();
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label="IQadam жобасы" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet" ref={box} tabIndex={-1}>
        <div className="sheet-head">
          <div>
            <div className="eyebrow">IQadam · Intelligent + Қадам</div>
            <h2>«Жас ұстаздың ақылды алғашқы қадамы»</h2>
          </div>
          <button className="ui-btn ghost" onClick={onClose}>Жабу ✕</button>
        </div>

        <p className="lead">Еңбек жолын енді бастаған жас ұстаздарға арналған, жасанды интеллект көмегімен жұмыс істейтін көмекші сайт: заңнама, құжаттар, ата-анамен байланыс және сабаққа тапсырма бір жерде.</p>

        <section>
          <h3>Кімге көмектеседі</h3>
          <ul className="pills">{audience.map((a) => <li key={a}>{a}</li>)}</ul>
        </section>

        <section>
          <h3>Жобада көзделген 7 бағыт <span className="badge">мүмкіндіктер</span></h3>
          <ol className="dirs">
            {directions.map(([t, d]) => <li key={t}><b>{t}</b><span>{d}</span></li>)}
          </ol>
        </section>

        <section className="two">
          <div>
            <h3>Күтілетін нәтижелер <span className="badge alt">болжам</span></h3>
            <ul className="plain">{results.map((r) => <li key={r}>{r}</li>)}</ul>
          </div>
          <div>
            <h3>Нысаналы көрсеткіштер <span className="badge alt">жоспар</span></h3>
            <div className="targets">{targets.map(([n, l]) => <div key={l}><b>{n}</b><span>{l}</span></div>)}</div>
            <p className="muted small">Іске асыру мерзімі: 01.09.2026 – 31.05.2027</p>
          </div>
        </section>

        {siteUrl && <a className="ui-btn" href={siteUrl} target="_blank" rel="noopener noreferrer">Сайтты ашу ↗</a>}
      </div>
    </div>
  );
}
