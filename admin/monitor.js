// 관리자 '모니터' — 들어온 경로·조회·상담·구매 단추·AI 답·검색 색인을 최근 7일과 그 전 7일로 견준다.
// 자료 모양은 통계 창구 GET /api/growthax/v1/stats 응답과 같다.
//   traffic[{day,pagePath,source,sessions,views}] leads[{day,status,count}] bookingClicks[{day,page,count}]
//   searchIndex[{engine,pagePath,indexed,checkedOn}] aiCitations[{day,engine,asked,cited,mentioned}]
// 데모: sample() 이 같은 모양의 예시 자료를 만든다. 운영판: sample() 대신 서버 응답을 넣고 예시 표시를 뺀다. 없는 묶음은 빈 배열 → '미측정'.
(function () {
  var D = window.WYD;
  var esc = function (s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
  var pad = function (n) { return (n < 10 ? '0' : '') + n; };
  var num = function (n) { return Number(n).toLocaleString('ko-KR'); };
  var iso = function (d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  var DAYS = 30, WD = ['일', '월', '화', '수', '목', '금', '토'];
  var md = function (day) { var a = day.split('-'); return Number(a[1]) + '월 ' + Number(a[2]) + '일'; };
  var wd = function (day) { var a = day.split('-'); return WD[new Date(+a[0], a[1] - 1, +a[2]).getDay()]; };
  var GROUPS = [['naver', '네이버 검색', '', '네이버'], ['google', '구글 검색', '', '구글'], ['ai', 'AI 답변', '', 'AI'], ['etc', '기타', '빙·다음·SNS·광고'], ['direct', '직접·앱·내부', '', '직접']];
  // 창구 규격의 묶는 법: naver·google·ai 는 그대로, internal·direct…·app_… 은 직접, 나머지는 기타
  var groupOf = function (s) { return s === 'naver' || s === 'google' || s === 'ai' ? s : s === 'internal' || /^(direct|app_)/.test(s) ? 'direct' : 'etc'; };
  var ENG = { chatgpt: 'ChatGPT', gemini: 'Gemini', google: '구글', naver: '네이버', bing: '빙' };
  var engName = function (k) { return ENG[k] || k; };
  var pageName = function (path) { var p = path.replace(/^\//, ''); var x = D.pages.filter(function (y) { return y.p === p; })[0]; return x ? (p ? x.title.split(' | ')[0].split(' — ')[0].split(', ')[0] : '첫 화면') : path; };
  var days = function () { var out = [], t = new Date(); for (var i = DAYS; i >= 1; i--) out.push(iso(new Date(t.getFullYear(), t.getMonth(), t.getDate() - i))); return out; };

  // ---- 예시 자료(날마다 같은 값이 나오게 고정한 규칙) ----
  var QS = ['한우 선물세트 믿을 만한 곳', '마장동에서 한우 선물세트 살 만한 가게', '이바지 한우 선물세트 주문할 곳', '상견례 선물로 좋은 한우 세트', '회사 명절 선물 한우 대량 주문', '1++ 넘버나인 한우 선물세트', '보자기 포장 되는 한우 선물세트', '우예담 한우 선물세트 어때'];
  var ANS = { chatgpt: [0, 2, 0, 0, 0, 2, 1, 2], gemini: [0, 1, 0, 0, 0, 0, 2, 2] }; // 2 링크까지, 1 이름만, 0 없음
  function sample() {
    var ds = days(), r = { from: ds[0], to: ds[ds.length - 1], traffic: [], leads: [], bookingClicks: [], searchIndex: [], aiCitations: [], questions: [] };
    var seed = 7; var rnd = function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    var P = [['/', 0.34], ['/gift-sets/premium/', 0.24], ['/gift-sets/', 0.14], ['/gift-sets/aged-21/', 0.1], ['/packaging/', 0.07], ['/delivery/', 0.06], ['/corporate/', 0.05]];
    var S = [['naver', 26], ['google', 9], ['ai', 3], ['instagram', 5], ['bing', 1], ['direct', 11]];
    ds.forEach(function (day, i) {
      var up = 0.72 + 0.5 * i / DAYS, week = /[토일]/.test(wd(day)) ? 0.8 : 1;
      S.forEach(function (s) { P.forEach(function (p) {
        var n = Math.floor(s[1] * p[1] * up * week * (0.7 + 0.6 * rnd()) + rnd());
        if (n) r.traffic.push({ day: day, pagePath: p[0], source: s[0], sessions: n, views: n + Math.floor(n * rnd()) });
      }); });
      var c = Math.floor(2 + 5 * up * week * rnd()); r.bookingClicks.push({ day: day, page: '/gift-sets/premium/', count: c });
      var c2 = Math.floor(3 * rnd()); if (c2) r.bookingClicks.push({ day: day, page: '/gift-sets/aged-21/', count: c2 });
      var c3 = Math.floor(2 * rnd()); if (c3) r.bookingClicks.push({ day: day, page: '/', count: c3 });
      if (rnd() > 0.55) r.leads.push({ day: day, status: 'new', count: 1 });
    });
    // AI 답은 이레에 한 번 질문 세트를 묻는다. 가장 최근 값은 아래 질문별 표와 같다
    ['chatgpt', 'gemini'].forEach(function (e) {
      var link = ANS[e].filter(function (x) { return x === 2; }).length, name = ANS[e].filter(function (x) { return x > 0; }).length;
      for (var k = 0; k < 4; k++) { var day = ds[ds.length - 1 - 7 * k]; if (day) r.aiCitations.push({ day: day, engine: e, asked: QS.length, cited: Math.max(0, link - k), mentioned: Math.max(1, name - k) }); }
    });
    QS.forEach(function (q, i) { r.questions.push({ q: q, chatgpt: ANS.chatgpt[i], gemini: ANS.gemini[i] }); });
    D.pages.forEach(function (x, i) { r.searchIndex.push({ engine: 'google', pagePath: '/' + x.p, indexed: i % 5 !== 4, checkedOn: r.to }, { engine: 'naver', pagePath: '/' + x.p, indexed: i % 3 !== 2, checkedOn: r.to }); });
    return r;
  }
  var EMPTY = { traffic: [], leads: [], bookingClicks: [], searchIndex: [], aiCitations: [], questions: [] };
  var NEXT = '홈페이지를 연 다음 날';

  // ---- 셈 ----
  var sum = function (rows, f, val) { return rows.reduce(function (a, x) { return f(x) ? a + val(x) : a; }, 0); };
  var none = '<span class="mon-none">미측정</span>';
  function change(a, b, unit) {
    if (a == null || b == null) return '—';
    var d = a - b; if (!d) return '같음';
    return '<span class="' + (d > 0 ? 'mon-up' : 'mon-dn') + '">' + (d > 0 ? '▲ ' : '▼ ') + num(Math.abs(d)) + (unit || '') + '</span>' + (!unit && b ? ' <span class="small">(' + (d > 0 ? '+' : '−') + Math.round(Math.abs(d) / b * 100) + '%)</span>' : '');
  }

  var mode = 'sample', src = 'all';
  window.WYD_MONITOR = function (V) {
    var ex = mode === 'sample', data = ex ? sample() : EMPTY;
    var ds = days(), now7 = ds.slice(-7), prev7 = ds.slice(-14, -7);
    var inW = function (w) { return function (x) { return w.indexOf(x.day) >= 0; }; };
    var tag = ex ? ' <span class="chip no">예시</span>' : '';
    var wait = '<p class="mon-wait"><b>미측정</b><br>다음 집계: ' + NEXT + '</p>';
    var pair = function (rows, val, f) { if (!rows.length) return [null, null]; var g = f || function () { return true; }; return [now7, prev7].map(function (w) { var i = inW(w); return sum(rows, function (x) { return i(x) && g(x); }, val); }); };
    var tr = function (name, p, unit) { return '<tr><td>' + name + '</td><td class="num">' + (p[0] == null ? none : num(p[0]) + (unit || '')) + '</td><td class="num">' + (p[1] == null ? none : num(p[1]) + (unit || '')) + '</td><td class="num nowrap">' + change(p[0], p[1]) + '</td></tr>'; };
    var HEAD = '<th class="num mon-n">최근 7일</th><th class="num mon-n">그 전 7일</th><th class="num mon-c">변화</th>';
    var T = data.traffic, sess = function (x) { return x.sessions; };
    var idx = data.searchIndex.length ? data.searchIndex.filter(function (x) { return x.engine === 'google' && x.indexed; }).length : null;

    var h = '<h2>모니터' + tag + '</h2>' +
      (ex ? '<p class="mon-note"><b>이 화면의 숫자는 예시입니다.</b> 홈페이지를 열고 집계를 시작하면 실제 숫자로 바뀝니다. ‘홈페이지 준비 상태’만 지금 홈페이지에서 실제로 잰 값입니다.</p>'
          : '<p class="mon-note"><b>홈페이지를 연 첫날의 모습입니다.</b> 아직 재지 못한 칸은 0 대신 ‘미측정’으로 적고, 다음 집계 때를 알려 드립니다.</p>') +
      '<p class="row-act"><button type="button" class="ghost" data-mode="sample" aria-pressed="' + ex + '">예시 숫자로 보기</button><button type="button" class="ghost" data-mode="empty" aria-pressed="' + !ex + '">집계 전 모습 보기</button></p>';

    h += '<h3>지난주와 견주기' + tag + '</h3><table class="mon-sum"><thead><tr><th>항목</th>' + HEAD + '</tr></thead><tbody>' +
      tr('방문', pair(T, sess)) + tr('쪽 조회수', pair(T, function (x) { return x.views; })) +
      tr('상담 접수', pair(data.leads, function (x) { return x.count; })) + tr('구매 단추 누름', pair(data.bookingClicks, function (x) { return x.count; })) +
      tr('AI 답에 우리 링크', pair(data.aiCitations, function (x) { return x.cited; })) + tr('AI 답에 우리 이름', pair(data.aiCitations, function (x) { return x.mentioned; })) +
      '</tbody></table>' + (ex ? '<p class="small">최근 7일은 ' + md(now7[0]) + '부터 ' + md(now7[6]) + '까지입니다. 오늘은 하루가 끝난 뒤에 더합니다.</p>' : '<p class="small">다음 집계: ' + NEXT + '</p>');

    h += '<h3>방문과 들어온 경로' + tag + '</h3>';
    if (!T.length) h += wait;
    else {
      h += '<div class="mon-src" role="group" aria-label="추이를 볼 경로">' + [['all', '전체']].concat(GROUPS).map(function (g) { return '<button type="button" class="ghost" data-src="' + g[0] + '" aria-pressed="' + (src === g[0]) + '">' + esc(g[1]) + '</button>'; }).join('') + '</div><div id="monChart"></div>' +
        '<table><thead><tr><th>들어온 경로</th>' + HEAD + '</tr></thead><tbody>' + GROUPS.map(function (g) { return tr(esc(g[1]) + (g[2] ? ' <span class="small nowrap">' + esc(g[2]) + '</span>' : ''), pair(T, sess, function (x) { return groupOf(x.source) === g[0]; })); }).join('') + '</tbody></table>' +
        '<details class="mon-more"><summary>날짜별 방문 표로 보기</summary><table class="mon-day"><thead><tr><th>날짜</th><th class="num">전체</th>' + GROUPS.map(function (g) { return '<th class="num">' + esc(g[3] || g[1]) + '</th>'; }).join('') + '</tr></thead><tbody>' +
        ds.slice().reverse().map(function (day) { var c = function (k) { return num(sum(T, function (x) { return x.day === day && (k === 'all' || groupOf(x.source) === k); }, sess)); }; return '<tr><td class="nowrap">' + day.slice(5).replace('-', '/') + ' ' + wd(day) + '</td><td class="num">' + c('all') + '</td>' + GROUPS.map(function (g) { return '<td class="num">' + c(g[0]) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></details>';
    }

    h += '<h3>많이 본 쪽' + tag + '</h3>';
    if (!T.length) h += wait;
    else {
      var by = {}; T.forEach(function (x) { by[x.pagePath] = 1; });
      var rows = Object.keys(by).map(function (p) { return [p, pair(T, function (x) { return x.views; }, function (x) { return x.pagePath === p; })]; }).sort(function (a, b) { return b[1][0] - a[1][0]; }).slice(0, 8);
      h += '<table><thead><tr><th>쪽</th>' + HEAD + '</tr></thead><tbody>' + rows.map(function (r) { return tr(esc(pageName(r[0])), r[1]); }).join('') + '</tbody></table>';
    }

    h += '<h3>상담 접수와 구매 단추' + tag + '</h3>';
    if (!data.bookingClicks.length && !data.leads.length) h += wait;
    else {
      var pg = {}; data.bookingClicks.forEach(function (x) { pg[x.page] = 1; });
      h += '<table><thead><tr><th>무엇</th>' + HEAD + '</tr></thead><tbody>' + tr('상담 접수', pair(data.leads, function (x) { return x.count; })) +
        Object.keys(pg).map(function (p) { return tr('구매 단추 · ' + esc(pageName(p)), pair(data.bookingClicks, function (x) { return x.count; }, function (x) { return x.page === p; })); }).join('') + '</tbody></table>' +
        '<p class="small">구매 단추는 스마트스토어나 카카오 톡스토어로 넘어간 횟수입니다. 실제 주문 수는 각 판매처 관리자에서 봅니다.</p>';
    }

    h += '<h3>AI 답에 나오는지' + tag + '</h3>';
    if (!data.aiCitations.length) h += wait;
    else {
      var engs = []; data.aiCitations.forEach(function (x) { if (engs.indexOf(x.engine) < 0) engs.push(x.engine); });
      var cell = function (e, k) { var f = function (x) { return x.engine === e; }; var a = pair(data.aiCitations, function (x) { return x[k]; }, f), n = pair(data.aiCitations, function (x) { return x.asked; }, f); if (!n[0]) return '<td class="num">' + none + '</td>'; var df = n[1] ? Math.round((a[0] / n[0] - a[1] / n[1]) * 100) : null; return '<td class="num"><span class="nowrap">' + n[0] + '번 중 <b>' + a[0] + '번</b></span><br><span class="small">지난주보다 ' + change(df, df == null ? null : 0, '%p') + '</span></td>'; };
      h += '<table><thead><tr><th>AI</th><th class="num">우리 링크가 붙음</th><th class="num">우리 이름이 나옴</th></tr></thead><tbody>' + engs.map(function (e) { return '<tr><td>' + esc(engName(e)) + '</td>' + cell(e, 'cited') + cell(e, 'mentioned') + '</tr>'; }).join('') + '</tbody></table>';
      var W = ['없음', '이름만', '링크까지'];
      h += '<table class="mon-q"><thead><tr><th>손님이 물을 만한 질문</th>' + engs.map(function (e) { return '<th>' + esc(engName(e)) + '</th>'; }).join('') + '</tr></thead><tbody>' + data.questions.map(function (q) { return '<tr><td>' + esc(q.q) + '</td>' + engs.map(function (e) { return '<td class="nowrap' + (q[e] ? '' : ' small') + '">' + (q[e] === 2 ? '<b>' + W[2] + '</b>' : W[q[e]]) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>';
    }

    h += '<h3>검색에 나오는 쪽' + tag + '</h3>';
    if (!data.searchIndex.length) h += wait;
    else {
      var es = []; data.searchIndex.forEach(function (x) { if (es.indexOf(x.engine) < 0) es.push(x.engine); });
      h += '<table><thead><tr><th>검색</th><th class="num">나오는 쪽</th><th>아직 안 나오는 쪽</th></tr></thead><tbody>' + es.map(function (e) { var a = data.searchIndex.filter(function (x) { return x.engine === e; }), no = a.filter(function (x) { return !x.indexed; }); return '<tr><td class="nowrap">' + esc(engName(e)) + '</td><td class="num nowrap">' + a.length + '쪽 중 ' + (a.length - no.length) + '쪽</td><td class="small">' + (no.map(function (x) { return esc(pageName(x.pagePath)); }).join(', ') || '없음') + '</td></tr>'; }).join('') + '</tbody></table>';
    }
    h += '<p class="small">검색어별 방문은 구글 서치콘솔과 네이버 서치어드바이저를 붙인 뒤에 나옵니다. 지금은 미측정입니다.</p>';

    var A = D.aeo || [], okN = A.filter(function (x) { return x.ok; }).length;
    h += '<h3>홈페이지 준비 상태 <span class="chip ok">실제로 잰 값</span></h3><p>' + A.length + '가지 중 <b>' + okN + '가지</b>가 갖춰졌습니다. ' + esc(D.built) + '에 만든 홈페이지에서 쟀습니다.</p>' +
      '<table><thead><tr><th>무엇</th><th>지금</th><th>상태</th></tr></thead><tbody>' + A.map(function (x) { return '<tr><td>' + esc(x.what) + '</td><td>' + esc(x.now) + '</td><td class="nowrap"><span class="chip ' + (x.ok ? 'ok">갖춤' : 'no">' + esc(x.todo || '고칠 것')) + '</span></td></tr>'; }).join('') + '</tbody></table>' +
      '<p class="small">이 브라우저에서 실제로 누른 횟수는 <a href="#stats">방문·주문 버튼</a>에 있습니다.</p>';
    V.innerHTML = h;
    V.querySelectorAll('[data-mode]').forEach(function (b) { b.onclick = function () { mode = b.getAttribute('data-mode'); window.WYD_MONITOR(V); V.querySelector('[data-mode="' + mode + '"]').focus(); }; });
    var chart = document.getElementById('monChart');
    V.querySelectorAll('[data-src]').forEach(function (b) { b.onclick = function () { src = b.getAttribute('data-src'); V.querySelectorAll('[data-src]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); draw(chart, T, ds, sess, ex); }; });
    if (chart) draw(chart, T, ds, sess, ex);
  };

  // 날짜별 방문 막대(30일). 경로 단추로 한 경로만 볼 수 있다. 마우스·손가락·좌우 화살표로 하루 값을 읽는다
  function draw(el, T, ds, sess, ex) {
    var name = src === 'all' ? '전체' : GROUPS.filter(function (g) { return g[0] === src; })[0][1];
    var v = ds.map(function (day) { return sum(T, function (x) { return x.day === day && (src === 'all' || groupOf(x.source) === src); }, sess); });
    var top = Math.max.apply(null, v.concat([1])), step = [1, 2, 5, 10, 20, 25, 50, 100, 200, 500, 1000, 2000, 5000].filter(function (s) { return top / s <= 4; })[0] || Math.ceil(top / 4), max = Math.ceil(top / step) * step;
    var ticks = []; for (var t = 0; t <= max; t += step) ticks.push(t);
    el.innerHTML = '<figure class="mon-fig"><figcaption>날짜별 방문 · ' + esc(name) + (ex ? ' (예시)' : '') + '</figcaption><p class="mon-tip" aria-live="polite"></p>' +
      '<div class="mon-plot" tabindex="0" role="img" aria-label="최근 30일 날짜별 방문, ' + esc(name) + '. 좌우 화살표로 하루씩 볼 수 있습니다.">' +
      ticks.map(function (t) { return '<span class="mon-grid" style="bottom:' + (t / max * 100) + '%"><i>' + num(t) + '</i></span>'; }).join('') +
      '<div class="mon-bars">' + v.map(function (n) { return '<span><b style="height:' + (n / max * 100) + '%"></b></span>'; }).join('') + '</div></div>' +
      '<div class="mon-x"><span>' + md(ds[0]) + '</span><span>' + md(ds[Math.floor(DAYS / 2)]) + '</span><span>' + md(ds[DAYS - 1]) + '</span></div></figure>';
    var plot = el.querySelector('.mon-plot'), bars = el.querySelectorAll('.mon-bars > span'), tip = el.querySelector('.mon-tip'), at = DAYS - 1;
    var show = function (i) { at = Math.max(0, Math.min(DAYS - 1, i)); bars.forEach(function (b, k) { b.className = k === at ? 'on' : ''; }); tip.textContent = ''; var b = document.createElement('b'); b.textContent = num(v[at]) + '번'; tip.appendChild(b); tip.appendChild(document.createTextNode(' ' + md(ds[at]) + ' (' + wd(ds[at]) + ')')); };
    var move = function (e) { var r = el.querySelector('.mon-bars').getBoundingClientRect(); show(Math.floor((e.clientX - r.left) / r.width * DAYS)); };
    plot.addEventListener('pointermove', move); plot.addEventListener('pointerdown', move);
    plot.addEventListener('keydown', function (e) { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); show(at + (e.key === 'ArrowLeft' ? -1 : 1)); } });
    show(at);
  }
})();
