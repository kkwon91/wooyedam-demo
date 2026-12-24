// 우예담 미리보기 ↔ 관리자 데모 연결. 관리자가 localStorage('wyd.admin.v1')에 남긴 공지·문구·가격·품절·주문 링크·승인한 질문을
// 화면과 구조화 데이터(JSON-LD)에 같이 반영한다. 운영판에서는 관리자 저장 → 다시 빌드(정적 HTML·JSON-LD 함께)로 바뀐다.
(function () {
  var KEY = 'wyd.admin.v1';
  // 사이트 뿌리 주소: 이 파일은 <뿌리>/assets/live.js 에 있다(깃허브 페이지 하위 주소 /wooyedam-demo/ 에서도 맞게)
  var ROOT = (function () { try { return new URL('..', document.currentScript.src).pathname; } catch (e) { return '/'; } })();
  var load = function () { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } };
  var save = function (s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} };
  var st = load();
  var qs = new URLSearchParams(location.search);
  // 데모 로그인: 관리자에서 들어오면 8시간 동안 이 브라우저에서 문구 수정 모드를 열 수 있다(운영판은 서버 세션)
  var EDIT = qs.get('edit') === '1' && (sessionStorage.getItem('wyd.login') === '1' || Number(localStorage.getItem('wyd.login.until') || 0) > Date.now());
  var inFrame = window.top !== window.self;
  var won = function (n) { return Number(n).toLocaleString('ko-KR') + '원'; };
  var today = (function () { var d = new Date(); var z = function (n) { return (n < 10 ? '0' : '') + n; }; return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()); })();
  var UTM = function (url, key) { return url + (url.indexOf('?') >= 0 ? '&' : '?') + 'utm_source=wooyedam-site&utm_medium=referral&utm_content=' + key; };
  var chip = function () { var s = document.createElement('span'); s.className = 'tbd'; s.textContent = '확인 필요'; return s; };

  // 휴대폰 메뉴
  var mb = document.querySelector('.menu-btn'), gn = document.getElementById('gnav');
  if (mb && gn) mb.addEventListener('click', function () { var o = gn.classList.toggle('is-open'); mb.setAttribute('aria-expanded', o ? 'true' : 'false'); });

  // 움직이는 사진(소리 없음): 누르면 멈추고 다시 누르면 이어짐. '동작 줄이기'를 켠 기기에서는 멈춘 채로 둔다
  document.querySelectorAll('video[data-loop]').forEach(function (v) {
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) { v.removeAttribute('autoplay'); v.pause(); v.controls = true; return; }
    v.addEventListener('click', function () { if (v.paused) v.play(); else v.pause(); });
  });

  // 공지 띠 — 기간 안에만
  var n = st.notice, box = document.getElementById('notice');
  if (n && n.text && box && (!n.from || n.from <= today) && (!n.to || today <= n.to)) { box.textContent = n.text; box.hidden = false; }

  // 바꾼 문구
  var ed = st.edits || {};
  document.querySelectorAll('[data-edit]').forEach(function (el) {
    var k = el.getAttribute('data-edit'); if (ed[k] == null) return;
    if (ed[k] === '확인 필요') { el.textContent = ''; el.appendChild(chip()); } else el.textContent = ed[k];
  });

  // 노출 순서(세트 카드)
  var order = st.order || {};
  document.querySelectorAll('.sets').forEach(function (wrap) {
    var cards = Array.prototype.slice.call(wrap.querySelectorAll('[data-set]'));
    cards.sort(function (a, b) { return (order[a.getAttribute('data-set')] || 9) - (order[b.getAttribute('data-set')] || 9); }).forEach(function (c) { wrap.appendChild(c); });
  });

  // 주문 링크(상품별 스마트스토어 주소)
  var links = st.links || {};
  document.querySelectorAll('a[data-buy]').forEach(function (a) {
    var k = a.getAttribute('data-buy'), np = a.getAttribute('data-np'); // data-np = 중량별 상품 주소(관리자 상품 화면에서 고침)
    var to = np ? links['np:' + np] : links[k]; if (to) a.href = UTM(to, k);
    a.addEventListener('click', function () { if (EDIT) return; var s = load(); s.clicks = s.clicks || {}; s.clicks[k] = (s.clicks[k] || 0) + 1; save(s); });
  });

  // 가격·품절: 기본가는 빌드 원장(assets/sets.js, 고객 수정본 2026-12-22 정상가), 관리자가 넣은 판매가가 있으면 그 값이 먼저.
  // 화면 표·카드 범위·상품 쪽 가격 칸·구조화 데이터(Offer)를 같은 값으로 바꾼다.
  var prices = st.prices || {}, so = st.soldout || {}, checked = st.priceChecked || {};
  var D = window.WYD_SETS || {};
  var baseOf = function (id) { var r = null; Object.keys(D).forEach(function (k) { if (D[k].base && D[k].base[id] != null) r = D[k].base[id]; }); return r; };
  var eff = function (id) { return prices[id] ? Number(prices[id]) : baseOf(id); };
  var pbOf = function (n) { return n == null ? '' : n < 100000 ? 'p1' : n < 200000 ? 'p2' : n < 300000 ? 'p3' : 'p4'; };
  document.querySelectorAll('[data-optprice]').forEach(function (td) {
    var id = td.getAttribute('data-optprice');
    if (prices[id]) { td.textContent = won(prices[id]); var tr = td.closest('tr'); if (tr && tr.hasAttribute('data-pb')) tr.setAttribute('data-pb', pbOf(Number(prices[id]))); }
  });
  document.querySelectorAll('tr[data-opt]').forEach(function (tr) {
    var id = tr.getAttribute('data-opt'); if (!so[id]) return;
    tr.classList.add('is-so'); var t = document.createElement('span'); t.className = 'opt-so'; t.textContent = '품절';
    (tr.querySelector('th') || tr.querySelector('td[data-label="중량"]') || tr.firstElementChild).appendChild(t);
  });
  Object.keys(D).forEach(function (sid) {
    var set = D[sid], ids = set.ids || [], sets = set.sets || ids;
    var changed = ids.some(function (i) { return prices[i] || so[i]; });
    var npUrl = function (i) { return set.np && set.np[i] ? links['np:' + set.np[i]] : ''; };
    var soN = ids.filter(function (i) { return so[i]; }).length;
    var ps = sets.map(eff).filter(function (n) { return n != null; });
    var packs = ids.filter(function (i) { return sets.indexOf(i) < 0; });
    var range = ps.length ? won(Math.min.apply(null, ps)) + '~' + won(Math.max.apply(null, ps)) : '';
    var rangeAll = packs.length ? '세트 ' + range + ' · 200g 팩 ' + packs.map(function (i) { return won(eff(i)); }).join('·') : range;
    document.querySelectorAll('[data-from="' + sid + '"]').forEach(function (el) {
      if (changed && range) el.textContent = rangeAll;
      if (soN) { var t = document.createElement('span'); t.className = 'soldout-tag'; t.textContent = soN === ids.length ? '품절' : '일부 중량 품절'; el.appendChild(t); }
    });
    document.querySelectorAll('[data-from-hero="' + sid + '"]').forEach(function (el) { if (changed && ps.length) el.textContent = won(Math.min.apply(null, ps)) + '부터'; });
    var pb = document.querySelector('[data-price="' + sid + '"]');
    if (pb && changed) {
      pb.innerHTML = '';
      var b = document.createElement('b'); b.textContent = ps.length ? won(Math.min.apply(null, ps)) + '부터' : '중량별 가격'; pb.appendChild(b);
      var sp = document.createElement('span'); sp.textContent = ids.map(function (i) { return (set.wt[i] || i) + ' ' + (eff(i) != null ? won(eff(i)) : '확인 필요') + (so[i] ? '(품절)' : ''); }).join(' · ') + (checked[sid] ? ' — 스마트스토어 판매가, ' + checked[sid] + ' 확인' : ''); pb.appendChild(sp);
    }
    // 구조화 데이터: 값이 있는 중량마다 Offer, 품절 켠 중량만 OutOfStock. 재고 있음(InStock)은 적지 않는다.
    if (!changed && !links[sid] && !ids.some(npUrl) && ed[sid + '.line'] == null) return;
    document.querySelectorAll('script[type="application/ld+json"]').forEach(function (sc) {
      try {
        var o = JSON.parse(sc.textContent); var g = o['@graph'] || [o]; var touched = false;
        g.forEach(function (x) {
          if (x['@type'] !== 'Product' || x['@id'].indexOf('/gift-sets/' + sid + '/') < 0) return;
          var seller = x.offers && x.offers[0] && x.offers[0].seller;
          var offers = ids.filter(function (i) { return eff(i) != null; }).map(function (i) {
            var of = { '@type': 'Offer', name: x.name + ' ' + (set.wt[i] || i), price: eff(i), priceCurrency: 'KRW', url: npUrl(i) || (set.urls && set.urls[i] && set.urls[i] !== set.url ? set.urls[i] : links[sid] || set.url) }; // 이코노미 세트는 이 사이트 상품 쪽, 팩·프리미엄은 스토어(검수 8차 M3)
            if (seller) of.seller = seller; if (so[i]) of.availability = 'https://schema.org/OutOfStock'; return of;
          });
          if (offers.length) { x.offers = offers; touched = true; }
          if (ed[sid + '.line'] != null) { x.description = ed[sid + '.line']; touched = true; }
        });
        if (touched) sc.textContent = JSON.stringify(o);
      } catch (e) {}
    });
  });

  // 나에게 맞는 한우 선물 찾기: 세 가지를 모두 고르면 예산 안의 세트를 인원에 가까운 순서로 두 개까지 보여 준다.
  // 가격은 화면에 적힌 값(관리자가 바꾼 값 먼저), 품절인 포장은 뺀다. 사돈댁·상견례는 프리미엄, 가족 식사는 이코노미를 먼저 본다.
  var fd = document.getElementById('finder');
  if (fd) {
    var LINE1 = { sadon: 'premium', family: 'aged-21' };
    var nums = function (s) { return s.split('-').map(Number); };
    var one = function (s) { return fd.querySelector(s); };
    var fdShow = function () {
      var pick = {}, text = [];
      ['to', 'won', 'people'].forEach(function (k) { var i = one('input[name="fd-' + k + '"]:checked'); if (i) { pick[k] = i.value; text.push(i.nextElementSibling.textContent); } });
      if (text.length < 3) return;
      var w = nums(pick.won), pp = nums(pick.people), first = LINE1[pick.to] || '';
      var list = [];
      fd.querySelectorAll('.fd-card').forEach(function (c) {
        var inBand = false, packs = 0;
        c.querySelectorAll('[data-fopt]').forEach(function (li) {
          var id = li.getAttribute('data-fopt'), n = eff(id), ok = n != null && !so[id] && n <= w[1];
          li.hidden = !ok; if (ok) { packs++; if (n >= w[0]) inBand = true; }
        });
        c.hidden = true; if (!inBand) return;
        var lo = Number(c.getAttribute('data-lo')), hi = Number(c.getAttribute('data-hi')), ln = c.getAttribute('data-line');
        list.push({ c: c, g: Number(c.getAttribute('data-g')), lo: lo, hi: hi, packs: packs, d: Math.max(0, pp[1] - hi) * 2 + Math.max(0, lo - pp[0]), l: first ? (ln === first ? 0 : 1) : 0, p: ln === 'premium' ? 0 : 1 });
      });
      list.sort(function (a, b) { return (pick.to === 'sadon' ? a.l - b.l : 0) || a.d - b.d || a.l - b.l || a.p - b.p || a.g - b.g; });
      var box = one('.fd-cards'), top = list.slice(0, 2), m = top[0];
      top.forEach(function (x) { x.c.hidden = false; box.appendChild(x.c); });
      one('.fd-head').textContent = text.join(' · ');
      one('.fd-none').hidden = !!m;
      fd.querySelectorAll('[data-short]').forEach(function (p) { p.hidden = !(m && m.hi < pp[1] && p.getAttribute('data-short') === pick.people); });
      var over = !!m && m.lo > pp[1];
      one('[data-over]').hidden = !over;
      one('[data-how]').hidden = over || !top.some(function (x) { return x.packs > 1; });
      fd.querySelectorAll('[data-tip]').forEach(function (p) { p.hidden = p.getAttribute('data-tip') !== pick.to; });
      one('.fd-first').hidden = true; one('.fd-res').hidden = false;
    };
    fd.addEventListener('change', fdShow);
    fdShow(); // 뒤로 가기로 돌아왔을 때 고른 값이 남아 있으면 그대로 보여 준다
    // 이 구간이 화면에 보이는 동안에는 오른쪽 아래 단추를 숨긴다
    var fab = document.querySelector('.fd-fab');
    if (fab && 'IntersectionObserver' in window) new IntersectionObserver(function (es) { fab.classList.toggle('is-off', es[0].isIntersecting); }).observe(fd);
  }

  // 목록 거르기
  var groups = document.querySelectorAll('.filter[data-group]');
  if (groups.length) {
    var cur = { line: 'all', wt: 'all', price: 'all' };
    var apply = function () {
      var shown = 0;
      document.querySelectorAll('.opt-tbl tbody tr').forEach(function (tr) {
        var ok = (cur.line === 'all' || tr.getAttribute('data-line') === cur.line) && (cur.wt === 'all' || tr.getAttribute('data-wt') === cur.wt) && (cur.price === 'all' || tr.getAttribute('data-pb') === cur.price);
        tr.hidden = !ok; if (ok) shown++;
      });
      var em = document.getElementById('filterEmpty'); if (em) em.hidden = shown > 0;
    };
    groups.forEach(function (g) {
      g.querySelectorAll('button').forEach(function (b) {
        b.addEventListener('click', function () {
          cur[g.getAttribute('data-group')] = b.getAttribute('data-f');
          g.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
          apply();
        });
      });
    });
  }

  // 상품 사진 넘기기
  var main = document.getElementById('galMain');
  document.querySelectorAll('.gal-th button').forEach(function (b) {
    b.addEventListener('click', function () {
      if (!main) return; main.src = b.getAttribute('data-src'); main.alt = b.getAttribute('data-alt');
      document.querySelectorAll('.gal-th button').forEach(function (x) { x.removeAttribute('aria-current'); });
      b.setAttribute('aria-current', 'true');
    });
  });

  // 승인한 질문(관리자 'AI 초안 → 승인')을 자주 묻는 질문 쪽과 FAQPage 에 함께
  var added = st.faqAdded || [];
  var fl = document.getElementById('faqList');
  if (fl && added.length) {
    var qaBox = fl.querySelector('.qa');
    added.forEach(function (x) {
      var sec = document.createElement('section'); sec.className = 'qa-item';
      var h = document.createElement('h2'); h.className = 'qa-q'; h.textContent = x.q; var d = document.createElement('div'); d.className = 'qa-a'; var p = document.createElement('p'); p.textContent = x.a; d.appendChild(p); sec.appendChild(h); sec.appendChild(d); qaBox.appendChild(sec);
    });
    document.querySelectorAll('script[type="application/ld+json"]').forEach(function (sc) {
      try { var o = JSON.parse(sc.textContent); (o['@graph'] || []).forEach(function (x) { if (x['@type'] === 'FAQPage') added.forEach(function (a) { x.mainEntity.push({ '@type': 'Question', name: a.q, acceptedAnswer: { '@type': 'Answer', text: a.a } }); }); }); sc.textContent = JSON.stringify(o); } catch (e) {}
    });
  }

  // 상담·견적 문의(기업·VIP 견적 corpForm + 쪽마다 붙은 상담 양식 .ask-form). 문의 종류(topic)가 함께 들어간다.
  // 미리보기(data-demo): 이 브라우저의 관리자 데모 문의함에만 넣고 '데모 문의함에 넣었습니다'.
  // 공개(data-endpoint): 서버로 보내고, 서버가 저장했다고 답했을 때만 '문의를 받았습니다'(검수 1차 H3).
  var v = function (f, n) { var el = f.elements[n]; return el ? String(el.value || '').trim() : ''; };
  Array.prototype.forEach.call(document.querySelectorAll('form.ask-form'), function (cf) {
    cf.addEventListener('submit', function (e) {
      e.preventDefault(); var msg = cf.querySelector('.form-msg-box'); var f = cf;
      var show = function (cls, text) { msg.innerHTML = ''; var d = document.createElement('div'); d.className = cls; d.textContent = text; msg.appendChild(d); };
      var miss = [];
      Array.prototype.forEach.call(f.querySelectorAll('[required][data-k]'), function (el) { if (!String(el.value || '').trim()) miss.push(el.getAttribute('data-k')); });
      if (v(f, 'contact') && !/^[0-9\-\s]{9,14}$/.test(v(f, 'contact'))) miss.push('연락처(숫자와 - 만)');
      if (v(f, 'count') && !/^[0-9]{1,6}$/.test(v(f, 'count'))) miss.push('수량(숫자)');
      if (v(f, 'email') && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v(f, 'email'))) miss.push('이메일 형식');
      if (!f.agree.checked) miss.push('개인정보 동의');
      if (miss.length) { show('form-err', '다시 확인해 주세요: ' + miss.join(', ')); return; }
      var now = new Date(); var at = today + ' ' + String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
      var item = { at: at, topic: v(f, 'topic') || cf.getAttribute('data-topic') || '', company: v(f, 'company'), who: v(f, 'name'), contact: v(f, 'contact'), email: v(f, 'email'), count: v(f, 'count'), budget: v(f, 'budget'), date: v(f, 'date'), set: v(f, 'set'), pack: v(f, 'pack'), topper: v(f, 'topper'), memo: v(f, 'memo'), page: location.pathname.slice(ROOT.length) };
      var ep = cf.getAttribute('data-endpoint');
      if (ep) {
        var btn = cf.querySelector('button[type=submit]'); btn.disabled = true; show('form-msg', '보내는 중입니다…');
        fetch(ep, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(item) })
          .then(function (r) { return r.ok ? r.json().catch(function () { return {}; }) : {}; })
          .then(function (j) {
            btn.disabled = false;
            if (j && j.ok === true) { cf.reset(); show('form-msg', '문의를 받았습니다. 남겨 주신 연락처로 우예담이 연락드립니다.'); }
            else show('form-err', '보내지 못했습니다. 네이버 톡톡이나 이메일로 보내 주세요.');
          })
          .catch(function () { btn.disabled = false; show('form-err', '보내지 못했습니다. 네이버 톡톡이나 이메일로 보내 주세요.'); });
        return;
      }
      if (cf.getAttribute('data-demo') !== '1') { show('form-err', '지금은 양식으로 보낼 수 없습니다. 네이버 톡톡이나 이메일로 보내 주세요.'); return; }
      var s = load(); s.inbox = s.inbox || [];
      item.id = Date.now(); item.status = '새 문의'; item.note = ''; item.demo = true;
      s.inbox.unshift(item); save(s); cf.reset();
      show('form-msg', '데모 문의함에 넣었습니다. 우예담에 실제로 보내지지는 않았고, 관리자 데모의 문의함에서 볼 수 있습니다.');
    });
  });

  // 방문 기록(데모: 쪽별 횟수). 관리자 화면 안·문구 수정 모드는 세지 않는다.
  if (!EDIT && !inFrame) { var s2 = load(); s2.views = s2.views || {}; var pth = '/' + location.pathname.slice(ROOT.length); s2.views[pth] = (s2.views[pth] || 0) + 1; save(s2); }

  // 문구 수정 모드(관리자에서 ?edit=1 로 열 때): 점선 칸을 눌러 고치고, 금칙어가 있으면 저장하지 않는다
  if (EDIT) {
    document.documentElement.classList.add('edit-on');
    var tip = document.createElement('div'); tip.className = 'edit-msg'; tip.textContent = '문구 수정 중 — 점선 칸을 눌러 고치고 칸 밖을 누르면 저장됩니다.'; document.body.appendChild(tip);
    var rules = [];
    var sc = document.createElement('script'); sc.src = ROOT + 'admin/data.js'; sc.onload = function () { rules = (window.WYD && window.WYD.rules) || []; }; document.head.appendChild(sc);
    var lint = function (t) { var h = []; rules.forEach(function (r) { r.patterns.forEach(function (p) { var m = String(t).match(new RegExp(p)); if (m) h.push('‘' + m[0] + '’ — ' + r.rule); }); }); return h; };
    document.querySelectorAll('[data-edit]').forEach(function (el) {
      if (el.querySelector('a, .tbd') && !ed[el.getAttribute('data-edit')]) return; // 링크·확인 칸이 섞인 칸은 관리자 상품 화면에서 고친다
      el.setAttribute('contenteditable', 'plaintext-only'); el.setAttribute('spellcheck', 'false');
      var before = el.textContent;
      el.addEventListener('focus', function () { before = el.textContent; });
      el.addEventListener('blur', function () {
        var v = el.textContent.replace(/\s+/g, ' ').trim(); if (v === before.replace(/\s+/g, ' ').trim()) return;
        var hits = lint(v);
        if (hits.length) { el.textContent = before; tip.className = 'edit-msg bad'; tip.textContent = '저장하지 않았습니다. ' + hits.join(' / '); return; }
        if (!v) { el.textContent = before; tip.className = 'edit-msg bad'; tip.textContent = '빈 칸으로는 저장하지 않습니다.'; return; }
        var s = load(); s.edits = s.edits || {}; s.edits[el.getAttribute('data-edit')] = v; s.log = s.log || [];
        var d = new Date(); s.log.unshift({ t: today + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'), who: 'wooyedam(데모)', what: '문구 수정 · ' + el.getAttribute('data-edit'), before: before.trim(), after: v });
        save(s); tip.className = 'edit-msg'; tip.textContent = '저장했습니다: ' + el.getAttribute('data-edit');
      });
    });
  }
})();
