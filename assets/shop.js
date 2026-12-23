// 우예담 2단계 주문 화면 미리보기 — 장바구니·주문서·로그인(네이버·카카오 미리보기)·주문 조회·내 정보.
// 값은 이 브라우저 localStorage('wyd.admin.v1')의 cart·orders·members·me 에 남고, 관리자 데모 '주문'·'회원'이 같은 값을 읽는다.
// 운영판: 결제는 토스페이먼츠 결제위젯 → 서버에서 금액 대조 뒤 승인, 네이버페이는 주문형 버튼 → 주문 관리 API, 로그인은 OAuth(서버에서 토큰 교환).
// 원칙(검수 5차 H4): 손님 문장과 미리보기 설명을 섞지 않는다. 미리보기 설명은 .demo-note 상자에만.
(function () {
  var KEY = 'wyd.admin.v1', D = window.WYD_SHOP;
  var root = document.getElementById('shop');
  var load = function () { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } };
  var save = function (s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} };
  var esc = function (s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
  var won = function (n) { return '<span class="nw">' + Number(n).toLocaleString('ko-KR') + '원</span>'; };
  var chip = '<span class="tbd">확인 필요</span>';
  var pad = function (n) { return (n < 10 ? '0' : '') + n; };
  var ymd = function (d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  var stamp = function () { var d = new Date(); return ymd(d) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); };
  var digits = function (s) { return String(s || '').replace(/\D/g, ''); };
  var okPhone = function (s) { return /^01[016789]\d{7,8}$/.test(digits(s)); };
  var fmtPhone = function (s) { var d = digits(s); return d.length === 11 ? d.slice(0, 3) + '-' + d.slice(3, 7) + '-' + d.slice(7) : d.length === 10 ? d.slice(0, 3) + '-' + d.slice(3, 6) + '-' + d.slice(6) : s; };
  var R = function (p) { return D.root + p; };
  var msg = function (el, cls, t) { if (!el) return; el.innerHTML = t ? '<div class="' + cls + '">' + t + '</div>' : ''; };
  var each = function (list, fn) { Array.prototype.forEach.call(list, fn); };

  function cartN() { return (load().cart || []).reduce(function (a, x) { return a + x.qty; }, 0); }
  function paintHead() {
    each(document.querySelectorAll('[data-cart-n]'), function (n) { n.textContent = cartN(); });
    var me = member(load());
    each(document.querySelectorAll('[data-me]'), function (a) { a.textContent = me ? me.name + '님' : '로그인'; a.href = R(me ? 'shop/my/' : 'shop/login/'); });
  }
  if (!D) return;
  paintHead();
  if (!root) return;

  function setOf(id) { return D.sets.filter(function (x) { return x.id === id; })[0]; }
  function optOf(oid) { var r = null; D.sets.forEach(function (s) { s.options.forEach(function (o) { if (o.id === oid) r = { set: s, opt: o }; }); }); return r; }
  function packOf(id) { return D.packs.filter(function (x) { return x.id === id; })[0]; }
  // 선물 포장 값(고객 수정본 R-WYD-C-002): 보자기 포장은 1,600g 이상 세트에 포함(0원), 그보다 작은 세트는 추가 금액. 관리자 포장 값이 먼저.
  function wtOf(oid) { var o = optOf(oid); return o ? Number(String(o.opt.weight).replace(/[^0-9]/g, '')) : 0; }
  function packExtra(id, oid) { var p = packOf(id); if (!p) return null; if (p.fixed) return 0; var v = (load().packPrices || {})[id]; return v != null && v !== '' ? Number(v) : p.extra; }
  // 그 중량에서 고를 수 있는 포장: 선물 포장 세트가 아니면 기본만. 1,600g 미만은 기본·고급지함·보자기(지함·노리개 포함), 1,600g 이상은 지함·노리개·보자기 포장(기본 포함)만
  function packsFor(oid) { if (D.selpack.indexOf(oid) < 0) return D.packs.filter(function (p) { return p.id === 'basic'; }); var w = wtOf(oid); return D.packs.filter(function (p) { return (!p.from || w >= p.from) && (!p.below || w < p.below); }); }
  function packOk(pid, oid) { return packsFor(oid).some(function (p) { return p.id === pid; }) && packExtra(pid, oid) != null; }
  function price(oid) { var p = (load().prices || {})[oid]; if (p) return Number(p); var o = optOf(oid); return o && o.opt.price ? o.opt.price : null; }
  function soldout(oid) { return !!(load().soldout || {})[oid]; }
  function canBuy(oid) { return !!price(oid) && !soldout(oid); }
  function lineName(x) { var o = optOf(x.opt); return o ? o.set.name + ' ' + (o.opt.label || o.opt.weight + ' ' + o.opt.pack) : x.opt; }
  function lineFull(x) { return lineName(x) + ' · ' + ((packOf(x.pack) || {}).name || ''); }
  function unit(x) { return price(x.opt) + (packExtra(x.pack, x.opt) || 0); }
  function member(s) { return s.me ? (s.members || []).filter(function (m) { return m.id === s.me; })[0] : null; }
  function sumHtml(lines) {
    var t = 0, packAdd = 0;
    lines.forEach(function (x) { t += price(x.opt) * x.qty; packAdd += (packExtra(x.pack, x.opt) || 0) * x.qty; });
    return '<table class="spec sum-tbl"><tbody>' +
      '<tr><th scope="row">세트 금액</th><td class="num">' + won(t) + '</td></tr>' +
      (packAdd ? '<tr><th scope="row">선물 포장 추가</th><td class="num">' + won(packAdd) + '</td></tr>' : '') +
      '<tr><th scope="row">배송비</th><td class="num">' + esc(D.fee) + ' <span class="small">(' + esc(D.remote) + ')</span></td></tr>' +
      '<tr class="sum-total"><th scope="row">결제 금액</th><td class="num"><b>' + won(t + packAdd) + '</b></td></tr>' +
      '</tbody></table>';
  }

  // ---- 네이버·카카오 로그인 미리보기(회사 동의 → 처음이면 우예담 약관 동의) ----
  function sso(onDone) {
    var sheet = document.getElementById('ssoSheet'); if (!sheet) return;
    var st1 = document.getElementById('ssoStep1'), st2 = document.getElementById('ssoStep2');
    var prov = null, opener = null, pending = null;
    var close = function () { sheet.hidden = true; if (opener) opener.focus(); };
    each(root.querySelectorAll('[data-sso]'), function (b) {
      b.onclick = function () {
        opener = b;
        prov = D.logins.filter(function (l) { return l.id === b.getAttribute('data-sso'); })[0];
        document.getElementById('ssoTitle').textContent = prov.name + ' 동의 화면 미리보기';
        document.getElementById('ssoLead').textContent = '운영 때는 ' + prov.name + prov.josa + ' 띄우는 동의 화면에서 손님이 아래 항목을 고릅니다. 미리보기라 이름과 휴대폰 번호를 직접 적습니다.';
        document.getElementById('ssoItems').innerHTML = prov.items.map(function (i) { return '<li>' + esc(i) + '</li>'; }).join('');
        msg(document.getElementById('ssoMsg')); msg(document.getElementById('joinMsg'));
        st1.hidden = false; st2.hidden = true; sheet.hidden = false;
        document.getElementById('ssoTitle').focus();
      };
    });
    document.getElementById('ssoNo').onclick = close;
    document.getElementById('joinNo').onclick = function () { pending = null; close(); };
    var finish = function (m) { var s = load(); var x = (s.members || []).filter(function (y) { return y.id === m.id; })[0]; x.last = stamp(); s.me = x.id; save(s); sheet.hidden = true; paintHead(); onDone(x); };
    document.getElementById('ssoOk').onclick = function () {
      var nmEl = document.getElementById('ssoName'), phEl = document.getElementById('ssoPhone');
      var nm = nmEl.value.trim(), ph = phEl.value.trim();
      nmEl.removeAttribute('aria-invalid'); phEl.removeAttribute('aria-invalid');
      if (!nm || !okPhone(ph)) {
        msg(document.getElementById('ssoMsg'), 'form-err', '이름과 휴대폰 번호(010으로 시작)를 적어 주세요.');
        var bad = !nm ? nmEl : phEl; bad.setAttribute('aria-invalid', 'true'); bad.focus(); return;
      }
      var s = load();
      var m = (s.members || []).filter(function (x) { return x.provider === prov.id && digits(x.phone) === digits(ph); })[0];
      if (m) { finish(m); return; }
      pending = { provider: prov.id, providerName: prov.name, name: nm, phone: fmtPhone(ph), agreed: prov.items.slice() };
      st1.hidden = true; st2.hidden = false; document.getElementById('joinTitle').focus();
    };
    document.getElementById('joinOk').onclick = function () {
      var miss = ['jg1', 'jg2', 'jg3'].filter(function (id) { return !document.getElementById(id).checked; });
      if (miss.length) { msg(document.getElementById('joinMsg'), 'form-err', '필수 세 가지에 모두 동의해 주세요.'); document.getElementById(miss[0]).focus(); return; }
      var s = load(); s.members = s.members || [];
      var m = { id: 'm' + Date.now(), provider: pending.provider, providerName: pending.providerName, name: pending.name, phone: pending.phone, joined: stamp(), termsAt: stamp(), agreed: pending.agreed, addrs: [], demo: true };
      s.members.unshift(m); save(s); pending = null; finish(m);
    };
  }

  var V = root.getAttribute('data-view');

  // ---- 장바구니 ----
  if (V === 'cart') {
    var aSet = document.getElementById('aSet'), aOpt = document.getElementById('aOpt'), aPack = document.getElementById('aPack');
    var firstSet = D.sets.filter(function (s) { return s.options.some(function (o) { return canBuy(o.id); }); })[0] || D.sets[0];
    aSet.innerHTML = D.sets.map(function (s) { return '<option value="' + s.id + '">' + esc(s.name) + '</option>'; }).join('');
    var want = new URLSearchParams(location.search).get('add'); aSet.value = want && setOf(want) ? want : firstSet.id;
    var fillOpt = function () {
      var s = setOf(aSet.value);
      aOpt.innerHTML = s.options.map(function (o) { var p = price(o.id), so = soldout(o.id); return '<option value="' + o.id + '"' + (!p || so ? ' disabled' : '') + '>' + esc(o.label || o.weight + ' · ' + o.pack) + ' — ' + (so ? '품절' : p ? Number(p).toLocaleString('ko-KR') + '원' : '가격 준비 중') + '</option>'; }).join('');
      var first = s.options.filter(function (o) { return canBuy(o.id); })[0]; if (first) aOpt.value = first.id;
      fillPack();
      var n = s.options.filter(function (o) { return price(o.id); }).length;
      document.getElementById('priceNote').innerHTML = n ? '가격은 ' + esc(D.priceDate) + ' 기준입니다.' : '이 세트는 판매가를 준비하고 있습니다 ' + chip + '.';
    };
    var fillPack = function () {
      var list = packsFor(aOpt.value);
      aPack.innerHTML = list.map(function (p) { var ex = packExtra(p.id, aOpt.value); return '<option value="' + p.id + '"' + (ex == null ? ' disabled' : '') + '>' + esc(p.name) + (p.fixed ? '' : ex === 0 ? (p.id === 'basic' ? ' (추가 금액 없음)' : ' (값에 포함)') : ex == null ? ' (추가 금액 준비 중)' : ' (+' + ex.toLocaleString('ko-KR') + '원)') + '</option>'; }).join('');
      aPack.value = list[0].id;
    };
    aSet.onchange = fillOpt; aOpt.onchange = fillPack; fillOpt();
    document.getElementById('addForm').addEventListener('submit', function (e) {
      e.preventDefault(); var box = document.getElementById('addMsg');
      var q = Math.max(1, Math.min(99, parseInt(document.getElementById('aQty').value, 10) || 1));
      if (!aOpt.value || !canBuy(aOpt.value)) { msg(box, 'form-err', '담을 수 있는 중량을 골라 주세요.'); aOpt.focus(); return; }
      if (!packOk(aPack.value, aOpt.value)) { msg(box, 'form-err', '고를 수 있는 선물 포장을 골라 주세요.'); aPack.focus(); return; }
      var s = load(); s.cart = s.cart || [];
      var same = s.cart.filter(function (x) { return x.opt === aOpt.value && x.pack === aPack.value; })[0];
      if (same) same.qty = Math.min(99, same.qty + q); else s.cart.push({ id: 'c' + Date.now(), opt: aOpt.value, pack: aPack.value, qty: q });
      save(s); msg(box, 'form-msg', '장바구니에 담았습니다.'); paintCart(); paintHead();
    });
    var paintCart = function (focusSel) {
      var s = load(), c = s.cart || [], box = document.getElementById('cartBox');
      if (!c.length) { box.innerHTML = '<p>아직 담은 세트가 없습니다.</p>'; return; }
      box.innerHTML = '<ul class="cart-list">' +
        c.map(function (x) { var p = unit(x), nm = esc(lineFull(x)); return '<li><p class="cl-name"><b>' + esc(lineName(x)) + '</b><span>' + esc((packOf(x.pack) || {}).name || '') + '</span></p><div class="cl-row"><span class="qty"><button type="button" data-q="-1" data-id="' + x.id + '" aria-label="' + nm + ' 수량 줄이기">−</button><b>' + x.qty + '</b><button type="button" data-q="1" data-id="' + x.id + '" aria-label="' + nm + ' 수량 늘리기">+</button></span><span class="cl-amt">' + (p ? won(p * x.qty) : chip) + '</span><button type="button" class="link-btn" data-del="' + x.id + '" aria-label="' + nm + ' 장바구니에서 빼기">빼기</button></div></li>'; }).join('') +
        '</ul>' + sumHtml(c) +
        '<div class="btns"><a class="btn" href="' + R('shop/checkout/') + '">주문서 쓰기</a><button type="button" class="npay-slot" id="npay">네이버페이로 구매</button></div>' +
        '<p class="small">네이버페이로 구매하시면 네이버페이 주문서에서 네이버 아이디로 결제합니다. 주문은 네이버페이 주문 내역에서도 보실 수 있습니다.</p>';
      each(box.querySelectorAll('[data-q]'), function (b) { b.onclick = function () { var s = load(); var x = s.cart.filter(function (y) { return y.id === b.getAttribute('data-id'); })[0]; x.qty = Math.max(1, Math.min(99, x.qty + Number(b.getAttribute('data-q')))); save(s); paintCart('[data-q="' + b.getAttribute('data-q') + '"][data-id="' + x.id + '"]'); paintHead(); }; });
      each(box.querySelectorAll('[data-del]'), function (b) { b.onclick = function () { var s = load(); s.cart = s.cart.filter(function (y) { return y.id !== b.getAttribute('data-del'); }); save(s); paintCart(); paintHead(); var h = document.getElementById('cartH'); if (h) h.focus(); }; });
      if (focusSel) { var f = box.querySelector(focusSel); if (f) f.focus(); }
      document.getElementById('npay').onclick = function () {
        if (!confirm('미리보기라 네이버페이 주문서로 넘어가지 않습니다.\n네이버페이로 결제를 마친 것으로 치고 주문을 만들까요?')) return;
        var s = load(); var o = newOrder(s, 'naverpay', { name: '네이버페이 손님', phone: '', email: '' }, [{ name: '(네이버페이 주문서에 적은 받는 분)', phone: '', zip: '', addr: '', addr2: '', date: '', card: '', topper: '', memo: '', items: s.cart.map(cp) }]);
        s.cart = []; save(s); paintHead();
        document.getElementById('cartBox').innerHTML = '<div class="demo-note" role="note"><p><b>네이버페이로 결제를 마친 것으로 치고 주문을 만들었습니다(주문번호 ' + o.no + ').</b> 운영 때는 네이버페이 주문 관리 연동으로 관리자 주문 화면에 ‘네이버페이’ 주문으로 들어옵니다. <a href="' + R('admin/#orders') + '">관리자 주문 화면</a></p></div>';
      };
    };
    paintCart();
  }

  function cp(x) { return { opt: x.opt, pack: x.pack, qty: x.qty, name: lineName(x), price: unit(x) }; }
  function newOrder(s, channel, buyer, ships) {
    s.orders = s.orders || [];
    var d = new Date(), day = d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate());
    var n = s.orders.filter(function (o) { return o.no.indexOf('WYD' + day) === 0; }).length + 1;
    var items = []; ships.forEach(function (sh) { sh.items.forEach(function (i) { var same = items.filter(function (y) { return y.opt === i.opt && y.pack === i.pack; })[0]; if (same) same.qty += i.qty; else items.push({ opt: i.opt, pack: i.pack, qty: i.qty, name: i.name, price: i.price }); }); });
    var o = { no: 'WYD' + day + '-' + ('00' + n).slice(-3), at: stamp(), channel: channel, member: s.me || null, buyer: buyer, ships: ships, items: items, amount: items.reduce(function (a, i) { return a + (i.price || 0) * i.qty; }, 0), packOpen: false, status: '결제 완료', hist: [{ t: stamp(), what: channel === 'naverpay' ? '네이버페이 결제 완료' : '카드 결제 완료(미리보기)' }], demo: true };
    s.orders.unshift(o); return o;
  }
  var PACKN = function (id) { return (packOf(id) || {}).name || ''; };
  var itemLine = function (i) { return esc(i.name) + ' · ' + esc(PACKN(i.pack)) + ' ×' + i.qty; };

  // ---- 도착 희망일: 지난 날·일요일·설 연휴와 그다음 날은 받지 않음 ----
  var minDate = function () { var d = new Date(); d.setDate(d.getDate() + 2); return ymd(d); };
  function dateProblem(v) {
    if (!v) return '';
    if (v < minDate()) return '희망 배송일은 ' + minDate() + '부터 고르실 수 있습니다';
    var d = new Date(v + 'T00:00:00');
    if (d.getDay() === 0) return v + '은 일요일이라 도착하지 않습니다';
    var after = new Date(D.holiday[1] + 'T00:00:00'); after.setDate(after.getDate() + 1);
    if (v >= D.holiday[0] && v <= ymd(after)) return v + '은 설 연휴와 그다음 날이라 도착하지 않습니다';
    var md = v.slice(5), prev = new Date(d); prev.setDate(prev.getDate() - 1); var pmd = ymd(prev).slice(5);
    var FIXED = ['01-01', '03-01', '05-05', '06-06', '08-15', '10-03', '10-09', '12-25'];
    if (FIXED.indexOf(md) >= 0) return v + '은 공휴일이라 도착하지 않습니다';
    if (FIXED.indexOf(pmd) >= 0) return v + '은 공휴일 다음 날이라 도착하지 않습니다';
    return '';
  }

  // ---- 주문서 ----
  if (V === 'checkout') {
    var cart = load().cart || [];
    if (!cart.length) { document.getElementById('coForm').hidden = true; document.getElementById('coEmpty').hidden = false; }
    else {
      var shipBox = document.getElementById('ships');
      var KEYS = ['name', 'phone', 'zip', 'addr', 'addr2', 'date', 'memo', 'card', 'topper'];
      var blank = function (first) { var v = { keep: false, same: false, lines: {} }; KEYS.forEach(function (k) { v[k] = ''; }); cart.forEach(function (x) { v.lines[x.id] = first ? x.qty : 0; }); return v; };
      var ships = [blank(true)];
      // 화면 칸 → ships 로 읽어 두기(더하기·빼기·로그인 때 적은 값이 지워지지 않게 — 검수 5차 H1)
      var collect = function () {
        each(shipBox.querySelectorAll('fieldset.ship'), function (fs, i) {
          var v = ships[i]; if (!v) return;
          KEYS.forEach(function (k) { var el = fs.querySelector('[data-k="' + k + '"]'); if (el) v[k] = el.value; });
          var kp = fs.querySelector('[data-k="keep"]'); v.keep = !!(kp && kp.checked);
          var sm = fs.querySelector('[data-k="same"]'); v.same = !!(sm && sm.checked);
          each(fs.querySelectorAll('[data-line]'), function (inp) { v.lines[inp.getAttribute('data-line')] = parseInt(inp.value, 10) || 0; });
        });
      };
      var fld = function (k, label, v, attrs, req, full) {
        return '<label' + (full ? ' class="full"' : '') + '><span>' + label + (req ? '<span class="req" aria-hidden="true">*</span>' : '') + '</span><input data-k="' + k + '" value="' + esc(v[k]) + '"' + (req ? ' required aria-required="true"' : '') + ' ' + attrs + '></label>';
      };
      var shipHtml = function (i, me) {
        var v = ships[i], addrs = me ? me.addrs || [] : [];
        return '<fieldset class="ship" data-i="' + i + '"><legend>배송지 ' + (i + 1) + '</legend><div class="form">' +
          (addrs.length ? '<label class="full">저장한 배송지<select data-k="book"><option value="">직접 적기</option>' + addrs.map(function (a, j) { return '<option value="' + j + '">' + esc(a.label || a.name) + ' · ' + esc(a.addr) + '</option>'; }).join('') + '</select></label>' : '') +
          (i === 0 ? '<label class="agree full"><input type="checkbox" data-k="same"' + (v.same ? ' checked' : '') + '><span>주문하는 분과 같음</span></label>' : '') +
          fld('name', '받는 분 이름', v, 'maxlength="20"', true) +
          fld('phone', '받는 분 휴대폰 번호', v, 'maxlength="13" inputmode="tel" placeholder="010-0000-0000"', true) +
          fld('zip', '우편번호', v, 'maxlength="5" inputmode="numeric" placeholder="숫자 5자리"', true) +
          fld('addr', '주소', v, 'maxlength="80"', true) +
          fld('addr2', '상세 주소', v, 'maxlength="60"', false, true) +
          '<label><span>희망 배송일</span><input data-k="date" type="date" min="' + minDate() + '" value="' + esc(v.date) + '"></label>' +
          fld('memo', '배송 메모', v, 'maxlength="60" placeholder="예: 경비실에 맡겨 주세요"') +
          fld('card', '메시지카드 문구', v, 'maxlength="60" placeholder="예: 늘 고맙습니다"', false, true) +
          fld('topper', '메시지토퍼 문구', v, 'maxlength="40" placeholder="예: 아버님 생신 축하드려요"', false, true) +
          '<div class="full ship-items"><p class="small" style="margin:0 0 6px">이곳으로 보낼 세트</p>' + cart.map(function (x) { return '<label class="qty-row"><span>' + esc(lineName(x)) + '<br><span class="small">' + esc(PACKN(x.pack)) + '</span></span><input type="number" min="0" max="' + x.qty + '" value="' + (v.lines[x.id] || 0) + '" data-line="' + x.id + '" aria-label="배송지 ' + (i + 1) + '로 보낼 ' + esc(lineFull(x)) + ' 수량"></label>'; }).join('') + '</div>' +
          (me ? '<label class="agree full"><input type="checkbox" data-k="keep"' + (v.keep ? ' checked' : '') + '><span>이 주소를 내 배송지에 저장</span></label>' : '') +
          (i > 0 ? '<p class="full"><button type="button" class="link-btn" data-rm="' + i + '">배송지 ' + (i + 1) + ' 빼기</button></p>' : '') +
          '</div></fieldset>';
      };
      var paintShips = function (focusEl) {
        var me = member(load()); var html = ''; for (var i = 0; i < ships.length; i++) html += shipHtml(i, me);
        shipBox.innerHTML = html;
        each(shipBox.querySelectorAll('[data-rm]'), function (b) { b.onclick = function () { collect(); ships.splice(Number(b.getAttribute('data-rm')), 1); paintShips(document.getElementById('addShip')); }; });
        each(shipBox.querySelectorAll('select[data-k="book"]'), function (sel) { sel.onchange = function () { var a = (member(load()).addrs || [])[sel.value]; if (!a) return; var fs = sel.closest('fieldset'); ['name', 'phone', 'zip', 'addr', 'addr2'].forEach(function (k) { fs.querySelector('[data-k="' + k + '"]').value = a[k] || ''; }); }; });
        var same = shipBox.querySelector('[data-k="same"]'); if (same) same.onchange = function () { var fs = same.closest('fieldset'); if (same.checked) { fs.querySelector('[data-k="name"]').value = document.getElementById('bName').value; fs.querySelector('[data-k="phone"]').value = document.getElementById('bPhone').value; } };
        document.getElementById('addShip').disabled = ships.length >= 5;
        document.getElementById('coSum').innerHTML = '<h2 style="margin-top:36px">결제 금액</h2>' + sumHtml(cart);
        if (focusEl) focusEl.focus();
      };
      var paintMe = function () {
        var s = load(), me = member(s), box = document.getElementById('coMe');
        document.getElementById('coLogin').hidden = !!me; box.hidden = !me;
        if (!me) return;
        box.innerHTML = '<p><b>' + esc(me.name) + '님</b>(' + esc(me.providerName) + ' 로그인)으로 주문합니다. <button type="button" class="link-btn" id="coOut">로그아웃</button></p>';
        document.getElementById('bName').value = me.name; document.getElementById('bPhone').value = me.phone;
        document.getElementById('coOut').onclick = function () { collect(); var s = load(); delete s.me; save(s); paintHead(); paintMe(); paintShips(document.getElementById('bName')); };
      };
      document.getElementById('addShip').onclick = function () { if (ships.length >= 5) return; collect(); ships.push(blank(false)); paintShips(); var all = shipBox.querySelectorAll('fieldset.ship'); all[all.length - 1].querySelector('[data-k="name"]').focus(); };
      sso(function () { collect(); paintMe(); paintShips(document.getElementById('coMe')); });
      paintMe(); paintShips();
      document.getElementById('coForm').addEventListener('submit', function (e) {
        e.preventDefault(); collect();
        var box = document.getElementById('coMsg'), miss = [], firstBad = null;
        each(document.querySelectorAll('#coForm [aria-invalid]'), function (el) { el.removeAttribute('aria-invalid'); });
        var bad = function (el, label) { miss.push(label); if (el) { el.setAttribute('aria-invalid', 'true'); if (!firstBad) firstBad = el; } };
        var bnEl = document.getElementById('bName'), bpEl = document.getElementById('bPhone'), beEl = document.getElementById('bEmail');
        var bn = bnEl.value.trim(), bp = bpEl.value.trim(), be = beEl.value.trim();
        if (!bn) bad(bnEl, '주문하는 분 이름'); if (!okPhone(bp)) bad(bpEl, '주문하는 분 휴대폰 번호');
        if (be && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(be)) bad(beEl, '이메일 형식');
        var counted = {}, out = [];
        var fss = shipBox.querySelectorAll('fieldset.ship');
        ships.forEach(function (v, i) {
          var fs = fss[i], el = function (k) { return fs.querySelector('[data-k="' + k + '"]'); }, tag = '배송지 ' + (i + 1) + ' ';
          var items = [];
          cart.forEach(function (x) { var q = v.lines[x.id] || 0; if (q > 0) { counted[x.id] = (counted[x.id] || 0) + q; var c = cp(x); c.qty = q; items.push(c); } });
          if (!v.name.trim()) bad(el('name'), tag + '이름'); if (!okPhone(v.phone)) bad(el('phone'), tag + '휴대폰 번호');
          if (!/^\d{5}$/.test(v.zip.trim())) bad(el('zip'), tag + '우편번호(숫자 5자리)'); if (!v.addr.trim()) bad(el('addr'), tag + '주소');
          var dp = dateProblem(v.date); if (dp) bad(el('date'), tag + dp);
          if (!items.length) bad(fs.querySelector('[data-line]'), tag + '보낼 세트');
          out.push({ name: v.name.trim(), phone: fmtPhone(v.phone.trim()), zip: v.zip.trim(), addr: v.addr.trim(), addr2: v.addr2.trim(), date: v.date, memo: v.memo.trim(), card: v.card.trim(), topper: v.topper.trim(), items: items, keep: v.keep, courier: '', invoice: '' });
        });
        cart.forEach(function (x) { if ((counted[x.id] || 0) !== x.qty) bad(shipBox.querySelector('[data-line="' + x.id + '"]'), lineFull(x) + ' 수량을 배송지에 모두 나눠 주세요(' + (counted[x.id] || 0) + '/' + x.qty + ')'); });
        [['ag1', '결제 동의'], ['ag2', '개인정보 수집 동의']].forEach(function (a) { var el = document.getElementById(a[0]); if (!el.checked) bad(el, a[1]); });
        if (miss.length) { msg(box, 'form-err', '다시 확인해 주세요: ' + miss.map(esc).join(', ')); if (firstBad) firstBad.focus(); return; }
        if (!confirm('미리보기라 토스페이먼츠 결제창이 열리지 않습니다.\n결제를 마친 것으로 치고 주문을 만들까요?')) return;
        var s = load(), me = member(s);
        out.forEach(function (sh) { if (me && sh.keep) { me.addrs = me.addrs || []; if (!me.addrs.some(function (a) { return a.addr === sh.addr && a.addr2 === sh.addr2 && a.name === sh.name; })) me.addrs.push({ label: sh.name, name: sh.name, phone: sh.phone, zip: sh.zip, addr: sh.addr, addr2: sh.addr2 }); } delete sh.keep; });
        var o = newOrder(s, 'card', { name: bn, phone: fmtPhone(bp), email: be }, out);
        s.cart = []; save(s); paintHead();
        document.getElementById('coForm').hidden = true;
        var done = document.getElementById('coDone'); done.hidden = false;
        done.innerHTML = '<h2 tabindex="-1" id="doneH">주문을 받았습니다</h2><table class="spec"><tbody><tr><th scope="row">주문번호</th><td><b>' + o.no + '</b></td></tr>' +
          o.ships.map(function (sh, i) { return '<tr><th scope="row">배송지 ' + (i + 1) + '</th><td>' + esc(sh.name) + '<br>' + sh.items.map(itemLine).join('<br>') + '</td></tr>'; }).join('') +
          '<tr><th scope="row">결제 금액</th><td>' + won(o.amount) + '</td></tr></tbody></table>' +
          '<p style="margin-top:14px">주문 접수와 발송 소식은 카카오 알림톡으로 알려 드립니다 ' + chip + '.</p>' +
          '<p class="btns"><a class="btn" href="' + R('shop/orders/?no=' + o.no) + '">주문 조회</a></p>' +
          (me ? '' : '<p class="small">로그인하지 않고 주문하셨습니다. 주문 조회는 주문번호와 휴대폰 번호로 합니다.</p>') +
          '<div class="demo-note" role="note"><p>결제를 마친 것으로 치고 만든 주문입니다. <a href="' + R('admin/#orders') + '">관리자 주문 화면</a>에서 발주 확인·송장 입력을 해 볼 수 있습니다.</p></div>';
        document.getElementById('doneH').focus();
      });
    }
  }

  // ---- 로그인 ----
  if (V === 'login') {
    var paintL = function () {
      var me = member(load()); document.getElementById('lgOut').hidden = !!me; var box = document.getElementById('lgIn'); box.hidden = !me;
      if (me) { box.innerHTML = '<div class="form-msg" tabindex="-1" id="lgOk">' + esc(me.name) + '님, ' + esc(me.providerName) + ' 로그인으로 들어오셨습니다.</div><p class="btns"><a class="btn" href="' + R('shop/my/') + '">내 정보·배송지</a><a class="btn-line" href="' + R('shop/orders/') + '">내 주문</a><a class="btn-line" href="' + R('shop/cart/') + '">장바구니</a></p>'; }
    };
    sso(function () { var nx = new URLSearchParams(location.search).get('next'); if (nx && /^shop\/[a-z]+\/$/.test(nx)) location.href = R(nx); else { paintL(); document.getElementById('lgOk').focus(); } });
    paintL();
  }

  // ---- 주문 조회 ----
  var STEPS = ['결제 완료', '상품 준비', '발송', '배송 완료'];
  var stepOf = function (st) { return st === '발주 확인' ? '상품 준비' : st; };
  function orderHtml(o, mine) {
    var at = STEPS.indexOf(stepOf(o.status));
    return '<div class="ord"><h3>주문 ' + esc(o.no) + ' <span class="small">' + esc(o.at) + ' · ' + (o.channel === 'naverpay' ? '네이버페이' : '카드·간편결제') + '</span></h3>' +
      (o.status === '취소' ? '<p class="form-err">취소한 주문입니다.</p>' : '<ol class="ord-steps">' + STEPS.map(function (x, i) { return '<li' + (i <= at ? ' class="on"' : '') + (i === at ? ' aria-current="step"' : '') + '>' + x + '</li>'; }).join('') + '</ol>') +
      o.ships.map(function (sh, i) { return '<table class="spec"><tbody><tr><th scope="row">배송지 ' + (i + 1) + '</th><td>' + esc(sh.name) + (sh.addr ? ' · ' + esc(sh.addr) + ' ' + esc(sh.addr2) : '') + (sh.date ? '<br><span class="small">희망 배송일 ' + esc(sh.date) + '</span>' : '') + '</td></tr><tr><th scope="row">세트</th><td>' + sh.items.map(itemLine).join('<br>') + '</td></tr>' + (sh.invoice ? '<tr><th scope="row">송장</th><td>' + esc(sh.courier) + ' ' + esc(sh.invoice) + '</td></tr>' : '') + '</tbody></table>'; }).join('') +
      '<p>결제 금액 ' + won(o.amount) + '</p><p class="btns" style="margin-top:8px">' +
      (o.status === '결제 완료' && o.channel === 'card' ? '<button type="button" class="btn-line" data-cancel="' + esc(o.no) + '">주문 취소</button>' : '') +
      (mine ? '<button type="button" class="btn-line" data-again="' + esc(o.no) + '">다시 담기</button>' : '') + '</p>' +
      (o.status === '결제 완료' && o.channel === 'card' ? '<p class="small">상품 준비 전에는 바로 취소됩니다 ' + chip + '.</p>' : o.status !== '취소' ? '<p class="small">상품 준비 뒤 취소·반품은 <a href="' + R('delivery/#ask') + '">배송 상담</a>으로 받습니다 ' + chip + '.</p>' : '') + '</div>';
  }
  function bindOrderBtns(box, again) {
    each(box.querySelectorAll('[data-cancel]'), function (b) { b.onclick = function () {
      if (!confirm('이 주문을 취소할까요? 카드 결제는 함께 취소됩니다.')) return;
      var s = load(); var o = (s.orders || []).filter(function (x) { return x.no === b.getAttribute('data-cancel'); })[0]; if (!o || o.status !== '결제 완료') return;
      o.status = '취소'; o.hist.push({ t: stamp(), what: '손님이 취소(결제 취소)' }); save(s); again();
    }; });
    each(box.querySelectorAll('[data-again]'), function (b) { b.onclick = function () {
      var s = load(); var o = (s.orders || []).filter(function (x) { return x.no === b.getAttribute('data-again'); })[0]; if (!o) return;
      s.cart = s.cart || []; var skipped = 0;
      o.items.forEach(function (i) { if (!canBuy(i.opt) || !packOk(i.pack, i.opt)) { skipped++; return; } var same = s.cart.filter(function (x) { return x.opt === i.opt && x.pack === i.pack; })[0]; if (same) same.qty = Math.min(99, same.qty + i.qty); else s.cart.push({ id: 'c' + Date.now() + Math.random().toString(36).slice(2, 5), opt: i.opt, pack: i.pack, qty: i.qty }); });
      save(s); paintHead();
      if (skipped) alert('지금 팔지 않는 세트 ' + skipped + '가지는 담지 않았습니다.');
      location.href = R('shop/cart/');
    }; });
  }
  if (V === 'orders') {
    var paintMine = function () {
      var s = load(), me = member(s), box = document.getElementById('myOrders');
      document.getElementById('guestBox').hidden = !!me;
      if (!me) { box.innerHTML = '<p><a href="' + R('shop/login/?next=shop/orders/') + '">로그인</a>하시면 내 주문을 모두 보실 수 있습니다.</p>'; return; }
      var mine = (s.orders || []).filter(function (o) { return o.member === me.id; });
      box.innerHTML = '<h2>' + esc(me.name) + '님 주문 ' + mine.length + '건</h2>' + (mine.length ? mine.map(function (o) { return orderHtml(o, true); }).join('') : '<p>아직 주문이 없습니다.</p>');
      bindOrderBtns(box, paintMine);
    };
    paintMine();
    var pre = new URLSearchParams(location.search).get('no'); if (pre) document.getElementById('lkNo').value = pre;
    document.getElementById('lookForm').addEventListener('submit', function (e) {
      e.preventDefault(); var no = document.getElementById('lkNo').value.trim().toUpperCase(), ph = digits(document.getElementById('lkPhone').value), box = document.getElementById('lkMsg');
      if (!no || ph.length < 10) { msg(box, 'form-err', '주문번호와 휴대폰 번호를 적어 주세요.'); return; }
      var find = function () { return (load().orders || []).filter(function (o) { return o.no === no && digits(o.buyer.phone) === ph; })[0]; };
      var o = find(); var view = document.getElementById('orderView');
      if (!o) { msg(box, 'form-err', '맞는 주문이 없습니다. 주문번호와 주문하신 분 휴대폰 번호를 다시 확인해 주세요.'); view.innerHTML = ''; return; }
      msg(box); var again = function () { view.innerHTML = orderHtml(find(), false); bindOrderBtns(view, again); }; again();
    });
  }

  // ---- 내 정보 ----
  if (V === 'my') {
    var paintMy = function () {
      var s = load(), me = member(s), box = document.getElementById('myBox');
      if (!me) { box.innerHTML = '<p>로그인하시면 내 정보와 배송지를 보실 수 있습니다.</p><p class="btns"><a class="btn" href="' + R('shop/login/?next=shop/my/') + '">로그인</a></p>'; return; }
      var n = (s.orders || []).filter(function (o) { return o.member === me.id; }).length;
      box.innerHTML = '<table class="spec"><tbody><tr><th scope="row">로그인</th><td>' + esc(me.providerName) + ' · ' + esc(me.joined) + ' 가입</td></tr><tr><th scope="row">이름</th><td>' + esc(me.name) + '</td></tr><tr><th scope="row">휴대폰 번호</th><td>' + esc(me.phone) + '</td></tr><tr><th scope="row">주문</th><td><a href="' + R('shop/orders/') + '">' + n + '건 보기</a></td></tr></tbody></table>' +
        '<h2 style="margin-top:36px">저장한 배송지</h2>' + ((me.addrs || []).length ? '<ul class="addr-list">' + me.addrs.map(function (a, j) { return '<li><b>' + esc(a.name) + '</b> ' + esc(a.phone) + '<br>(' + esc(a.zip) + ') ' + esc(a.addr) + ' ' + esc(a.addr2) + ' <button type="button" class="link-btn" data-adel="' + j + '" aria-label="' + esc(a.name) + ' 배송지 지우기">지우기</button></li>'; }).join('') + '</ul>' : '<p>아직 저장한 배송지가 없습니다. 주문서에서 ‘이 주소를 내 배송지에 저장’을 고르시면 여기에 쌓입니다.</p>') +
        '<p class="btns" style="margin-top:32px"><button type="button" class="btn-line" id="myOut">로그아웃</button><button type="button" class="btn-line" id="myDel">회원 탈퇴</button></p><p class="small">탈퇴하시면 이름·휴대폰 번호·배송지를 지웁니다. 주문 기록 보관 기간은 ' + chip + '입니다.</p>';
      each(box.querySelectorAll('[data-adel]'), function (b) { b.onclick = function () { var s = load(); var m = member(s); m.addrs.splice(Number(b.getAttribute('data-adel')), 1); save(s); paintMy(); }; });
      document.getElementById('myOut').onclick = function () { var s = load(); delete s.me; save(s); paintHead(); paintMy(); };
      document.getElementById('myDel').onclick = function () { if (!confirm('탈퇴할까요? 이름·휴대폰 번호·배송지를 지웁니다.')) return; var s = load(); var id = s.me; s.members = (s.members || []).filter(function (m) { return m.id !== id; }); (s.orders || []).forEach(function (o) { if (o.member === id) o.member = 'left'; }); delete s.me; save(s); paintHead(); paintMy(); };
    };
    paintMy();
  }
})();
