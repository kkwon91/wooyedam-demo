// 우예담 관리자 데모 — 홈페이지와 같은 localStorage 키(wyd.admin.v1)를 써서 공지·문구·가격·품절·주문 링크가 홈페이지에 바로 보인다.
// 운영판: 저장 → 서버에 기록 → 홈페이지 다시 빌드(화면·JSON-LD·llms.txt 함께). 금칙어 규칙은 빌드 점검과 같은 파일에서 온다.
(function () {
  var KEY = 'wyd.admin.v1', D = window.WYD, RULES = D.rules || [];
  var STORE_RX = /^https:\/\/smartstore\.naver\.com\/wooyedamplus(\/products\/\d+)?\/?$/;
  var load = function () { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } };
  var save = function (s) { localStorage.setItem(KEY, JSON.stringify(s)); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
  var won = function (n) { return Number(n).toLocaleString('ko-KR') + '원'; };
  var pad = function (n) { return (n < 10 ? '0' : '') + n; };
  var today = function () { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  var now = function () { var d = new Date(); return today() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); };
  function log(what, before, after) { var s = load(); s.log = s.log || []; s.log.unshift({ t: now(), who: 'wooyedam(데모)', what: what, before: before, after: after }); save(s); }
  function lint(text) { var hits = []; RULES.forEach(function (r) { r.patterns.forEach(function (p) { var m = String(text).match(new RegExp(p)); if (m) hits.push({ rule: r.rule, word: m[0], hint: r.hint || '' }); }); }); return hits; }
  function ask(msg) { return new Promise(function (res) { var d = document.getElementById('dlg'); document.getElementById('dlgMsg').textContent = msg; d.hidden = false; document.getElementById('dlgYes').onclick = function () { d.hidden = true; res(true); }; document.getElementById('dlgNo').onclick = function () { d.hidden = true; res(false); }; }); }
  function prod(id) { return D.products.filter(function (p) { return p.id === id; })[0]; }
  function eff(key, dflt) { var e = load().edits || {}; return e[key] != null ? e[key] : dflt; }
  var warnHtml = function (hits, extra) { return '<div class="warn"><b>저장하지 않았습니다.</b><br>' + hits.map(function (h) { return '‘' + esc(h.word) + '’ — ' + esc(h.rule) + (h.hint ? '. ' + esc(h.hint) : ''); }).join('<br>') + (extra || []).map(function (x) { return (hits.length ? '<br>' : '') + esc(x); }).join('<br>') + '</div>'; };

  // ---- 로그인(데모) ----
  var app = document.getElementById('app'), login = document.getElementById('login');
  function enter() { login.remove ? login.remove() : (login.hidden = true); app.hidden = false; route(); }
  if (sessionStorage.getItem('wyd.login') === '1' || Number(localStorage.getItem('wyd.login.until') || 0) > Date.now()) enter();
  document.getElementById('loginForm').addEventListener('submit', function (e) {
    e.preventDefault(); var f = e.target;
    if (f.id.value === 'wooyedam' && f.pw.value === 'demo1234') { sessionStorage.setItem('wyd.login', '1'); localStorage.setItem('wyd.login.until', String(Date.now() + 8 * 3600e3)); enter(); } else document.getElementById('loginErr').hidden = false;
  });
  document.getElementById('logout').onclick = function () { sessionStorage.removeItem('wyd.login'); localStorage.removeItem('wyd.login.until'); location.hash = ''; location.reload(); };
  window.addEventListener('hashchange', function () { if (!app.hidden) route(); });

  var V = document.getElementById('view');
  var VIEWS = { home: home, products: products, notice: notice, edit: editMode, inbox: inbox, drafts: drafts, stats: stats, log: logView };
  function route() {
    var h = (location.hash || '#home').slice(1).split('/');
    document.querySelectorAll('#menu a').forEach(function (a) { a.classList.toggle('on', a.getAttribute('data-v') === h[0]); });
    (VIEWS[h[0]] || home)(h[1]); window.scrollTo(0, 0);
  }

  // ---- 지금 하실 일 ----
  function inquiries() {
    var s = load(); if (!s.inbox) { s.inbox = [
      { id: 1, at: '2026-12-14 10:12', topic: '기업·VIP 견적', budget: '20만 원 안팎', company: '예시 회사 A', who: '김○○', contact: '010-****-1234', email: '', count: '30', date: '2027-02-03', set: '프리미엄', pack: '고급 선물 포장', topper: '한 해 고마웠습니다', memo: '서울 20곳, 경기 10곳', status: '새 문의', note: '', example: true },
      { id: 2, at: '2026-12-12 16:40', topic: '기업·VIP 견적', company: '예시 회사 B', who: '이○○', contact: '010-****-5678', email: '', count: '8', date: '', set: '둘 다 보고 상의', pack: '', topper: '', memo: '예산 안에서 추천 부탁', status: '연락함', note: '톡톡으로 중량 안내함', example: true }]; save(s); }
    return load().inbox;
  }
  function home() {
    var s = load(); var so = s.soldout || {}; var soN = Object.keys(so).filter(function (k) { return so[k]; }).length;
    var inq = inquiries().filter(function (q) { return q.status === '새 문의'; }).length;
    var n = s.notice; var noticeOn = n && n.text && (!n.to || today() <= n.to);
    var priced = Object.keys(s.prices || {}).length;
    var todo = inq ? '새 문의 ' + inq + '건에 연락해 주세요.' : !noticeOn ? '설 연휴 앞 마지막 발송일이 정해지면 명절 배송 공지를 넣어 주세요.' : !priced ? '중량별 스마트스토어 판매가를 넣어 주세요(지금은 홈페이지에 ‘확인 필요’로 보입니다).' : '할 일 없음';
    V.innerHTML = '<h2>지금 하실 일</h2><p class="todo">' + esc(todo) + '</p>' +
      '<div class="nums"><div><b>' + inq + '</b>새 문의</div><div><b>' + priced + '/10</b>가격 넣은 중량</div><div><b>' + soN + '</b>품절 중량</div><div><b>' + (noticeOn ? '켜짐' : '없음') + '</b>명절 배송 공지</div></div>' +
      '<h3>사장님께 여쭤 볼 값 ' + D.tbd.length + '가지</h3><p class="small">홈페이지에 ‘확인 필요’로 보이는 칸입니다. 답을 주시면 상품 화면이나 원장에서 바꾸고, 공개 전에는 하나도 남지 않아야 합니다.</p>' +
      '<table><thead><tr><th>무엇</th><th>질문 번호</th><th>지금 받은 값(출처마다)</th></tr></thead><tbody>' +
      D.tbd.map(function (t) { return '<tr><td>' + esc(t.what) + '</td><td class="nowrap">' + esc(t.w || '') + '</td><td class="small">' + esc(t.ref || '—') + '</td></tr>'; }).join('') + '</tbody></table>';
  }

  // ---- 상품·가격·품절 ----
  function products(id) {
    if (id) return editProduct(id);
    var s = load(); var so = s.soldout || {}, pr = s.prices || {}, order = s.order || {};
    V.innerHTML = '<h2>상품·가격·품절</h2><p class="small">홈페이지의 선물세트 목록, 세트 쪽, 검색엔진이 읽는 상품 정보(Product)가 모두 여기 값에서 나옵니다. 품절은 바로 켜고 끌 수 있습니다.</p>' +
      D.products.slice().sort(function (a, b) { return (order[a.id] || a.order) - (order[b.id] || b.order); }).map(function (p) {
        return '<div class="card"><p class="q">' + esc(p.name) + ' <span class="chip">노출 순서 ' + (order[p.id] || p.order) + '</span></p>' +
          '<table class="opts"><thead><tr><th>중량</th><th>고기 포장</th><th class="num">판매가</th><th>품절</th></tr></thead><tbody>' +
          p.options.map(function (o) { return '<tr><td>' + esc(o.weight) + '</td><td>' + esc(o.pack) + '</td><td class="num">' + (pr[o.id] ? won(pr[o.id]) : '<span class="chip">확인 필요</span>') + '</td><td><label style="font-weight:400;display:inline-flex;gap:6px;align-items:center"><input type="checkbox" data-so="' + o.id + '" data-p="' + p.id + '"' + (so[o.id] ? ' checked' : '') + '>품절</label></td></tr>'; }).join('') +
          '</tbody></table><p class="row-act" style="margin-top:12px"><a href="#products/' + p.id + '">고치기(한눈에 표·가격·링크·사진)</a><a href="../gift-sets/' + p.id + '/" target="_blank" rel="noopener">홈페이지에서 보기</a></p></div>';
      }).join('');
    V.querySelectorAll('input[data-so]').forEach(function (cb) {
      cb.onchange = function () { var s = load(); s.soldout = s.soldout || {}; var id = cb.getAttribute('data-so'); s.soldout[id] = cb.checked; if (!cb.checked) delete s.soldout[id]; save(s); var p = prod(cb.getAttribute('data-p')); var o = p.options.filter(function (x) { return x.id === id; })[0]; log(p.short + ' ' + o.weight + ' ' + o.pack + ' 품절', cb.checked ? '판매 중' : '품절', cb.checked ? '품절' : '판매 중'); };
    });
  }

  function editProduct(id) {
    var p = prod(id); if (!p) return products();
    var s = load(); var pr = s.prices || {}, so = s.soldout || {}, links = s.links || {}, order = s.order || {}, chk = s.priceChecked || {};
    V.innerHTML = '<h2>' + esc(p.name) + '</h2><div id="msg"></div>' +
      '<form id="pf" novalidate>' +
      '<fieldset><legend>기본</legend><div class="form">' +
      '<label class="full">한 줄 소개(세트 카드·검색 설명에 같이 쓰임)<textarea name="line" maxlength="120">' + esc(eff(p.id + '.line', p.line)) + '</textarea></label>' +
      '<label>노출 순서<input name="order" type="number" min="1" max="9" value="' + esc(order[p.id] || p.order) + '"></label>' +
      '<label>스마트스토어 상품 주소<input name="url" type="url" value="' + esc(links[p.id] || p.store_url) + '" placeholder="https://smartstore.naver.com/wooyedamplus/products/..."></label>' +
      '<p class="small full">‘스마트스토어에서 주문’ 버튼이 이 주소로 갑니다. 우예담푸드 스토어 주소만 받습니다. 상품별 주소를 받기 전에는 스토어 첫 화면으로 둡니다.</p>' +
      '</div></fieldset>' +
      '<fieldset><legend>중량별 구성·가격·품절</legend><p class="small">판매가는 스마트스토어에 적힌 값과 같게 넣고 확인한 날을 적습니다. 다른 판매처 값은 아래 ‘참고 값’에만 있고 홈페이지에 나가지 않습니다.</p>' +
      '<table class="opts"><thead><tr><th>중량</th><th>구성</th><th class="num">판매가(원)</th><th>품절</th></tr></thead><tbody>' +
      p.options.map(function (o) { return '<tr><td>' + esc(o.weight) + '<br><span class="small">' + esc(o.pack) + '</span></td><td><input name="parts:' + o.id + '" value="' + esc(eff(p.id + '.opt.' + o.id + '.parts', o.parts)) + '" aria-label="' + esc(o.weight) + ' 구성"></td><td class="num"><input name="price:' + o.id + '" type="number" min="0" step="100" value="' + esc(pr[o.id] || '') + '" aria-label="' + esc(o.weight) + ' 판매가"></td><td><input type="checkbox" name="so:' + o.id + '"' + (so[o.id] ? ' checked' : '') + ' aria-label="' + esc(o.weight) + ' 품절"></td></tr>'; }).join('') +
      '</tbody></table><div class="form"><label>가격 확인한 날<input name="checked" type="date" value="' + esc(chk[p.id] || '') + '"></label></div>' +
      '<details><summary>참고 값 — 다른 판매처 화면 값</summary><table><thead><tr><th>중량</th><th class="num">값</th><th>어디</th><th>확인일</th></tr></thead><tbody>' +
      p.ref_prices.map(function (r) { return '<tr><td>' + esc(r.label) + '</td><td class="num">' + won(r.price) + '</td><td class="small">' + esc(r.where) + '</td><td>' + esc(r.checked) + '</td></tr>'; }).join('') + '</tbody></table></details></fieldset>' +
      '<fieldset><legend>한눈에 표 — 칸마다 따로</legend><p class="small">모르는 칸은 ‘확인 필요’로 두면 홈페이지에도 그대로 보입니다. 지어 쓰지 않습니다.</p><div class="form">' +
      p.spec.map(function (x) { return '<label>' + esc(x.k) + (x.src || x.w ? ' <span class="small src">' + (x.src ? '근거 ' + esc(x.src) : '') + (x.w ? (x.src ? ' · ' : '') + '여쭤 볼 값 ' + esc(x.w) : '') + '</span>' : '') + '<input name="spec:' + esc(x.k) + '" value="' + esc(eff(p.id + '.spec.' + x.k, x.v)) + '"></label>'; }).join('') +
      '</div></fieldset>' +
      '<fieldset><legend>사진</legend><p class="small">올린 사진은 긴 변 1600px 로 줄여 다시 그리므로 촬영 정보(EXIF·위치)가 빠집니다. 세트 사진은 정사각으로 맞춥니다.</p><input type="file" accept="image/jpeg,image/png,image/webp" id="ph"><p class="small" id="phMsg"></p></fieldset>' +
      '<div class="row-act"><button type="submit">저장</button><a href="#products">목록으로</a><span class="small">운영판: 저장하면 홈페이지를 다시 만들어 화면과 상품 정보(JSON-LD)가 같이 바뀝니다.</span></div></form>';
    document.getElementById('ph').onchange = function (e) {
      var f = e.target.files[0]; if (!f) return; var im = new Image(); im.onload = function () {
        var k = Math.min(1, 1600 / Math.max(im.width, im.height)); var c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        var kb = Math.round(c.toDataURL('image/jpeg', 0.82).length * 0.75 / 1024);
        document.getElementById('phMsg').textContent = '줄인 크기 ' + c.width + '×' + c.height + ', 약 ' + kb + 'KB, 촬영 정보 없음. ' + (Math.abs(im.width - im.height) > 4 ? '정사각이 아닙니다 — 세트 사진은 정사각으로 맞춰 주세요.' : '정사각 확인.') + ' (데모라 저장하지 않습니다)';
      }; im.src = URL.createObjectURL(f);
    };
    document.getElementById('pf').addEventListener('submit', function (e) {
      e.preventDefault(); var f = e.target; var msg = document.getElementById('msg');
      var texts = [f.line.value].concat(p.spec.map(function (x) { return f['spec:' + x.k].value; })).concat(p.options.map(function (o) { return f['parts:' + o.id].value; }));
      var hits = []; texts.forEach(function (t) { hits = hits.concat(lint(t)); });
      var extra = [];
      var url = f.url.value.trim(); if (!STORE_RX.test(url)) extra.push('스마트스토어 주소가 아닙니다. https://smartstore.naver.com/wooyedamplus 로 시작하는 주소만 받습니다.');
      p.options.forEach(function (o) { var v = f['price:' + o.id].value; if (v && (!/^\d+$/.test(v) || Number(v) < 1000)) extra.push(o.weight + ' 판매가는 원 단위 숫자로 넣어 주세요.'); });
      var anyPrice = p.options.some(function (o) { return f['price:' + o.id].value; });
      if (anyPrice && !f.checked.value) extra.push('가격을 넣었으면 확인한 날도 적어 주세요.');
      if (hits.length || extra.length) { msg.innerHTML = warnHtml(hits, extra); window.scrollTo(0, 0); return; }
      var s = load(); s.edits = s.edits || {}; s.prices = s.prices || {}; s.soldout = s.soldout || {}; s.links = s.links || {}; s.order = s.order || {}; s.priceChecked = s.priceChecked || {};
      var changed = [];
      var setE = function (key, dflt, v, label) { var b = eff(key, dflt); if (String(b) !== String(v)) { s.edits[key] = v; changed.push([label, b, v]); } };
      setE(p.id + '.line', p.line, f.line.value.trim(), '한 줄 소개');
      p.spec.forEach(function (x) { setE(p.id + '.spec.' + x.k, x.v, f['spec:' + x.k].value.trim() || '확인 필요', '한눈에 표 · ' + x.k); });
      p.options.forEach(function (o) {
        setE(p.id + '.opt.' + o.id + '.parts', o.parts, f['parts:' + o.id].value.trim(), o.weight + ' 구성');
        var v = f['price:' + o.id].value; var b = s.prices[o.id] || '';
        if (String(b) !== String(v)) { if (v) s.prices[o.id] = Number(v); else delete s.prices[o.id]; changed.push([o.weight + ' ' + o.pack + ' 판매가', b ? won(b) : '확인 필요', v ? won(v) : '확인 필요']); }
        var sv = f['so:' + o.id].checked; if (!!s.soldout[o.id] !== sv) { if (sv) s.soldout[o.id] = true; else delete s.soldout[o.id]; changed.push([o.weight + ' ' + o.pack + ' 품절', sv ? '판매 중' : '품절', sv ? '품절' : '판매 중']); }
      });
      if ((s.links[p.id] || p.store_url) !== url) { changed.push(['스마트스토어 주소', s.links[p.id] || p.store_url, url]); s.links[p.id] = url; }
      var ov = Number(f.order.value) || p.order; if ((s.order[p.id] || p.order) !== ov) { changed.push(['노출 순서', s.order[p.id] || p.order, ov]); s.order[p.id] = ov; }
      if (f.checked.value && s.priceChecked[p.id] !== f.checked.value) { s.priceChecked[p.id] = f.checked.value; changed.push(['가격 확인일', '', f.checked.value]); }
      save(s); changed.forEach(function (c) { log(p.short + ' · ' + c[0], c[1], c[2]); });
      msg.innerHTML = '<div class="ok">저장했습니다(' + changed.length + '곳). <a href="../gift-sets/' + p.id + '/" target="_blank" rel="noopener">홈페이지에서 보기</a></div>'; window.scrollTo(0, 0);
    });
  }

  // ---- 명절 배송 공지 ----
  function notice() {
    var n = load().notice || { text: '', from: '', to: '' };
    V.innerHTML = '<h2>명절 배송 공지</h2><p class="small">기간을 넣으면 그 기간에만 홈페이지 맨 위에 한 줄로 뜹니다. 날짜와 시각으로 담담하게 씁니다.</p><div id="msg"></div>' +
      '<form id="nf"><div class="form"><label class="full">공지 문구<input name="text" maxlength="90" value="' + esc(n.text) + '" placeholder="예: 설 선물은 2월 2일(화) ○시 주문까지 연휴 전에 보냅니다."></label>' +
      '<label>보이기 시작하는 날<input name="from" type="date" value="' + esc(n.from) + '"></label><label>끝나는 날<input name="to" type="date" value="' + esc(n.to) + '"></label></div>' +
      '<div class="row-act"><button type="submit">저장</button><button type="button" class="ghost" id="nOff">공지 내리기</button><a href="../" target="_blank" rel="noopener">홈페이지에서 보기</a></div></form>';
    document.getElementById('nf').onsubmit = function (e) {
      e.preventDefault(); var f = e.target; var hits = lint(f.text.value); var extra = [];
      if (!f.text.value.trim()) extra.push('공지 문구를 적어 주세요.');
      if (f.from.value && f.to.value && f.from.value > f.to.value) extra.push('끝나는 날이 시작하는 날보다 앞입니다.');
      if (hits.length || extra.length) { document.getElementById('msg').innerHTML = warnHtml(hits, extra); return; }
      var s = load(); var before = (s.notice || {}).text || '없음'; s.notice = { text: f.text.value.trim(), from: f.from.value, to: f.to.value }; save(s); log('명절 배송 공지', before, s.notice.text + ' (' + (s.notice.from || '오늘') + '~' + (s.notice.to || '계속') + ')');
      document.getElementById('msg').innerHTML = '<div class="ok">저장했습니다. <a href="../" target="_blank" rel="noopener">홈페이지에서 보기</a></div>';
    };
    document.getElementById('nOff').onclick = function () { ask('공지를 내릴까요?').then(function (y) { if (!y) return; var s = load(); var b = (s.notice || {}).text || '없음'; delete s.notice; save(s); log('명절 배송 공지 내림', b, '없음'); notice(); }); };
  }

  // ---- 문구 수정(홈페이지를 그대로 열어 점선 칸을 고침) ----
  function editMode() {
    var s = load(); var ed = s.edits || {}; var keys = Object.keys(ed);
    V.innerHTML = '<h2>문구 수정</h2><p class="small">아래 화면에서 점선 칸을 눌러 고치고 칸 밖을 누르면 저장됩니다. 금칙어가 있으면 저장하지 않습니다. 가격·한눈에 표는 ‘상품·가격·품절’에서 고칩니다.</p>' +
      '<div class="row-act" style="margin-bottom:12px"><label style="display:flex;gap:8px;align-items:center">쪽<select id="pg" style="width:auto">' + D.pages.map(function (x) { return '<option value="' + esc(x.p) + '">' + esc(x.title.split(' | ')[0].split(' — ')[0]) + '</option>'; }).join('') + '</select></label><a id="big" href="../?edit=1" target="_blank" rel="noopener">새 창에서 크게</a></div>' +
      '<div class="frame-wrap"><iframe id="fr" src="../?edit=1" title="홈페이지 문구 수정 화면"></iframe></div>' +
      '<h3>바뀐 곳 ' + keys.length + '</h3>' + (keys.length ? '<table><thead><tr><th>칸</th><th>지금 문구</th><th></th></tr></thead><tbody>' + keys.map(function (k) { return '<tr><td class="small">' + esc(k) + '</td><td>' + esc(ed[k]) + '</td><td><button type="button" class="ghost" data-undo="' + esc(k) + '">처음 문구로</button></td></tr>'; }).join('') + '</tbody></table><p style="margin-top:12px"><button type="button" class="ghost" id="undoAll">모두 처음 문구로</button></p>' : '<p>아직 바뀐 곳이 없습니다.</p>');
    document.getElementById('pg').onchange = function (e) { var src = '../' + e.target.value + '?edit=1'; document.getElementById('fr').src = src; document.getElementById('big').href = src; };
    V.querySelectorAll('[data-undo]').forEach(function (b) { b.onclick = function () { var s = load(); var k = b.getAttribute('data-undo'); var v = s.edits[k]; delete s.edits[k]; save(s); log('처음 문구로 · ' + k, v, '처음 문구'); editMode(); }; });
    var ua = document.getElementById('undoAll'); if (ua) ua.onclick = function () { ask('바꾼 문구를 모두 처음으로 돌릴까요?').then(function (y) { if (!y) return; var s = load(); s.edits = {}; save(s); log('문구 모두 처음으로', keys.length + '곳', '0곳'); editMode(); }); };
  }

  // ---- 문의함 ----
  function inbox() {
    var list = inquiries(); var ST = ['새 문의', '연락함', '견적 보냄', '완료', '취소'];
    V.innerHTML = '<h2>문의함</h2><p class="small">홈페이지 상담·견적 양식(기업·VIP 견적, 상견례·이바지 맞춤 상담, 답례품 상담, 배송 상담, 협업·납품 문의)으로 들어온 문의입니다. <span class="chip">예시</span> 표시는 보여 드리려고 넣은 예시입니다. 연락처는 이 화면에서만 봅니다.</p>' +
      '<p class="row-act"><button type="button" class="ghost" id="csv">표 파일(CSV)로 받기</button></p>' +
      list.map(function (q) { return '<div class="inq"><div>' + '<span class="chip">' + esc(q.topic || '기업·VIP 견적') + '</span> ' + '<b>' + esc(q.company || q.who) + '</b>' + (q.company ? ' · ' + esc(q.who) : '') + (q.example ? '<span class="chip">예시</span>' : '') + (q.demo ? '<span class="chip">미리보기 양식</span>' : '') + ' · <span class="small">' + esc(q.at) + '</span>' +
        '<p>' + [q.count ? '수량 ' + esc(q.count) : '', '받을 날 ' + esc(q.date || '미정'), q.budget ? '세트당 예산 ' + esc(q.budget) : '', q.set ? esc(q.set) : '', q.pack ? esc(q.pack) : ''].filter(Boolean).join(' · ') + '</p>' + (q.topper ? '<p class="small">메시지토퍼: ' + esc(q.topper) + '</p>' : '') + (q.memo ? '<p>' + esc(q.memo) + '</p>' : '') + '<p class="small">연락처 ' + esc(q.contact) + (q.email ? ' · ' + esc(q.email) : '') + '</p></div>' +
        '<div><label>상태<select data-id="' + q.id + '">' + ST.map(function (x) { return '<option' + (x === q.status ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></label><label style="margin-top:8px">메모<input data-memo="' + q.id + '" value="' + esc(q.note) + '"></label></div></div>'; }).join('');
    V.querySelectorAll('select[data-id]').forEach(function (sel) { sel.onchange = function () { var s = load(); var q = s.inbox.filter(function (x) { return String(x.id) === sel.getAttribute('data-id'); })[0]; var b = q.status; q.status = sel.value; save(s); log('문의 · ' + (q.company || q.who) + ' 상태', b, q.status); }; });
    V.querySelectorAll('input[data-memo]').forEach(function (inp) { inp.onchange = function () { var s = load(); var q = s.inbox.filter(function (x) { return String(x.id) === inp.getAttribute('data-memo'); })[0]; var b = q.note; q.note = inp.value; save(s); log('문의 · ' + (q.company || q.who) + ' 메모', b || '없음', q.note); }; });
    document.getElementById('csv').onclick = function () {
      var rows = [['받은 때', '문의 종류', '회사·가게', '이름', '연락처', '이메일', '수량', '세트당 예산', '받을 날', '세트', '포장', '메시지토퍼', '문의 내용', '들어온 쪽', '상태', '메모']].concat(inquiries().map(function (q) { return [q.at, q.topic || '기업·VIP 견적', q.company, q.who, q.contact, q.email, q.count, q.budget, q.date, q.set, q.pack, q.topper, q.memo, q.page, q.status, q.note]; }));
      var csv = '﻿' + rows.map(function (r) { return r.map(function (c) { return '"' + String(c == null ? '' : c).replace(/"/g, '""') + '"'; }).join(','); }).join('\r\n');
      var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = '우예담_문의_' + today() + '.csv'; a.click();
    };
  }

  // ---- 손님 질문 초안(AI 초안 → 사람 승인) ----
  function drafts() {
    var s = load(); var done = s.draftDone || {};
    V.innerHTML = '<h2>손님 질문 초안</h2><p class="small">손님이 실제로 묻는 질문에 AI 가 우예담 자료 안에서만 답 초안을 만들고, 사장님이 승인하면 ‘손님 질문’ 쪽과 검색엔진이 읽는 문답(FAQ)에 함께 올라갑니다. 효능·최저가처럼 쓰면 안 되는 말이 있으면 게시 버튼이 잠깁니다. 가격·할인은 AI 가 초안을 만들지 않습니다.</p>' +
      D.drafts.map(function (d) {
        var a = (s.draftText || {})[d.id] != null ? s.draftText[d.id] : d.a; var hits = a ? lint(a) : [];
        var st = done[d.id];
        var badge = st ? '<span class="chip ok">' + esc(st) + '</span>' : d.grade === '사람만' ? '<span class="chip">사장님만 답함</span>' : !a ? '<span class="chip">초안 없음</span>' : hits.length ? '<span class="chip no">점검 걸림</span>' : '<span class="chip ok">점검 통과</span>';
        return '<div class="card" data-d="' + d.id + '"><p class="q">' + esc(d.q) + ' ' + badge + '</p><p class="small">들어온 곳: ' + esc(d.from) + (d.basis ? ' · 근거: ' + esc(d.basis) : '') + '</p>' +
          (d.why ? '<p>' + esc(d.why) + '</p>' : '') +
          '<label>' + (a || d.grade === '사람만' || d.why ? '답' : '답') + '<textarea data-a="' + d.id + '"' + (st ? ' disabled' : '') + ' placeholder="' + (d.grade === '사람만' || !d.a ? '사장님이 직접 적는 답' : '') + '">' + esc(a) + '</textarea></label>' +
          (hits.length ? '<div class="warn" style="margin-top:8px">' + hits.map(function (h) { return '‘' + esc(h.word) + '’ — ' + esc(h.rule); }).join('<br>') + '<br>효능·몸에 좋다는 말 대신 구성·중량·받는 법으로 답해 주세요.</div>' : '') +
          '<div class="row-act" style="margin-top:10px"><button type="button" data-check="' + d.id + '" class="ghost"' + (st ? ' disabled' : '') + '>다시 점검</button><button type="button" data-pub="' + d.id + '"' + (st || !a || hits.length ? ' disabled' : '') + '>승인해 게시</button><button type="button" class="ghost" data-hold="' + d.id + '"' + (st ? ' disabled' : '') + '>보류</button></div></div>';
      }).join('');
    V.querySelectorAll('[data-check]').forEach(function (b) { b.onclick = function () { var id = b.getAttribute('data-check'); var s = load(); s.draftText = s.draftText || {}; s.draftText[id] = V.querySelector('[data-a="' + id + '"]').value.trim(); save(s); drafts(); }; });
    V.querySelectorAll('[data-pub]').forEach(function (b) { b.onclick = function () {
      var id = b.getAttribute('data-pub'); var d = D.drafts.filter(function (x) { return x.id === id; })[0]; var a = V.querySelector('[data-a="' + id + '"]').value.trim();
      if (!a || lint(a).length) { drafts(); return; }
      ask('‘' + d.q + '’ 문답을 손님 질문 쪽에 올릴까요?').then(function (y) { if (!y) return; var s = load(); s.faqAdded = s.faqAdded || []; s.faqAdded.push({ q: d.q, a: a }); s.draftDone = s.draftDone || {}; s.draftDone[id] = '게시함'; save(s); log('손님 질문 게시', '초안', d.q); drafts(); });
    }; });
    V.querySelectorAll('[data-hold]').forEach(function (b) { b.onclick = function () { var id = b.getAttribute('data-hold'); var s = load(); s.draftDone = s.draftDone || {}; s.draftDone[id] = '보류'; save(s); log('손님 질문 보류', '초안', D.drafts.filter(function (x) { return x.id === id; })[0].q); drafts(); }; });
  }

  // ---- 방문·주문 버튼 ----
  function stats() {
    var s = load(); var v = s.views || {}, c = s.clicks || {};
    var vmax = Math.max.apply(null, [1].concat(Object.keys(v).map(function (k) { return v[k]; })));
    var LAB = { 'premium': '프리미엄 세트', 'aged-21': 'AGED 21일 숙성 세트', header: '맨 위 ‘스마트스토어’', 'home-hero': '첫 화면 주문 문장', footer: '바닥글', faq: '손님 질문 쪽', wtb: '공식 판매처 쪽' };
    V.innerHTML = '<h2>방문·주문 버튼</h2><p class="small">이 브라우저에서 센 횟수입니다(데모). 운영판은 방문 기록 서버가 세고, 스마트스토어 쪽 통계에서는 링크에 붙인 표시(utm_source=wooyedam-site)로 이 홈페이지에서 넘어간 주문을 따로 볼 수 있습니다.</p>' +
      '<h3>‘스마트스토어에서 주문’ 누른 횟수</h3><table><thead><tr><th>어디서</th><th class="num">누름</th></tr></thead><tbody>' + Object.keys(LAB).map(function (k) { return '<tr><td>' + LAB[k] + '</td><td class="num">' + (c[k] || 0) + '</td></tr>'; }).join('') + '</tbody></table>' +
      '<h3>쪽별 방문</h3><table><thead><tr><th>쪽</th><th class="num">방문</th><th style="width:40%"></th></tr></thead><tbody>' +
      D.pages.map(function (x) { var n = v['/' + x.p] || 0; return '<tr><td>' + esc(x.title.split(' | ')[0].split(' — ')[0]) + '</td><td class="num">' + n + '</td><td><div class="bar" style="width:' + Math.round(n / vmax * 100) + '%"></div></td></tr>'; }).join('') + '</tbody></table>';
  }

  // ---- 변경 기록 ----
  function logView() {
    var l = load().log || [];
    V.innerHTML = '<h2>변경 기록</h2><p class="small">누가 언제 무엇을 바꿨는지 남깁니다.</p>' +
      (l.length ? '<table><thead><tr><th>언제</th><th>누가</th><th>무엇</th><th>전</th><th>후</th></tr></thead><tbody>' + l.map(function (x) { return '<tr><td>' + esc(x.t) + '</td><td>' + esc(x.who) + '</td><td>' + esc(x.what) + '</td><td>' + esc(x.before) + '</td><td>' + esc(x.after) + '</td></tr>'; }).join('') + '</tbody></table>' : '<p>아직 바뀐 것이 없습니다.</p>') +
      '<p style="margin-top:20px"><button type="button" class="ghost" id="reset">데모 처음 상태로</button></p>';
    document.getElementById('reset').onclick = function () { ask('공지·문구·가격·품절·문의·기록을 모두 지우고 처음 상태로 돌릴까요?').then(function (y) { if (y) { localStorage.removeItem(KEY); logView(); } }); };
  }
})();
