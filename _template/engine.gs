
const BY_ID = Object.fromEntries(Q.map(q => [q.id, q]));
const KIND = Object.assign({mc:'Trắc nghiệm', sc:'Tình huống', ord:'Sắp xếp thứ tự', img:'Nhìn ảnh chọn chỗ bấm'}, typeof KIND_LABELS !== 'undefined' ? KIND_LABELS : {});

function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('Kiểm tra quy trình đơn web – GIAO')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function ss_() { return SpreadsheetApp.getActiveSpreadsheet(); }
function sheet_(name, header) {
  const ss = ss_(); let sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); }
  if (header && sh.getLastRow() === 0) {
    sh.appendRow(header); sh.getRange(1, 1, 1, header.length).setFontWeight('bold').setBackground('#6e1423').setFontColor('#ffffff');
    sh.setFrozenRows(1);
  }
  return sh;
}
const LOG_HEADER = ['Thời gian nộp','Họ tên','Lần','Điểm','Tổng câu','%','Kết quả','Thời gian làm (phút)','Bước cần ôn','Câu sai (mã)','Câu đã hỏi (mã)','Email Google (nếu có)'];
function norm_(s) { return String(s || '').trim().replace(/\s+/g, ' ').toLowerCase(); }
function shuffle_(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function code_() { return Utilities.getUuid().slice(0, 8); }

function logRows_() {
  const sh = sheet_(SH_LOG, LOG_HEADER);
  const n = sh.getLastRow();
  return n < 2 ? [] : sh.getRange(2, 1, n - 1, LOG_HEADER.length).getValues();
}

function getHistory(name) {
  const key = norm_(name);
  const rows = logRows_().filter(r => norm_(r[1]) === key);
  return {
    max: MAX_ATTEMPTS,
    list: rows.map(r => ({at: new Date(r[0]).getTime(), n: r[2], score: r[3], total: r[4], pass: r[6] === 'Đạt'}))
  };
}

function getPaper(name) {
  name = String(name || '').trim();
  if (name.length < 2) throw new Error('Nhập họ tên trước khi làm bài.');
  const hist = getHistory(name);
  if (MAX_ATTEMPTS && hist.list.length >= MAX_ATTEMPTS) throw new Error('Bạn đã làm đủ ' + MAX_ATTEMPTS + ' lần.');
  const pick = (t, n) => shuffle_(Q.filter(q => q.t === t)).slice(0, n);
  const imgs = pick('img', MIX.img), ords = pick('ord', MIX.ord), scs = pick('sc', MIX.sc);
  const mcs = pick('mc', N_QUESTIONS - imgs.length - ords.length - scs.length);
  const list = shuffle_(mcs.concat(scs, imgs));
  ords.forEach((q, i) => list.splice(Math.min(list.length, 3 + i * 6), 0, q));
  const key = {}, out = [];
  list.forEach(q => {
    if (q.t === 'img') {
      const codes = [0,1,2,3].map(() => code_());
      key[q.id] = {t: 'img', ok: codes[q.a]};
      out.push({id: q.id, t: q.t, kind: KIND[q.t], q: q.q, img: q.img, o: codes.map((c, i) => ({c: c, x: String(i + 1)}))});
    } else {
      const codes = q.o.map(() => code_());
      key[q.id] = q.t === 'ord' ? {t: 'ord', ok: codes.slice()} : {t: q.t, ok: codes[0]};
      const opts = shuffle_(q.o.map((x, i) => ({c: codes[i], x: x})));
      out.push({id: q.id, t: q.t, kind: KIND[q.t], q: q.q, slip: q.slip || null, o: opts});
    }
  });
  const token = Utilities.getUuid();
  CacheService.getScriptCache().put('p_' + token, JSON.stringify({name: name, key: key, t0: Date.now()}), 21600);
  return {token: token, name: name, attempt: hist.list.length + 1, max: MAX_ATTEMPTS, pass: PASS_RATE, paper: out};
}

function submit(token, answers) {
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const cache = CacheService.getScriptCache();
    const raw = cache.get('p_' + token);
    if (!raw) throw new Error('Phiên làm bài đã hết hạn (quá 6 tiếng) hoặc đã nộp. Vui lòng làm lại.');
    const p = JSON.parse(raw); cache.remove('p_' + token);
    const hist = getHistory(p.name);
    if (MAX_ATTEMPTS && hist.list.length >= MAX_ATTEMPTS) throw new Error('Bạn đã làm đủ ' + MAX_ATTEMPTS + ' lần.');
    const ids = Object.keys(p.key), wrong = [];
    ids.forEach(id => {
      const k = p.key[id], a = answers ? answers[id] : null;
      const ok = k.t === 'ord' ? (Array.isArray(a) && a.join('|') === k.ok.join('|')) : a === k.ok;
      if (!ok) wrong.push(id);
    });
    const total = ids.length, score = total - wrong.length, pass = score / total >= PASS_RATE;
    const secs = Math.round((Date.now() - p.t0) / 1000), n = hist.list.length + 1;
    const steps = Array.from(new Set(wrong.map(id => STEPS[BY_ID[id].s])));
    let email = ''; try { email = Session.getActiveUser().getEmail() || ''; } catch (e) {}
    sheet_(SH_LOG, LOG_HEADER).appendRow([new Date(), p.name, n, score, total, Math.round(score / total * 100) / 100, pass ? 'Đạt' : 'Chưa đạt',
      Math.round(secs / 6) / 10, steps.join('; '), wrong.join(', '), ids.join(', '), email]);
    sheet_(SH_LOG).getRange(sheet_(SH_LOG).getLastRow(), 6).setNumberFormat('0%');
    rebuild_();
    return {
      name: p.name, n: n, score: score, total: total, pass: pass, secs: secs, steps: steps,
      review: wrong.map(id => {
        const q = BY_ID[id];
        const a = q.t === 'ord' ? q.o.map((x, i) => (i + 1) + '. ' + x).join('\n') : q.t === 'img' ? 'Số ' + (q.a + 1) : q.o[0];
        return {q: q.q, a: a, e: q.e, s: STEPS[q.s]};
      })
    };
  } finally { lock.releaseLock(); }
}

