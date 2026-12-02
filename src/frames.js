// Видео кадрлары: JPEG файлдары бір рет жүктеледі (жадта сығылған күйде),
// ал ағымдағы және көрші өту кадрлары алдын ала ImageBitmap-қа ашылады —
// айналдыру кезінде браузер кадрды қайта декодтамайды, сондықтан қозғалыс тегіс.
import { transitions } from './media.config.js';

const base = import.meta.env.BASE_URL;
const pad = (n) => String(n).padStart(4, '0');
const T = transitions.length;

export class FrameStore {
  constructor(onProgress) {
    this.blobs = transitions.map((t) => new Array(t.count).fill(null));
    this.bmp = transitions.map((t) => new Array(t.count).fill(null));
    this.pending = new Set();
    this.loaded = 0;
    this.failed = 0;
    this.total = transitions.reduce((s, t) => s + t.count, 0);
    this.onProgress = onProgress;
    this.fetchQ = [];
    this.window = [0, 1];
    this.decoding = 0;
    this.pinned = new Set(this.stopKeys());
  }
  stopKeys() {
    const k = [[0, 0]];
    transitions.forEach((tr, t) => k.push([t, tr.count - 1]));
    return k.map(([t, i]) => t + ':' + i);
  }
  url(t, i) { return `${base}${transitions[t].frames}/${pad(i + 1)}.jpg`; }

  start() {
    const seen = new Set();
    const push = (t, i) => { const key = t + ':' + i; if (!seen.has(key)) { seen.add(key); this.fetchQ.push([t, i]); } };
    push(0, 0);
    transitions.forEach((tr, t) => push(t, tr.count - 1));
    for (let t = 0; t < T; t++) {
      const n = transitions[t].count;
      for (let i = 0; i < n; i += 6) push(t, i);
      for (let i = 0; i < n; i++) push(t, i);
    }
    for (let k = 0; k < 6; k++) this.fetchNext();
  }
  fetchNext() {
    const job = this.fetchQ.shift();
    if (!job) return;
    const [t, i] = job;
    fetch(this.url(t, i)).then((r) => (r.ok ? r.blob() : Promise.reject())).then((b) => {
      this.blobs[t][i] = b; this.loaded++;
      this.onProgress && this.onProgress(this.loaded, this.total, this.failed);
      this.pumpDecode();
    }, () => { this.failed++; this.onProgress && this.onProgress(this.loaded, this.total, this.failed); })
      .finally(() => this.fetchNext());
  }

  // Камера позициясына қарай декодталатын өтулер терезесі
  setCamera(u) {
    const cur = Math.min(T - 1, Math.max(0, Math.ceil(u) - 1));
    const frac = u - cur;
    const other = frac < 0.5 ? cur - 1 : cur + 1;
    const w = [cur];
    if (other >= 0 && other < T) w.push(other);
    if (w.join() !== this.window.join()) {
      this.window = w;
      // терезеден тыс кадрларды босату (аялдама кадрлары қалады)
      for (let t = 0; t < T; t++) {
        if (w.includes(t)) continue;
        this.bmp[t].forEach((b, i) => {
          if (b && !this.pinned.has(t + ':' + i)) { b.close?.(); this.bmp[t][i] = null; }
        });
      }
    }
    this.focus = { t: cur, i: Math.round(Math.min(1, Math.max(0, frac)) * (transitions[cur].count - 1)) };
    this.pumpDecode();
  }
  nextToDecode() {
    // алдымен аялдама кадрлары, сосын ағымдағы кадрдың маңы
    for (const key of this.pinned) {
      const [t, i] = key.split(':').map(Number);
      if (!this.bmp[t][i] && this.blobs[t][i] && !this.pending.has(key)) return [t, i];
    }
    const f = this.focus || { t: 0, i: 0 };
    for (const t of this.window) {
      const n = transitions[t].count;
      const c = t === f.t ? f.i : (t < f.t ? n - 1 : 0);
      for (let d = 0; d < n; d++) {
        for (const i of [c + d, c - d]) {
          if (i < 0 || i >= n) continue;
          const key = t + ':' + i;
          if (!this.bmp[t][i] && this.blobs[t][i] && !this.pending.has(key)) return [t, i];
        }
      }
    }
    return null;
  }
  pumpDecode() {
    while (this.decoding < 3) {
      const job = this.nextToDecode();
      if (!job) return;
      const [t, i] = job, key = t + ':' + i;
      this.pending.add(key); this.decoding++;
      createImageBitmap(this.blobs[t][i]).then((b) => {
        const keep = this.window.includes(t) || this.pinned.has(key);
        if (keep) this.bmp[t][i] = b; else b.close?.();
      }, () => {}).finally(() => { this.pending.delete(key); this.decoding--; this.pumpDecode(); });
    }
  }
  has(t, i) { return !!this.bmp[t][i]; }
  // Дайын кадрлардың ішінен ең жақынын табу
  get(t, i) {
    const r = this.bmp[t];
    if (r[i]) return r[i];
    for (let d = 1; d < r.length; d++) {
      if (i - d >= 0 && r[i - d]) return r[i - d];
      if (i + d < r.length && r[i + d]) return r[i + d];
    }
    return null;
  }
  stopFrame(k) { return k === 0 ? this.bmp[0][0] : this.bmp[k - 1][transitions[k - 1].count - 1]; }
}
