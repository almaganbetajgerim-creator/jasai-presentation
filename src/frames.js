// Видео кадрларын алдын ала жүктеу. Сұралған кадр дайын болмаса — соңғы дайын кадр қолданылады.
import { transitions } from './media.config.js';

const base = import.meta.env.BASE_URL;
const pad = (n) => String(n).padStart(4, '0');

export class FrameStore {
  constructor(onProgress) {
    this.imgs = transitions.map((t) => new Array(t.count).fill(null));
    this.ready = transitions.map((t) => new Array(t.count).fill(false));
    this.failed = 0;
    this.loaded = 0;
    this.total = transitions.reduce((s, t) => s + t.count, 0);
    this.onProgress = onProgress;
    this.queue = [];
    this.active = 0;
  }
  url(t, i) { return `${base}${transitions[t].frames}/${pad(i + 1)}.jpg`; }
  // Алдымен аялдама кадрлары, содан кейін өтулер ретімен
  start(priorityTransition = 0) {
    const seen = new Set();
    const push = (t, i) => { const k = t * 10000 + i; if (!seen.has(k)) { seen.add(k); this.queue.push([t, i]); } };
    push(0, 0);
    transitions.forEach((tr, t) => push(t, tr.count - 1));
    const order = [priorityTransition, ...transitions.map((_, t) => t).filter((t) => t !== priorityTransition)];
    for (const t of order) {
      const n = transitions[t].count;
      // алдымен сирек кадрлар (тез көрініс үшін), сосын қалғаны
      for (let i = 0; i < n; i += 8) push(t, i);
      for (let i = 0; i < n; i++) push(t, i);
    }
    for (let k = 0; k < 8; k++) this.pump();
  }
  pump() {
    if (!this.queue.length) return;
    const [t, i] = this.queue.shift();
    this.active++;
    const img = new Image();
    img.decoding = 'async';
    img.src = this.url(t, i);
    const done = (ok) => {
      this.active--;
      if (ok) { this.imgs[t][i] = img; this.ready[t][i] = true; this.loaded++; } else this.failed++;
      this.onProgress && this.onProgress(this.loaded, this.total, this.failed);
      this.pump();
    };
    img.decode().then(() => done(true), () => done(false));
  }
  // Дайын кадрлардың ішінен ең жақынын табу
  get(t, i) {
    const r = this.ready[t];
    if (r[i]) return this.imgs[t][i];
    for (let d = 1; d < r.length; d++) {
      if (i - d >= 0 && r[i - d]) return this.imgs[t][i - d];
      if (i + d < r.length && r[i + d]) return this.imgs[t][i + d];
    }
    return null;
  }
  stopReady(k) {
    return k === 0 ? this.ready[0][0] : this.ready[k - 1][transitions[k - 1].count - 1];
  }
}
