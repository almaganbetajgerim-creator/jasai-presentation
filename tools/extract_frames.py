"""Видеолардан кадрларды шығару: python tools/extract_frames.py
public/media/video/1.mp4..4.mp4 -> public/media/frames/<n>/0001.jpg ..."""
import cv2, numpy as np, os, glob, json
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'media')
out = {}
for f in sorted(glob.glob(os.path.join(ROOT, 'video', '*.mp4'))):
    name = os.path.splitext(os.path.basename(f))[0]
    d = os.path.join(ROOT, 'frames', name); os.makedirs(d, exist_ok=True)
    for old in glob.glob(os.path.join(d, '*.jpg')): os.remove(old)
    c = cv2.VideoCapture(f); i = 0
    while True:
        ok, fr = c.read()
        if not ok: break
        if fr.shape[1] != 1280: fr = cv2.resize(fr, (1280, 720), interpolation=cv2.INTER_AREA)
        i += 1
        cv2.imencode('.jpg', fr, [cv2.IMWRITE_JPEG_QUALITY, 84])[1].tofile(os.path.join(d, f'{i:04d}.jpg'))
    out[name] = i; print(name, i, 'кадр')
json.dump(out, open(os.path.join(ROOT, 'frames', 'counts.json'), 'w'))
