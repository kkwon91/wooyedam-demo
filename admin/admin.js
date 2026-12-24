// 우예담 관리자 데모 — 홈페이지와 같은 localStorage 키(wyd.admin.v1)를 써서 공지·문구·가격·품절·주문 링크가 홈페이지에 바로 보인다.
// 운영판: 저장 → 서버에 기록 → 홈페이지 다시 빌드(화면·JSON-LD·llms.txt 함께). 금칙어 규칙은 빌드 점검과 같은 파일에서 온다.
(function () {
  var KEY = 'wyd.admin.v1', D = window.WYD, RULES = D.rules || [];
  // 주문 버튼이 갈 수 있는 곳: 우예담이 운영하는 두 스마트스토어(‘우예담’ wooyedam, ‘우예담푸드’ wooyedamplus)만
  var STORE_RX = /^https:\/\/smartstore\.naver\.com\/(wooyedam|wooyedamplus)(\/products\/\d+)?\/?$/;
  // 중량별 값: 관리자가 넣은 판매가가 먼저, 없으면 원장 정상가(고객 수정본 2026-12-22)
  var allOpts = function () { var r = []; D.products.forEach(function (p) { p.options.forEach(function (o) { r.push(o); }); }); return r; };
  var effP = function (pr, o) { return pr[o.id] ? Number(pr[o.id]) : o.price; };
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
  document.getElementById('loginForm').addEventListener('submit', function (e) {
    e.preventDefault(); var f = e.target;
    if (f.id.value === 'wooyedam' && f.pw.value === 'demo1234') { sessionStorage.setItem('wyd.login', '1'); localStorage.setItem('wyd.login.until', String(Date.now() + 8 * 3600e3)); enter(); } else document.getElementById('loginErr').hidden = false;
  });
  document.getElementById('logout').onclick = function () { sessionStorage.removeItem('wyd.login'); localStorage.removeItem('wyd.login.until'); location.hash = ''; location.reload(); };
  window.addEventListener('hashchange', function () { if (!app.hidden) route(); });

  var V = document.getElementById('view');
  var VIEWS = { home: home, monitor: function () { window.WYD_MONITOR(V); }, products: products, notice: notice, edit: editMode, inbox: inbox, orders: orders, members: members, ready: ready, drafts: drafts, stats: stats, log: logView };
  function route() {
    var h = (location.hash || '#home').slice(1).split('/');
    document.querySelectorAll('#menu a').forEach(function (a) { a.classList.toggle('on', a.getAttribute('data-v') === h[0]); });
    (VIEWS[h[0]] || home)(h[1]); window.scrollTo(0, 0);
  }

  // ---- 지금 하실 일 ----
  function inquiries() {
    var s = load(); if (!s.inbox) { s.inbox = [
      { id: 1, at: '2026-12-14 10:12', topic: '기업·VIP 견적', budget: '20만 원 안팎', company: '예시 회사 A', who: '김○○', contact: '010-****-1234', email: '', count: '30', date: '2027-02-03', set: '프리미엄', pack: '고급 선물 포장', topper: '한 해 고마웠습니다', memo: '서울 20곳, 경기 10곳', status: '새 문의', note: '', example: true },
      { id: 2, at: '2026-12-12 16:40', topic: '기업·VIP 견적', company: '예시 회사 B', who: '이○○', contact: '010-****-5678', email: '', count: '20', date: '', set: '둘 다 보고 상의', pack: '', topper: '', memo: '예산 안에서 추천 부탁', status: '연락함', note: '톡톡으로 중량 안내함', example: true }]; save(s); }
    return load().inbox;
  }
  function home() {
    var s = load(); var so = s.soldout || {}; var soN = Object.keys(so).filter(function (k) { return so[k]; }).length;
    var inq = inquiries().filter(function (q) { return q.status === '새 문의'; }).length;
    var n = s.notice; var noticeOn = n && n.text && (!n.to || today() <= n.to);
    var opts = allOpts(); var priced = opts.filter(function (o) { return effP(s.prices || {}, o) != null; }).length;
    var todo = inq ? '새 문의 ' + inq + '건에 연락해 주세요.' : !noticeOn ? '설 연휴 앞 마지막 발송일이 정해지면 명절 배송 공지를 넣어 주세요.' : priced < opts.length ? '가격이 없는 중량이 있습니다. 상품·가격·품절에서 스마트스토어 판매가를 넣어 주세요.' : '할 일 없음';
    V.innerHTML = '<h2>지금 하실 일</h2><p class="todo">' + esc(todo) + '</p>' +
      '<div class="nums"><div><b>' + inq + '</b>새 문의</div><div><b>' + priced + '/' + opts.length + '</b>가격 있는 중량</div><div><b>' + soN + '</b>품절 중량</div><div><b>' + (noticeOn ? '켜짐' : '없음') + '</b>명절 배송 공지</div></div>' +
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
          p.options.map(function (o) { return '<tr><td>' + esc(o.pack_only ? o.label : o.weight) + '</td><td>' + esc(o.pack) + '</td><td class="num">' + (effP(pr, o) != null ? won(effP(pr, o)) + (pr[o.id] && Number(pr[o.id]) !== o.price ? ' <span class="chip">바꾼 값</span>' : '') : '<span class="chip">확인 필요</span>') + '</td><td><label style="font-weight:400;display:inline-flex;gap:6px;align-items:center"><input type="checkbox" data-so="' + o.id + '" data-p="' + p.id + '"' + (so[o.id] ? ' checked' : '') + '>품절</label></td></tr>'; }).join('') +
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
      '<label>스마트스토어 상품 주소<input name="url" type="url" value="' + esc(links[p.id] || p.store_url) + '" placeholder="https://smartstore.naver.com/wooyedam/products/..."></label>' +
      '<p class="small full">구매 버튼이 이 주소로 갑니다(이코노미 라인은 200g 팩 버튼만 — 세트 버튼은 카카오 톡스토어 상품으로 고정). 스마트스토어 ‘우예담’(wooyedam)과 ‘우예담푸드’(wooyedamplus) 주소만 받습니다. ' + ((p.np || []).length ? '아래 네 중량은 중량별 주소로 가고, 나머지 중량은 이 주소로 갑니다.' : '상품별 주소를 받기 전에는 스토어 첫 화면으로 둡니다.') + '</p>' +
      (p.np || []).map(function (n) { return '<label>' + esc(n.label) + ' 상품 주소<input name="np:' + n.k + '" type="url" value="' + esc(links['np:' + n.k] || n.url) + '"></label>'; }).join('') +
      ((p.np || []).length ? '<p class="small full">중량별 주소는 홈의 ‘구매하기’와 선물세트 중량표의 ‘주문’에 쓰입니다.</p>' : '') +
      '</div></fieldset>' +
      '<fieldset><legend>중량별 구성·가격·품절</legend><p class="small">칸에는 지금 홈페이지에 나가는 값(고객 수정본 2026-12-22 정상가)이 들어 있습니다. 스마트스토어 값이 바뀌면 고치고 확인한 날을 적습니다. 다른 판매처에서 본 값은 지금 값과 같을 때만 아래 ‘참고 값’에 보이고, 홈페이지에는 나가지 않습니다.</p>' +
      '<table class="opts"><thead><tr><th>중량</th><th>구성</th><th class="num">판매가(원)</th><th>품절</th></tr></thead><tbody>' +
      p.options.map(function (o) { return '<tr><td>' + esc(o.weight) + '<br><span class="small">' + esc(o.pack) + '</span></td><td><input name="parts:' + o.id + '" value="' + esc(eff(p.id + '.opt.' + o.id + '.parts', o.parts)) + '" aria-label="' + esc(o.weight) + ' 구성"></td><td class="num"><input name="price:' + o.id + '" type="number" min="0" step="100" value="' + esc(effP(pr, o) != null ? effP(pr, o) : '') + '" aria-label="' + esc(o.weight) + ' 판매가"></td><td><input type="checkbox" name="so:' + o.id + '"' + (so[o.id] ? ' checked' : '') + ' aria-label="' + esc(o.weight) + ' 품절"></td></tr>'; }).join('') +
      '</tbody></table><div class="form"><label>가격 확인한 날<input name="checked" type="date" value="' + esc(chk[p.id] || '') + '"></label></div>' +
      (p.ref_prices && p.ref_prices.length ? '<details><summary>참고 값 — 다른 판매처 화면 값</summary><table><thead><tr><th>중량</th><th class="num">값</th><th>어디</th><th>확인일</th></tr></thead><tbody>' +
      p.ref_prices.map(function (r) { return '<tr><td>' + esc(r.label) + '</td><td class="num">' + won(r.price) + '</td><td class="small">' + esc(r.where) + '</td><td>' + esc(r.checked) + '</td></tr>'; }).join('') + '</tbody></table></details>' : '') + '</fieldset>' +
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
      e.preventDefault(); var f = e.target; var msg = document.getElementById('msg'); var s0 = load();
      var texts = [f.line.value].concat(p.spec.map(function (x) { return f['spec:' + x.k].value; })).concat(p.options.map(function (o) { return f['parts:' + o.id].value; }));
      var hits = []; texts.forEach(function (t) { hits = hits.concat(lint(t)); });
      var extra = [];
      var url = f.url.value.trim(); if (!STORE_RX.test(url)) extra.push('스마트스토어 주소가 아닙니다. https://smartstore.naver.com/wooyedam 또는 /wooyedamplus 로 시작하는 주소만 받습니다.');
      (p.np || []).forEach(function (n) { if (!STORE_RX.test(f['np:' + n.k].value.trim())) extra.push(n.label + ' 상품 주소가 스마트스토어 주소가 아닙니다.'); });
      p.options.forEach(function (o) { var v = f['price:' + o.id].value; if (v && (!/^\d+$/.test(v) || Number(v) < 1000)) extra.push(o.weight + ' 판매가는 원 단위 숫자로 넣어 주세요.'); });
      var anyPrice = p.options.some(function (o) { var v = f['price:' + o.id].value; return String(v) !== String(effP(s0.prices || {}, o) == null ? '' : effP(s0.prices || {}, o)); });
      if (anyPrice && !f.checked.value) extra.push('가격을 바꿨으면 스마트스토어에서 확인한 날도 적어 주세요.');
      if (hits.length || extra.length) { msg.innerHTML = warnHtml(hits, extra); window.scrollTo(0, 0); return; }
      var s = load(); s.edits = s.edits || {}; s.prices = s.prices || {}; s.soldout = s.soldout || {}; s.links = s.links || {}; s.order = s.order || {}; s.priceChecked = s.priceChecked || {};
      var changed = [];
      var setE = function (key, dflt, v, label) { var b = eff(key, dflt); if (String(b) !== String(v)) { s.edits[key] = v; changed.push([label, b, v]); } };
      setE(p.id + '.line', p.line, f.line.value.trim(), '한 줄 소개');
      p.spec.forEach(function (x) { setE(p.id + '.spec.' + x.k, x.v, f['spec:' + x.k].value.trim() || '확인 필요', '한눈에 표 · ' + x.k); });
      p.options.forEach(function (o) {
        setE(p.id + '.opt.' + o.id + '.parts', o.parts, f['parts:' + o.id].value.trim(), o.weight + ' 구성');
        var v = f['price:' + o.id].value; var b = effP(s.prices, o);
        if (String(b == null ? '' : b) !== String(v)) { if (v && Number(v) !== o.price) s.prices[o.id] = Number(v); else delete s.prices[o.id]; changed.push([(o.label || o.weight + ' ' + o.pack) + ' 판매가', b != null ? won(b) : '확인 필요', v ? won(v) : '확인 필요']); }
        var sv = f['so:' + o.id].checked; if (!!s.soldout[o.id] !== sv) { if (sv) s.soldout[o.id] = true; else delete s.soldout[o.id]; changed.push([o.weight + ' ' + o.pack + ' 품절', sv ? '판매 중' : '품절', sv ? '품절' : '판매 중']); }
      });
      if ((s.links[p.id] || p.store_url) !== url) { changed.push(['스마트스토어 주소', s.links[p.id] || p.store_url, url]); s.links[p.id] = url; }
      (p.np || []).forEach(function (n) { var k = 'np:' + n.k, b = s.links[k] || n.url, v = f[k].value.trim(); if (b !== v) { changed.push([n.label + ' 상품 주소', b, v]); s.links[k] = v; } });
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

  // ---- 주문(2단계 미리보기) — 홈페이지 shop/ 주문서·네이버페이 버튼으로 만든 주문이 같은 저장소로 들어온다 ----
  var OST = ['결제 완료', '발주 확인', '발송', '배송 완료'];
  function orderList() {
    var s = load(); if (s.orderSeed !== 3) { s.orderSeed = 3; s.orders = (s.orders || []).filter(function (o) { return !o.example; }); s.orders = (s.orders || []).concat([
      { no: 'WYD20270203-001', at: '2027-02-03 09:12', channel: 'card', member: null, buyer: { name: '박○○', phone: '010-****-2201', email: '' }, ships: [{ name: '박○○ 어머님', phone: '010-****-7710', zip: '*****', addr: '대전 ○○구', addr2: '', date: '2027-02-05', memo: '', card: '어머님 설 잘 보내세요', topper: '', items: [{ opt: 'p1600', pack: 'bojagi_big', qty: 1, name: '프리미엄 라인 1,600g 소분·모듬', price: 459000 }], courier: '', invoice: '' }, { name: '박○○ 장인어른', phone: '010-****-3302', zip: '*****', addr: '경기 ○○시', addr2: '', date: '2027-02-05', memo: '', card: '', topper: '', items: [{ opt: 'p1600', pack: 'bojagi_big', qty: 1, name: '프리미엄 라인 1,600g 소분·모듬', price: 459000 }], courier: '', invoice: '' }], items: [{ opt: 'p1600', pack: 'bojagi_big', qty: 2, name: '프리미엄 라인 1,600g 소분·모듬', price: 459000 }], amount: 918000, packOpen: false, status: '결제 완료', hist: [{ t: '2027-02-03 09:12', what: '카드 결제 완료' }], example: true },
      { no: 'WYD20270202-004', at: '2027-02-02 21:40', channel: 'naverpay', member: null, buyer: { name: '최○○(네이버페이)', phone: '', email: '' }, ships: [{ name: '최○○', phone: '010-****-9014', zip: '*****', addr: '서울 ○○구', addr2: '', date: '2027-02-04', memo: '', card: '', topper: '', items: [{ opt: 'p1600', pack: 'bojagi_big', qty: 1, name: '프리미엄 라인 1,600g 소분·모듬', price: 459000 }], courier: '', invoice: '' }], items: [{ opt: 'p1600', pack: 'bojagi_big', qty: 1, name: '프리미엄 라인 1,600g 소분·모듬', price: 459000 }], amount: 459000, packOpen: false, status: '발주 확인', hist: [{ t: '2027-02-02 21:40', what: '네이버페이 결제 완료' }, { t: '2027-02-03 08:30', what: '발주 확인' }], example: true }]); save(s); }
    return load().orders;
  }
  var PACKN = { basic: (D.packs || {}).basic || '기본 포장', premium: (D.packs || {}).jiham || '고급지함 포장', bojagi: (D.packs || {}).bojagi || '보자기 포장(지함·노리개 포함)', bojagi_big: ((D.packs || {}).bojagi_big || '지함·노리개·보자기 포장') + '(기본 포함)' };
  function orders(no) {
    var list = orderList();
    if (no) return orderOne(no);
    var c = function (st) { return list.filter(function (o) { return o.status === st; }).length; };
    V.innerHTML = '<h2>주문 <span class="small">2단계 미리보기</span></h2><p class="small">홈페이지 주문서(카드·간편결제)와 네이버페이 버튼으로 들어온 주문입니다. 운영판에서는 토스페이먼츠 결제 승인과 네이버페이 주문 관리 API 로 들어오고, 발주 확인·발송 처리를 네이버페이에도 함께 보냅니다. <span class="chip">예시</span> 표시는 보여 드리려고 넣은 주문입니다.</p>' +
      '<div class="kpis"><div><b>' + c('결제 완료') + '</b>새 주문(발주 확인 전)</div><div><b>' + c('발주 확인') + '</b>송장 넣을 주문</div><div><b>' + c('발송') + '</b>배송 중</div></div>' +
      '<p class="row-act"><a href="#orders/print">발주 확인한 주문 출고 목록(인쇄)</a><button type="button" class="ghost" id="ocsv">표 파일(CSV)로 받기</button></p>' +
      '<table><thead><tr><th>주문번호</th><th>언제</th><th>결제</th><th>주문하는 분</th><th>받는 곳</th><th class="num">금액</th><th>상태</th></tr></thead><tbody>' +
      list.map(function (o) { return '<tr><td><a href="#orders/' + esc(o.no) + '">' + esc(o.no) + '</a>' + (o.example ? ' <span class="chip">예시</span>' : '') + '</td><td class="small">' + esc(o.at) + '</td><td>' + (o.channel === 'naverpay' ? '네이버페이' : '카드·간편결제') + '</td><td>' + esc(o.buyer.name) + (o.member ? ' <span class="small">회원</span>' : o.channel === 'card' ? ' <span class="small">비회원</span>' : '') + '</td><td class="num">' + o.ships.length + '곳</td><td class="num">' + won(o.amount) + (o.packOpen ? '<br><span class="small">+ 포장 추가</span>' : '') + '</td><td><b>' + esc(o.status) + '</b></td></tr>'; }).join('') + '</tbody></table>';
    document.getElementById('ocsv').onclick = function () {
      var rows = [['주문번호', '주문 시각', '결제', '주문하는 분', '주문하는 분 휴대폰', '받는 분', '받는 분 휴대폰', '우편번호', '주소', '상세 주소', '도착 희망일', '세트', '메시지카드', '메시지토퍼', '배송 메모', '택배사', '송장', '상태']];
      orderList().forEach(function (o) { o.ships.forEach(function (sh) { rows.push([o.no + (o.example ? ' (예시)' : ''), o.at, o.channel === 'naverpay' ? '네이버페이' : '카드·간편결제', o.buyer.name, o.buyer.phone, sh.name, sh.phone, sh.zip, sh.addr, sh.addr2, sh.date, sh.items.map(function (i) { return i.name + ' ' + (PACKN[i.pack] || '') + ' x' + i.qty; }).join(' / '), sh.card, sh.topper, sh.memo, sh.courier, sh.invoice, o.status]); }); });
      var csv = '\ufeff' + rows.map(function (r) { return r.map(function (x) { return '"' + String(x == null ? '' : x).replace(/"/g, '""') + '"'; }).join(','); }).join('\r\n');
      var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = '우예담_주문_' + today() + '.csv'; a.click();
    };
  }
  function orderOne(no) {
    if (no === 'print') return printList();
    var s = load(); var o = (s.orders || []).filter(function (x) { return x.no === no; })[0];
    if (!o) { V.innerHTML = '<p>주문을 찾지 못했습니다. <a href="#orders">주문 목록</a></p>'; return; }
    var at = OST.indexOf(o.status);
    var act = o.status === '결제 완료' ? '<button type="button" id="oConfirm">발주 확인</button> <button type="button" class="ghost" id="oCancel">주문 취소(결제 취소)</button>' :
      o.status === '발주 확인' ? '<button type="button" id="oShip">송장 넣고 발송 처리</button> <button type="button" class="ghost" id="oCancel">주문 취소(결제 취소)</button>' :
      o.status === '발송' ? '<button type="button" id="oDone">배송 완료로</button>' : '';
    V.innerHTML = '<p class="small"><a href="#orders">주문 목록</a></p><h2>주문 ' + esc(o.no) + (o.example ? ' <span class="chip">예시</span>' : '') + '</h2>' +
      '<p>' + esc(o.at) + ' · ' + (o.channel === 'naverpay' ? '네이버페이' : '카드·간편결제') + ' · 결제 금액 <b>' + won(o.amount) + '</b>' + (o.packOpen ? ' + 포장 추가 금액(확인 필요)' : '') + ' · 지금 <b>' + esc(o.status) + '</b></p>' +
      '<p>주문하는 분: ' + esc(o.buyer.name) + ' ' + esc(o.buyer.phone) + (o.buyer.email ? ' · ' + esc(o.buyer.email) : '') + (o.member ? ' <span class="chip">회원</span>' : '') + '</p>' +
      o.ships.map(function (sh, i) { return '<div class="card"><p class="q">받는 곳 ' + (i + 1) + ' — ' + esc(sh.name) + ' ' + esc(sh.phone) + '</p><p>(' + esc(sh.zip) + ') ' + esc(sh.addr) + ' ' + esc(sh.addr2) + (sh.date ? ' · 도착 희망 <b>' + esc(sh.date) + '</b>' : '') + '</p><p>' + sh.items.map(function (it) { return esc(it.name) + ' · ' + esc(PACKN[it.pack] || '') + ' ×' + it.qty; }).join('<br>') + '</p>' + (sh.card ? '<p class="small">메시지카드: ' + esc(sh.card) + '</p>' : '') + (sh.topper ? '<p class="small">메시지토퍼: ' + esc(sh.topper) + '</p>' : '') + (sh.memo ? '<p class="small">배송 메모: ' + esc(sh.memo) + '</p>' : '') +
        (o.status === '발주 확인' ? '<div class="form" style="grid-template-columns:1fr 1fr;max-width:520px"><label>택배사<input data-cour="' + i + '" value="' + esc(sh.courier) + '" placeholder="계약한 택배사(확인 필요)"></label><label>송장 번호<input data-inv="' + i + '" value="' + esc(sh.invoice) + '" inputmode="numeric"></label></div>' : sh.invoice ? '<p>송장: ' + esc(sh.courier) + ' ' + esc(sh.invoice) + '</p>' : '') + '</div>'; }).join('') +
      '<p class="row-act" style="margin-top:14px">' + act + '</p><p class="small" id="oMsg"></p>' +
      '<h3>지난 일</h3><table><tbody>' + o.hist.map(function (h) { return '<tr><td class="small nowrap">' + esc(h.t) + '</td><td>' + esc(h.what) + '</td></tr>'; }).join('') + '</tbody></table>';
    var step = function (to, what) { var s = load(); var x = s.orders.filter(function (y) { return y.no === no; })[0]; var b = x.status; x.status = to; x.hist.push({ t: now(), what: what }); save(s); log('주문 ' + no, b, to); orderOne(no); };
    var b1 = document.getElementById('oConfirm'); if (b1) b1.onclick = function () { step('발주 확인', '발주 확인' + (o.channel === 'naverpay' ? '(네이버페이에도 발주 확인 보냄)' : '')); };
    var b2 = document.getElementById('oShip'); if (b2) b2.onclick = function () {
      var s = load(); var x = s.orders.filter(function (y) { return y.no === no; })[0]; var miss = false;
      x.ships.forEach(function (sh, i) { sh.courier = V.querySelector('[data-cour="' + i + '"]').value.trim(); sh.invoice = V.querySelector('[data-inv="' + i + '"]').value.trim(); if (!sh.courier || !/^\d{9,14}$/.test(sh.invoice)) miss = true; });
      if (miss) { document.getElementById('oMsg').textContent = '받는 곳마다 택배사와 송장 번호(숫자 9~14자리)를 넣어 주세요.'; return; }
      save(s); step('발송', '송장 넣고 발송 처리 — 손님에게 발송 알림톡' + (o.channel === 'naverpay' ? ', 네이버페이에 발송 처리' : ''));
    };
    var b3 = document.getElementById('oDone'); if (b3) b3.onclick = function () { step('배송 완료', '배송 완료'); };
    var b4 = document.getElementById('oCancel'); if (b4) b4.onclick = function () { ask('이 주문을 취소하고 결제를 취소할까요?').then(function (y) { if (y) step('취소', '관리자가 주문 취소(결제 취소)'); }); };
  }
  function printList() {
    var list = orderList().filter(function (o) { return o.status === '발주 확인'; });
    V.innerHTML = '<p class="small noprint"><a href="#orders">주문 목록</a> · <button type="button" id="pr">인쇄</button></p><h2>출고 목록 ' + today() + '</h2><p class="small">발주 확인한 주문의 받는 곳마다 한 줄입니다.</p>' +
      '<table class="print-tbl"><thead><tr><th>주문번호</th><th>받는 분</th><th>주소</th><th>도착 희망</th><th>세트·포장</th><th>메시지카드·토퍼</th></tr></thead><tbody>' +
      (list.length ? list.map(function (o) { return o.ships.map(function (sh) { return '<tr><td>' + esc(o.no) + (o.example ? '<br>(예시)' : '') + '</td><td>' + esc(sh.name) + '<br>' + esc(sh.phone) + '</td><td>(' + esc(sh.zip) + ') ' + esc(sh.addr) + ' ' + esc(sh.addr2) + '</td><td>' + esc(sh.date || '—') + '</td><td>' + sh.items.map(function (i) { return esc(i.name) + ' · ' + esc(PACKN[i.pack] || '') + ' ×' + i.qty; }).join('<br>') + '</td><td>' + esc([sh.card, sh.topper].filter(Boolean).join(' / ') || '—') + '</td></tr>'; }).join(''); }).join('') : '<tr><td colspan="6">발주 확인한 주문이 없습니다.</td></tr>') + '</tbody></table>';
    document.getElementById('pr').onclick = function () { window.print(); };
  }

  // ---- 회원(3단계 미리보기) ----
  function members() {
    var s = load(), ms = s.members || [], os = s.orders || [];
    V.innerHTML = '<h2>회원 <span class="small">3단계 미리보기</span></h2><p class="small">네이버·카카오 로그인으로 들어온 손님입니다. 탈퇴하면 이 목록에서 빠집니다. 회원가입 쪽은 따로 없고, 처음 로그인할 때 우예담 이용약관·개인정보 수집·만 14세 이상 동의를 받고 가입이 됩니다. 받은 정보는 주문·배송·주문 조회에만 쓰고, 탈퇴하면 회원 정보를 지웁니다(주문 기록 보관 기간은 확인 필요).</p>' +
      (ms.length ? '<div style="overflow-x:auto"><table style="min-width:680px"><thead><tr><th>로그인</th><th>이름</th><th>휴대폰</th><th>가입·약관 동의</th><th class="num">주문</th><th class="num">배송지</th><th>받은 정보</th></tr></thead><tbody>' + ms.map(function (m) { return '<tr><td>' + esc(m.providerName) + '</td><td>' + esc(m.name) + '</td><td>' + esc(String(m.phone).replace(/(\d{3})-?(\d{3,4})-?(\d{4})/, '$1-****-$3')) + '</td><td class="small">' + esc(m.termsAt || m.joined) + '</td><td class="num">' + os.filter(function (o) { return o.member === m.id; }).length + '</td><td class="num">' + (m.addrs || []).length + '</td><td class="small">' + esc((m.agreed || []).join(', ')) + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<p>아직 회원이 없습니다. 홈페이지 <a href="../shop/login/" target="_blank" rel="noopener">로그인 미리보기</a>에서 네이버·카카오 버튼을 눌러 시험해 보세요.</p>');
  }

  // ---- 결제·로그인 준비(사장님 명의로 할 일) ----
  var READY = [
    ['판매 명의 하나 정하기', '사장님', '—', '아래 신청이 모두 이 명의로 갑니다(스마트스토어 판매자 정보·라벨·등급판정서 이름이 서로 다름)'],
    ['통신판매업 신고번호·사업자 정보 7칸', '사장님', '구청·홈택스', '바닥글과 주문서 고지에 들어갑니다'],
    ['네이버페이 주문형 가맹 신청(독립몰)', '사장님 신청 · 우리 연동', '네이버페이 센터', '가맹 승인 → 샌드박스 개발 → 네이버 검수 → 운영 키'],
    ['토스페이먼츠 상점 계약', '사장님', '토스페이먼츠', '카드·간편결제. 제작사 상점은 쓸 수 없고 우예담 이름으로 계약합니다'],
    ['네이버 로그인(먼저): 앱 등록 → 사업자 확인 → 검수 요청', '사장님 아이디 · 우리는 멤버로 설정', '네이버 개발자센터', '휴대폰 번호를 받으려면 사업자 확인. 검수 2~3영업일. 네이버페이 배송지 API 권한도 함께 체크'],
    ['카카오 로그인: 앱 만들기 → 비즈 앱 전환 → 본인인증·추가 기능 신청 자격 확인 → 비즈니스 정보 심사 → 동의항목 심사', '사장님 카카오계정(앱 주인) · 우리는 에디터', '카카오 디벨로퍼스', '이름·휴대폰 번호·배송지를 받으려면 심사 통과가 필요. 동의항목 심사 3~5영업일. 사업자등록증 사본은 주민번호·개인 주소를 가려서 냄'],
    ['택배 계약 정보(택배사·계약 코드)', '사장님', '—', '송장 입력·배송 조회'],
    ['카카오톡 채널 + 알림톡 템플릿 검수', '사장님 채널 · 템플릿은 우리', '카카오 비즈니스', '주문 접수·발송 알림'],
    ['도메인', '사장님 명의', '—', '결제·로그인 연동 주소'],
    ['커머스API 내스토어 애플리케이션', '사장님', '네이버 커머스API센터', '스마트스토어와 재고·품절 맞추기'],
  ];
  function ready() {
    var s = load(), st = s.ready || {}, SS = ['안 함', '신청함', '끝'];
    V.innerHTML = '<h2>결제·로그인 준비</h2><p class="small">2·3단계(주문·결제·로그인)를 열기 전에 우예담 명의로 해야 하는 일입니다. 키 발급·개발자 계정·사업자 심사 신청은 사장님 명의로 하고, 받은 키는 우리 서버의 비밀값으로만 둡니다(이 화면에 적지 않음).</p>' +
      '<table><thead><tr><th>할 일</th><th>누가</th><th>어디서</th><th>왜·막히면</th><th>상태</th></tr></thead><tbody>' +
      READY.map(function (r, i) { return '<tr><td><b>' + esc(r[0]) + '</b></td><td class="small">' + esc(r[1]) + '</td><td class="small">' + esc(r[2]) + '</td><td class="small">' + esc(r[3]) + '</td><td class="nowrap"><select data-r="' + i + '" style="min-width:6.5em;width:auto">' + SS.map(function (x) { return '<option' + ((st[i] || '안 함') === x ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></td></tr>'; }).join('') + '</tbody></table>' +
      '<p class="small" style="margin-top:14px">자세한 근거: 결제·배송 몰 팀 논의 문서, 간편 로그인 공식 확인 문서(우예담 자사몰_기획 폴더).</p>';
    V.querySelectorAll('select[data-r]').forEach(function (sel) { sel.onchange = function () { var s = load(); s.ready = s.ready || {}; var i = sel.getAttribute('data-r'); var b = s.ready[i] || '안 함'; s.ready[i] = sel.value; save(s); log('준비 · ' + READY[i][0], b, sel.value); }; });
  }

  // ---- 손님 질문 초안(AI 초안 → 사람 승인) ----
  function drafts() {
    var s = load(); var done = s.draftDone || {};
    V.innerHTML = '<h2>손님 질문 초안</h2><p class="small">손님이 실제로 묻는 질문에 AI 가 우예담 자료 안에서만 답 초안을 만들고, 사장님이 승인하면 ‘자주 묻는 질문’ 쪽과 검색엔진이 읽는 문답(FAQ)에 함께 올라갑니다. 효능·최저가처럼 쓰면 안 되는 말이 있으면 게시 버튼이 잠깁니다. 가격·할인은 AI 가 초안을 만들지 않습니다.</p>' +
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
      ask('‘' + d.q + '’ 문답을 자주 묻는 질문 쪽에 올릴까요?').then(function (y) { if (!y) return; var s = load(); s.faqAdded = s.faqAdded || []; s.faqAdded.push({ q: d.q, a: a }); s.draftDone = s.draftDone || {}; s.draftDone[id] = '게시함'; save(s); log('손님 질문 게시', '초안', d.q); drafts(); });
    }; });
    V.querySelectorAll('[data-hold]').forEach(function (b) { b.onclick = function () { var id = b.getAttribute('data-hold'); var s = load(); s.draftDone = s.draftDone || {}; s.draftDone[id] = '보류'; save(s); log('손님 질문 보류', '초안', D.drafts.filter(function (x) { return x.id === id; })[0].q); drafts(); }; });
  }

  // ---- 방문·주문 버튼 ----
  function stats() {
    var s = load(); var v = s.views || {}, c = s.clicks || {};
    var vmax = Math.max.apply(null, [1].concat(Object.keys(v).map(function (k) { return v[k]; })));
    var LAB = { 'premium': '프리미엄 라인', 'finder-p800': '선물 찾기 프리미엄 800g', 'finder-p1000': '선물 찾기 프리미엄 1,000g', 'finder-p1200': '선물 찾기 프리미엄 1,200g', 'finder-p1600': '선물 찾기 프리미엄 1,600g', 'premium-p800': '중량표 프리미엄 800g ‘주문’', 'premium-p1000': '중량표 프리미엄 1,000g ‘주문’', 'premium-p1200': '중량표 프리미엄 1,200g ‘주문’', 'premium-p1600': '중량표 프리미엄 1,600g ‘주문’', 'aged-21-set': '이코노미 라인 세트(카카오 톡스토어)', 'aged-21': '이코노미 라인 200g 팩(우예담푸드)', header: '맨 위 ‘스마트스토어’', 'home-hero': '첫 화면 주문 문장', 'home-holiday': '홈 명절 선물 ‘구매하기’', 'home-tray': '홈 상견례·이바지 ‘구매하기’', 'home-mom': '홈 부모님 생신 ‘구매하기’', 'home-thanks': '홈 감사 인사 ‘구매하기’', 'home-basket': '홈 기업·VIP ‘구매하기’', mbar: '휴대폰 아래 ‘구매하기’', footer: '바닥글', faq: '자주 묻는 질문 쪽', wtb: '공식 판매처 쪽' };
    V.innerHTML = '<h2>방문·주문 버튼</h2><p class="small">이 브라우저에서 센 횟수입니다(데모). 운영판은 방문 기록 서버가 세고, 스마트스토어 쪽 통계에서는 링크에 붙인 표시(utm_source=wooyedam-site)로 이 홈페이지에서 넘어간 주문을 따로 볼 수 있습니다.</p>' +
      '<h3>구매 단추(스마트스토어·톡스토어) 누른 횟수</h3><table><thead><tr><th>어디서</th><th class="num">누름</th></tr></thead><tbody>' + Object.keys(LAB).map(function (k) { return '<tr><td>' + LAB[k] + '</td><td class="num">' + (c[k] || 0) + '</td></tr>'; }).join('') + '</tbody></table>' +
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

  // 이미 로그인한 채 새로 열었을 때: 메뉴 목록(VIEWS)이 다 만들어진 뒤에 들어간다
  if (sessionStorage.getItem('wyd.login') === '1' || Number(localStorage.getItem('wyd.login.until') || 0) > Date.now()) enter();
})();
