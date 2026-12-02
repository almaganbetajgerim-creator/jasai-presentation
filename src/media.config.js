// ═══════════════════════════════════════════════════════════════
//  БАРЛЫҚ МЕДИА ЖОЛДАРЫ ОСЫ ФАЙЛДА (все пути к медиа — здесь)
//  Файлдар public/media/ ішінде жатады.
// ═══════════════════════════════════════════════════════════════

// Google Flow өту видеолары (дыбыссыз). Әр видеодан кадрлар
// `npm run frames` командасымен public/media/frames/<n>/ ішіне шығарылады.
export const transitions = [
  { video: 'media/video/1.mp4', frames: 'media/frames/1', count: 96 }, // JasAI кіреберісі → галерея
  { video: 'media/video/2.mp4', frames: 'media/frames/2', count: 96 }, // галерея → IQadam ноутбугі
  { video: 'media/video/3.mp4', frames: 'media/frames/3', count: 96 }, // ноутбук → смартфон
  { video: 'media/video/4.mp4', frames: 'media/frames/4', count: 96 }, // смартфон → физика кабинеті
];

// Референс суреттер (видео кадры жүктелмесе, статикалық режимде қолданылады)
export const photos = [
  'media/photo/Галерея JasAI с видом на кабинет.png',
  'media/photo/Галерея с кораблём на экране.png',
  'media/photo/Ноутбук IQadam в солнечном классе-3.png',
  'media/photo/Смартфон с чатом @kmzh_helper_bot у сейфа-4.png',
  'media/photo/Физический класс_ первый закон Ньютона-2.png',
];

// Клуб жұмыстары (2-сахна). Жаңа видеоны public/media/works/ ішіне салып, осында қосыңыз.
export const works = [
  { title: 'ЖИ рутинаны азайтады: менің педагогикалық кейсім', src: 'media/works/menin-keisim.mp4' },
];

export const links = {
  bot: 'https://t.me/kmzh_helper_bot',
  iqadamSite: '', // IQadam сайтының мекенжайы болса, осында жазыңыз — «Сайтты ашу» батырмасы пайда болады
};

// Сахналар. Координаттар — кадрдың үлесі (0..1): x, y, w, h.
// focus — тар экранда ортада қалатын нүкте; span — тар экранда толық көрінуге тиіс кадр ені (үлесі).
export const stops = [
  { id: 'jasai',  label: 'JasAI клубы',            focus: 0.665, span: 0.5 },
  { id: 'works',  label: 'Клуб жұмыстары',         focus: 0.28, span: 0.38, hot: { x: 0.11, y: 0.08, w: 0.335, h: 0.57 } },
  { id: 'iqadam', label: 'IQadam',                 focus: 0.49, span: 0.42, hot: { x: 0.305, y: 0.38, w: 0.375, h: 0.40 } },
  { id: 'bot',    label: 'ҚМЖ көмекшісі',          focus: 0.52, span: 0.32, hot: { x: 0.375, y: 0.02, w: 0.285, h: 0.92 } },
  { id: 'newton', label: 'Ньютонның бірінші заңы', focus: 0.51, span: 0.46, hot: { x: 0.30, y: 0.24, w: 0.415, h: 0.32 } },
];
