# JasAI клубы — презентация сайты

## Іске қосу (запуск)
    cd C:\Users\KOKO\Documents\Claude\JasAI\presentation
    npm run present
Немесе `Іске_қосу.bat` файлын екі рет басыңыз. Браузерде http://localhost:4173 ашылады, интернетсіз жұмыс істейді.

## Басқару
- Дөңгелек / тачпад / ← → / PageUp PageDown — сахналар арасында (бір қимыл = бір сахна)
- Escape — плеерді, панельді, симуляторды жабу
- «Толық экран» — жоғарғы оң жақта

## Медиа
Барлық жолдар: `src/media.config.js`. Файлдар: `public/media/`.
- Өту видеолары: `public/media/video/1.mp4 … 4.mp4` → ауыстырсаңыз, `npm run frames` орындаңыз
- Клуб жұмыстары: `public/media/works/` + config ішіндегі `works` тізімі
- IQadam сайты: config ішіндегі `links.iqadamSite`
