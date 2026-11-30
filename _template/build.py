#!/usr/bin/env python3
"""Ghép 1 bài test: python3 build.py <thư-mục-bài>  (thư mục chứa config.json, qbank.js, img/)
Xuất ra: <thư-mục>/out/Code.gs (dán vào Apps Script) và <repo>/<slug>/index.html (GitHub Pages)."""
import sys, os, json, base64, re
here = os.path.dirname(os.path.abspath(__file__)); src = os.path.abspath(sys.argv[1])
cfg = json.load(open(os.path.join(src, 'config.json')))
qb = open(os.path.join(src, 'qbank.js')).read()
head = f"""// ===== {cfg['headline']} =====
const MAX_ATTEMPTS = {cfg['max_attempts']};
const N_QUESTIONS = {cfg['n_questions']};
const PASS_RATE = {cfg['pass_rate']};
const MIX = {json.dumps(cfg.get('mix', {'img':4,'ord':4,'sc':6}))};  // số câu mỗi loại; còn lại là trắc nghiệm
const SH_LOG = 'Lượt làm', SH_SUM = 'Tổng hợp', SH_HARD = 'Câu hay sai';
"""
os.makedirs(os.path.join(src, 'out'), exist_ok=True)
open(os.path.join(src, 'out', 'Code.gs'), 'w').write(head + qb + '\n' + open(os.path.join(here, 'engine.gs')).read())
imgs = {}
for key, rel in cfg.get('images', {}).items():
    p = os.path.join(src, rel); ext = 'png' if p.endswith('.png') else 'jpeg'
    imgs[key] = f'data:image/{ext};base64,' + base64.b64encode(open(p, 'rb').read()).decode()
n = cfg['n_questions']; pr = cfg['pass_rate']
page = open(os.path.join(here, 'page.html')).read()
for k, v in {'TAB_TITLE': cfg['tab_title'], 'BRAND_LINE': cfg['brand_line'], 'HEADLINE': cfg['headline'],
             'SUBTITLE': cfg['subtitle'], 'N': n, 'PASS_PCT': round(pr*100), 'PASS_N': -(-int(n*pr*1000)//1000),
             'MAX': cfg['max_attempts'] or '∞', 'MAX_LABEL': 'lần làm tối đa' if cfg['max_attempts'] else 'không giới hạn lần làm',
             'INTRO': cfg.get('intro','Gồm trắc nghiệm, tình huống thực tế và sắp xếp thứ tự. Làm xong sẽ thấy ngay câu sai và đáp án đúng để ôn lại.'),
             'NOTE': cfg.get('note','Điểm lần 1 dùng để đánh giá. Các lần sau để ôn luyện. Ghi đúng họ tên đầy đủ, mỗi lần làm dùng cùng một tên.')}.items():
    page = page.replace('{{'+k+'}}', str(v))
page = page.replace('__IMG__', json.dumps(imgs)).replace('__API__', cfg['api_url'])
dest = os.path.join(os.path.dirname(here), cfg['slug']); os.makedirs(dest, exist_ok=True)
open(os.path.join(dest, 'index.html'), 'w').write(page)
print('OK:', os.path.join(src, 'out', 'Code.gs'), '|', os.path.join(dest, 'index.html'))