// Dựng lại 2 tab Tổng hợp + Câu hay sai từ tab Lượt làm
function rebuild_() {
  const rows = logRows_(), people = {}, order = [];
  rows.forEach(r => { const k = norm_(r[1]); if (!people[k]) { people[k] = []; order.push(k); } people[k].push(r); });
  const sum = [['Họ tên','Điểm lần 1 (tính đánh giá)','Kết quả lần 1','Ngày làm lần 1','Số lần đã làm','Điểm cao nhất','Lần 2','Lần 3','Bước cần ôn (lần 1)']];
  order.forEach(k => {
    const l = people[k], f = l[0];
    sum.push([f[1], f[3] + '/' + f[4], f[6], f[0], l.length, Math.max.apply(null, l.map(r => r[3])) + '/' + f[4],
      l[1] ? l[1][3] + '/' + l[1][4] : '', l[2] ? l[2][3] + '/' + l[2][4] : '', f[8]]);
  });
  const sh = sheet_(SH_SUM); sh.clear(); sh.getRange(1, 1, sum.length, sum[0].length).setValues(sum);
  sh.getRange(1, 1, 1, sum[0].length).setFontWeight('bold').setBackground('#6e1423').setFontColor('#ffffff'); sh.setFrozenRows(1);
  if (sum.length > 1) {
    sh.getRange(2, 4, sum.length - 1, 1).setNumberFormat('dd/MM/yyyy HH:mm');
    for (let i = 2; i <= sum.length; i++) sh.getRange(i, 3).setBackground(sum[i - 1][2] === 'Đạt' ? '#e3f4ea' : '#fbe6e4');
  }
  const st = {};
  rows.forEach(r => {
    String(r[10]).split(',').map(s => s.trim()).filter(Boolean).forEach(id => { (st[id] = st[id] || {n: 0, w: 0}).n++; });
    String(r[9]).split(',').map(s => s.trim()).filter(Boolean).forEach(id => { (st[id] = st[id] || {n: 0, w: 0}).w++; });
  });
  const hard = [['Câu hỏi','Bước','Số lần sai','Số lần được hỏi','Tỉ lệ sai']];
  Object.keys(st).filter(id => BY_ID[id]).sort((a, b) => st[b].w / st[b].n - st[a].w / st[a].n)
    .forEach(id => hard.push([BY_ID[id].q, STEPS[BY_ID[id].s], st[id].w, st[id].n, st[id].w / st[id].n]));
  const h = sheet_(SH_HARD); h.clear(); h.getRange(1, 1, hard.length, 5).setValues(hard);
  h.getRange(1, 1, 1, 5).setFontWeight('bold').setBackground('#6e1423').setFontColor('#ffffff'); h.setFrozenRows(1);
  if (hard.length > 1) h.getRange(2, 5, hard.length - 1, 1).setNumberFormat('0%');
}

// Chạy 1 lần sau khi dán code để tạo sẵn các tab
function setup() { sheet_(SH_LOG, LOG_HEADER); rebuild_(); }

// Ảnh minh hoạ: các file quiz_*.jpg nằm cùng thư mục với Google Sheet này
function getImages() {
  const out = {};
  try {
    const folder = DriveApp.getFileById(ss_().getId()).getParents().next();
    ['list', 'order', 'cod', 'transfer'].forEach(k => {
      const it = folder.getFilesByName('quiz_' + k + '.jpg');
      if (it.hasNext()) out[k] = 'data:image/jpeg;base64,' + Utilities.base64Encode(it.next().getBlob().getBytes());
    });
  } catch (e) {}
  return out;
}

// API cho trang bài test đặt ngoài (GitHub Pages): POST {fn, args}
function doPost(e) {
  let out;
  try {
    const req = JSON.parse(e.postData.contents);
    const fns = { getHistory: getHistory, getPaper: getPaper, submit: submit };
    if (!fns[req.fn]) throw new Error('Hàm không hợp lệ');
    out = { ok: true, data: fns[req.fn].apply(null, req.args || []) };
  } catch (err) { out = { ok: false, error: String(err && err.message || err) }; }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}
