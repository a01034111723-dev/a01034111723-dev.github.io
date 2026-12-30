/* 도담 리버파크 — 앱 로직 */
(function () {
  'use strict';
  var D = window.DORIPARK;
  var KAKAO = 'https://open.kakao.com/o/sXzVAy0b';
  var TEL = '042-543-1723';
  var TEL_HREF = 'tel:042-543-1723';
  var LS = { mode: 'doripark.mode', home: 'doripark.home', check: 'doripark.check2', install: 'doripark.install', tab: 'doripark.tab' };

  var view = document.getElementById('view');
  var toastEl = document.getElementById('toast');
  var toastTimer = null;

  function load(k, def) { try { var v = localStorage.getItem(k); return v === null ? def : JSON.parse(v); } catch (e) { return def; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

  var state = {
    tab: 'home',
    mode: load(LS.mode, 'bunyang') === 'rent' ? 'rent' : 'bunyang',
    home: load(LS.home, null),
    check: load(LS.check, {}),
    installDismissed: load(LS.install, false),
    deferredPrompt: null,
    layout: { seg: 'site', pDanji: 'all', pType: 'all' },
    moveDanji: null,
    scrollTo: null,
    cost: null,
    rent: { price: '76439', dep: '50000' },
    tax: { acq: '', fee: '' },
    contact: { alertD: '1', alertType: '84A', alertKind: '매매', listD: '1', listDong: '', listHo: '', listType: '84A', listKind: '매매', listPrice: '', listMemo: '' }
  };

  /* ───────── 공통 유틸 ───────── */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function num(v) { var n = Math.round(Number(v) || 0); return n; }
  function fmt(n) { return num(n).toLocaleString('ko-KR'); }
  function wonMan(m) {
    var neg = m < 0; m = Math.abs(Math.round(m));
    var eok = Math.floor(m / 10000), man = m % 10000, s = '';
    if (eok) s += eok.toLocaleString('ko-KR') + '억 ';
    if (man) s += man.toLocaleString('ko-KR') + '만';
    if (!s) s = '0';
    return (neg ? '-' : '') + s + '원';
  }
  function toast(msg) { toastEl.textContent = msg; toastEl.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 2600); }
  function digitsOnly(s, allowNeg) {
    s = String(s || '').replace(/[^\d-]/g, '');
    if (allowNeg) { s = s.replace(/(?!^)-/g, ''); } else { s = s.replace(/-/g, ''); }
    return s;
  }
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).catch(function () { return legacyCopy(text); });
    }
    return legacyCopy(text);
  }
  function legacyCopy(text) {
    try {
      var ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select(); document.execCommand('copy'); document.body.removeChild(ta);
      return Promise.resolve();
    } catch (e) { return Promise.reject(e); }
  }
  function goTab(tab, opts) {
    state.tab = tab; state.scrollTo = (opts && opts.to) || null;
    save(LS.tab, tab);
    try { history.replaceState(null, '', '#' + tab); } catch (e) {}
    render();
    window.scrollTo(0, 0);
    if (state.scrollTo) {
      var el = document.getElementById(state.scrollTo);
      if (el) setTimeout(function () { el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 80);
      state.scrollTo = null;
    }
  }
  var IC = {
    grid: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2.5"/><path d="M3 9h18M9 9v12M15 9v12"/></svg>',
    calc: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="2.5" width="16" height="19" rx="2.5"/><path d="M8 7h8M8 11.5h2M12 11.5h2M8 16h2M12 16h2"/></svg>',
    bank: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9.5 12 4l9 5.5"/><path d="M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18"/></svg>',
    chart: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20V4"/><path d="M4 20h16"/><path d="M8 16v-5M12 16V8M16 16v-3M20 16V6"/></svg>',
    check: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="5" width="17" height="16" rx="2.5"/><path d="M8 3v4M16 3v4M3.5 10h17M8.5 14.5l2.5 2.5 4.5-5"/></svg>',
    chat: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5c0 4.4-4 8-9 8-1.1 0-2.1-.2-3.1-.5L4 20.5l1.3-3.9C4.5 15.2 4 13.4 4 11.5c0-4.4 4-8 9-8s8 3.6 8 8Z"/></svg>',
    phone: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z"/></svg>',
    install: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M12 7v7M9 11.5l3 3 3-3"/><path d="M10 18.5h4"/></svg>',
    home: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v9h13v-9"/></svg>',
    pin: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21Z"/><circle cx="12" cy="9.5" r="2.5"/></svg>',
    copy: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>'
  };

  /* ───────── 내 집(동·호수) 해석 ───────── */
  function parseInput(str) {
    var raw = String(str || '').trim();
    var digits = raw.replace(/\D/g, '');
    if (digits.length === 7) return { dong: digits.slice(0, 3), ho: digits.slice(3) };
    var m = raw.match(/(\d{3})\D+(\d{3,4})/);
    if (m) return { dong: m[1], ho: m[2] };
    return null;
  }
  function resolveUnit(dong, ho) {
    dong = String(dong); ho = String(ho);
    var d = dong[0];
    var dj = D.danji[d];
    if (!dj) return { err: '단지', dj: null };
    var b = dj.buildings[dong];
    if (!b) return { err: '동', dj: dj };
    var hos = parseInt(ho, 10);
    var floor = Math.floor(hos / 100), line = hos % 100;
    if (!floor || line < 1) return { err: '호', dj: dj };
    var sp = b.special_top;
    if (sp && sp.floor === floor && sp.span && sp.span.indexOf(line - 1) >= 0) {
      return buildUnit(d, dong, ho, sp.type, false, floor, line);
    }
    var ln = null;
    (b.lines || []).forEach(function (l) { if (l.line === line) ln = l; });
    if (!ln) return { err: '라인', dj: dj };
    var isPiloti = (ln.piloti || []).indexOf(floor) >= 0;
    if (floor < ln.min || floor > ln.max) {
      return isPiloti ? { err: 'piloti', dj: dj, floor: floor, line: line } : { err: 'noUnit', dj: dj, floor: floor, line: line };
    }
    if (isPiloti) return { err: 'piloti', dj: dj, floor: floor, line: line };
    return buildUnit(d, dong, ho, ln.type, ln.type.indexOf('임대') >= 0, floor, line);
  }
  function buildUnit(d, dong, ho, rawType, rentType, floor, line) {
    var dj = D.danji[d];
    var type = rawType.replace('(임대)', '');
    var rentFlag = rentType || (dj.rent[dong] || []).indexOf(String(ho)) >= 0;
    var ta = D.typeArea[type] || { area: '', label: '전용면적 확인 필요' };
    var balcony = (D.balcony[d] || {})[type];
    var plan = null;
    D.plans.forEach(function (p) { if (p.type === type && p.groups.indexOf(d) >= 0 && (!plan || p.groups.length < plan.groups.length)) plan = p; });
    return {
      ok: true, d: d, dj: dj, dong: dong, ho: String(ho), floor: floor, line: line,
      type: type, areaLabel: ta.label, rentFlag: rentFlag, rentType: rentType, balcony: balcony, plan: plan,
      loanKey: (d === '1' || d === '2') ? '12' : '35'
    };
  }
  function loanRate(key) { return key === '12' ? '신잔액 COFIX(6개월) + 0.80%' : '신잔액 COFIX(6개월) + 0.85%'; }
  function loanRateShort(key) { return key === '12' ? 'COFIX 6개월 + 0.80%' : 'COFIX 6개월 + 0.85%'; }

  /* ───────── 이미지 뷰어 ───────── */
  var viewer = document.getElementById('viewer');
  var vImg = document.getElementById('vImg');
  var vBody = document.getElementById('vBody');
  var vZoom = document.getElementById('vZoom');
  var vTitle = document.getElementById('vTitle');
  var vSub = document.getElementById('vSub');
  var zoom = 1;
  function applyZoom() {
    vImg.style.width = (zoom * 100) + '%';
    vZoom.textContent = Math.round(zoom * 100) + '%';
    vBody.classList.toggle('fit', zoom <= 1);
    if (zoom <= 1) { vBody.scrollTop = 0; vBody.scrollLeft = 0; }
  }
  function openViewer(src, title, sub) {
    vImg.src = src; vImg.alt = title || '';
    vTitle.textContent = title || ''; vSub.textContent = sub || '';
    zoom = 1; applyZoom();
    viewer.hidden = false;
    document.body.style.overflow = 'hidden';
  }
  function closeViewer() {
    viewer.hidden = true; document.body.style.overflow = '';
  }
  document.getElementById('vClose').addEventListener('click', closeViewer);
  document.getElementById('vIn').addEventListener('click', function () { zoom = Math.min(4, +(zoom + 0.25).toFixed(2)); applyZoom(); });
  document.getElementById('vOut').addEventListener('click', function () { zoom = Math.max(1, +(zoom - 0.25).toFixed(2)); applyZoom(); });
  document.getElementById('vReset').addEventListener('click', function () { zoom = 1; applyZoom(); });
  vImg.addEventListener('click', function () { zoom = zoom < 1.9 ? 2 : 1; applyZoom(); });
  viewer.addEventListener('click', function (e) { if (e.target === viewer || e.target === vBody) closeViewer(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !viewer.hidden) closeViewer(); });

  /* ───────── 헤더 모드 토글 ───────── */
  function syncHeader() {
    document.querySelectorAll('.mode-switch button').forEach(function (b) {
      b.setAttribute('aria-selected', b.dataset.mode === state.mode ? 'true' : 'false');
    });
    document.querySelectorAll('.tabbar button').forEach(function (b) {
      b.classList.toggle('on', b.dataset.tab === state.tab);
    });
  }
  document.querySelectorAll('.mode-switch button').forEach(function (b) {
    b.addEventListener('click', function () {
      if (state.mode === b.dataset.mode) return;
      state.mode = b.dataset.mode; save(LS.mode, state.mode);
      render();
    });
  });
  document.querySelectorAll('.tabbar button').forEach(function (b) {
    b.addEventListener('click', function () { if (state.tab !== b.dataset.tab) goTab(b.dataset.tab); });
  });

  /* ───────── 홈 ───────── */
  var DANJI_COLOR = { '1': '#5E8F76', '2': '#184231', '3': '#B6966C', '5': '#3D6C63' };
  function parkingShort(dj) { return (dj.parking.match(/[\d.]+대/) || [''])[0]; }
  function scaleShort(dj) { return dj.scale.replace('지하 2층 ~ ', '').replace(' · ', ' · '); }

  function unitCardHTML(u) {
    var badges = '';
    if (u.rentFlag) badges += '<span class="badge rent">민간임대(인쇄 배치도 기준)</span> ';
    else badges += '<span class="badge">분양</span> ';
    if (u.type.indexOf('P') >= 0) badges += '<span class="badge gold">펜트하우스</span>';
    var planBlock = '';
    if (u.plan) {
      planBlock = '<div class="ur-plan"><img src="' + u.plan.src + '" alt="' + esc(u.type) + ' 평면도" loading="lazy">' +
        '<div class="p-tx"><b>' + esc(u.type) + ' 평면도</b><span>' + esc(u.areaLabel) + ' · ' + esc(u.plan.groupLabel) + '</span></div>' +
        '<button type="button" class="btn soft" data-open-plan="' + esc(u.plan.src) + '" data-plan-title="' + esc(u.type + ' 평면도') + '" data-plan-sub="' + esc(u.plan.groupLabel + ' · ' + u.areaLabel) + '">크게 보기</button></div>';
    } else {
      planBlock = '<div class="ur-plan"><div class="p-tx"><b>평면도</b><span>이 타입의 평면도는 상담·접수에서 보내드립니다.</span></div></div>';
    }
    var rentModeNote = '';
    if (state.mode === 'rent') {
      rentModeNote = u.rentFlag
        ? '<div class="note"><b>민간임대 세대</b>로 표시된 호실입니다. 10년 확정가 매매예약 납부구조는 <b>비용·대출</b> 탭에서 확인하세요.</div>'
        : '<div class="note">인쇄 배치도상 이 세대는 <b>일반분양(분양권)</b> 세대입니다. 민간임대 문의는 <b>상담·접수</b> 탭에서 도와드립니다.</div>';
    } else if (u.rentFlag) {
      rentModeNote = '<div class="note">인쇄 배치도 기준 <b>임대세대</b>로 표시된 호실입니다. 상단 <b>민간임대</b> 전환을 누르면 임대 납부구조를 볼 수 있습니다.</div>';
    }
    return '<div class="unit-result">' +
      '<div class="ur-head"><div><div class="ur-name">' + esc(u.dong) + '동 ' + esc(u.ho) + '호</div>' +
      '<div class="ur-type">' + esc(u.dj.name) + ' · ' + esc(u.type) + ' · ' + esc(u.areaLabel) + '</div></div><div>' + badges + '</div></div>' +
      '<div class="unit-grid">' +
      '<div><span>단지</span><b>' + esc(u.dj.name) + '</b></div>' +
      '<div><span>타입 · 전용면적</span><b>' + esc(u.type) + ' · ' + esc(D.typeArea[u.type] ? D.typeArea[u.type].area + '㎡' : '-') + '</b></div>' +
      '<div><span>층 · 라인</span><b>' + u.floor + '층 · ' + u.line + '라인</b></div>' +
      '<div><span>입주 예정</span><b>' + esc(u.dj.move_in) + '</b></div>' +
      '<div><span>세대당 주차</span><b>' + esc(u.dj.parking) + '</b></div>' +
      '<div><span>중도금대출 (MG새마을금고)</span><b>' + esc(loanRateShort(u.loanKey)) + '</b></div>' +
      '</div>' + planBlock + rentModeNote +
      '<div class="tiny" style="margin-top:8px">※ 향·동간 위치는 <b>동·호수 배치도</b>에서 확인하시고, 정확한 조건은 계약서·상담으로 확인하세요.</div>' +
      '<div class="ur-foot">' +
      '<button type="button" class="btn sm ghost" data-act="clear-home">동·호수 변경</button>' +
      '<button type="button" class="btn sm soft" data-act="go-layout">배치도에서 보기</button>' +
      '<button type="button" class="btn sm" data-act="go-cost">명의변경 계산</button>' +
      '</div></div>';
  }

  function renderHome() {
    var rent = state.mode === 'rent';
    var totalH = D.danji['1'].households + D.danji['2'].households + D.danji['3'].households + D.danji['5'].households;
    var html = '';
    html += '<section class="hero">' +
      '<div class="hero-eyebrow">' + (rent ? '민간임대 10년 확정가 매매예약' : '도담공인중개사사무소 · 도안리버파크 전문') + '</div>' +
      '<h2>' + (rent ? '10년 뒤 확정된 가격으로<br>내 집 마련, 미리 준비하세요' : '리버파크 4개 단지,<br>한 앱에서 다 봅니다') + '</h2>' +
      '<p class="sub">' + (rent ? '임대보증금과 확정가 납부구조를 한눈에 보고, 내 집을 등록해 타입·평면도까지 확인하세요.' : '내 집(동·호수)을 등록하면 타입·평면도·입주일·중도금 조건이 한 번에. 배치도·명의변경 계산기·실거래까지 정리했습니다.') + '</p>' +
      '<div class="hero-stats"><div><b>' + fmt(totalH) + '</b><span>세대수</span></div><div><b>2027.08~12</b><span>입주 예정</span></div><div><b>45개동</b><span>단지 규모</span></div></div>' +
      '<p class="hero-note">총 5,329세대 중 1·2·3·5단지 4,643세대 <span>(4단지 686세대 추후 분양 예정)</span></p>' +
      '</section>';

    if (rent) {
      html += '<button type="button" class="install" data-act="go-cost-rent" style="width:100%;text-align:left">' +
        '<span class="i-ic">' + IC.bank + '</span><span class="i-tx"><b>민간임대 납부구조 계산기</b><span>확정 분양가·임대보증금만 넣으면 납부 구성을 보여드립니다</span></span><span class="btn sm gold">보기</span></button>';
    }

    if (!state.installDismissed) {
      html += '<div class="install" id="installBanner">' +
        '<span class="i-ic">' + IC.install + '</span>' +
        '<span class="i-tx"><b>홈 화면에 추가하면 앱처럼 열려요</b><span id="installHint">' + (state.deferredPrompt ? '아래 버튼을 누르면 바로 설치됩니다' : '아이폰: 공유(□↑) → 홈 화면에 추가 · 안드로이드: 메뉴(⋮) → 앱 설치') + '</span></span>' +
        (state.deferredPrompt ? '<button type="button" class="btn sm" id="installBtn">설치</button>' : '') +
        '<button type="button" class="x" id="installX" aria-label="안내 닫기">✕</button></div>';
    }

    // 내 집 등록
    html += '<div class="sec-h"><h2>내 집 등록</h2><small>동·호수만 넣으면 자동으로 찾아드려요</small></div>';
    html += '<section class="card home-card" id="homeCard">';
    if (!state.home) {
      html += '<div class="hc-top"><h3>' + IC.home + ' 동·호수를 입력하세요</h3><span class="badge">1·2·3·5단지</span></div>' +
        '<div class="home-input-row"><input id="homeInput" type="text" inputmode="numeric" autocomplete="off" placeholder="예: 103 1501" aria-label="동·호수 입력"><button type="button" class="btn" id="homeBtn">등록</button></div>' +
        '<div class="examples"><span class="t">예시</span><button type="button" data-ex="103 1501">103 1501</button><button type="button" data-ex="212 1503">212 1503</button><button type="button" data-ex="305 1401">305 1401</button><button type="button" data-ex="506 101">506 101</button></div>' +
        '<div id="homeErr"></div>' +
        '<div class="tiny" style="margin-top:9px">입력한 정보는 이 기기에만 저장됩니다. 등록하지 않아도 모든 탭을 자유롭게 볼 수 있어요.</div>';
    } else {
      var u = resolveUnit(state.home.dong, state.home.ho);
      if (u.ok) html += unitCardHTML(u);
      else {
        html += '<div class="warn-box">저장된 동·호수(' + esc(state.home.dong) + '-' + esc(state.home.ho) + ')를 배치도에서 찾지 못했습니다. <button type="button" class="btn sm ghost" data-act="clear-home" style="margin-left:6px">다시 입력</button></div>';
      }
    }
    html += '</section>';

    // 리버파크 한눈에
    html += '<div class="sec-h"><h2>리버파크 한눈에</h2><small>1·2·3·5단지 비교</small></div><div class="dgrid">';
    ['1', '2', '3', '5'].forEach(function (k) {
      var dj = D.danji[k];
      var tc = Object.keys(dj.type_counts).map(function (t) { return '<span>' + esc(t) + ' <b>' + dj.type_counts[t] + '</b></span>'; }).join('');
      html += '<div class="dcard" style="--dc:' + DANJI_COLOR[k] + '" data-d="' + k + '">' +
        '<div class="d-top"><div class="d-name"><b>' + dj.name + '</b><span class="badge line">' + (dj.site.indexOf('1·2') === 0 ? '1차' : '2차') + '</span></div>' +
        '<div class="d-count">' + fmt(dj.households) + '<small>세대</small></div></div>' +
        '<div class="d-rows"><div><span>입주 예정</span><b>' + dj.move_in.replace(' 예정', '') + '</b></div>' +
        '<div><span>세대당 주차</span><b>' + parkingShort(dj) + '</b></div>' +
        '<div><span>규모</span><b>' + scaleShort(dj) + '</b></div>' +
        '<div><span>일반분양 · 임대</span><b>' + fmt(dj.general) + ' · ' + fmt(dj.rentCount) + '</b></div></div>' +
        '<div class="d-types">' + tc + '</div>' +
        '<div class="d-more"><button type="button" data-dact="types" data-d="' + k + '">타입 구성</button><button type="button" data-dact="layout" data-d="' + k + '">배치도 →</button></div></div>';
    });
    html += '</div>' +
      '<div class="note"><b>세대수 안내</b> · 총 5,329세대 중 1·2·3·5단지 4,643세대 (4단지 686세대 추후 분양 예정)</div>';

    // 빠른 메뉴
    html += '<div class="sec-h"><h2>빠른 메뉴</h2></div><div class="qgrid">' +
      '<button type="button" class="qbtn" data-act="go-layout">' + '<span class="q-ic">' + IC.grid + '</span><span>배치도·평면도</span></button>' +
      '<button type="button" class="qbtn gold" data-act="go-cost">' + '<span class="q-ic">' + IC.calc + '</span><span>명의변경 계산</span></button>' +
      '<button type="button" class="qbtn" data-act="go-loan">' + '<span class="q-ic">' + IC.bank + '</span><span>중도금대출</span></button>' +
      '<button type="button" class="qbtn" data-act="go-trades">' + '<span class="q-ic">' + IC.chart + '</span><span>실거래 시세</span></button>' +
      '<button type="button" class="qbtn" data-act="go-check">' + '<span class="q-ic">' + IC.check + '</span><span>입주 체크리스트</span></button>' +
      '<a class="qbtn gold" href="' + KAKAO + '" target="_blank" rel="noopener">' + '<span class="q-ic">' + IC.chat + '</span><span>카톡 상담</span></a>' +
      '</div>';

    // 하단 도담 상담 배너 (대표 사진)
    html += '<div class="sec-h"><h2>도담 상담</h2></div>' +
      '<section class="consult-banner">' +
      '<div class="cb-photo"><img src="assets/ceo-sm.webp" alt="도담공인중개사사무소 대표 남미애" loading="lazy"></div>' +
      '<div class="cb-tx"><b>도담공인중개사사무소 · 대표 남미애</b><span>분양권·매물·명의변경, 궁금한 점은 편하게 물어보세요.</span></div>' +
      '<div class="cb-btns"><a class="btn k" href="' + KAKAO + '" target="_blank" rel="noopener">카톡</a><a class="btn t" href="' + TEL_HREF + '">전화</a></div>' +
      '</section>';
    return html;
  }

  function bindHome() {
    var input = document.getElementById('homeInput');
    var btn = document.getElementById('homeBtn');
    function submit() {
      var p = parseInput(input.value);
      var errEl = document.getElementById('homeErr');
      if (!p) { errEl.innerHTML = '<div class="warn-box">동·호수를 정확히 입력해 주세요. 예) 103 1502</div>'; return; }
      var u = resolveUnit(p.dong, p.ho);
      if (!u.ok) {
        var msg = '';
        if (u.err === '단지' || u.err === '동') msg = (u.dj ? u.dj.name + '에 ' : '리버파크 1·2·3·5단지(101~111, 201~214, 301~314, 501~506동)에 ') + '없는 동입니다. 동 번호를 다시 확인해 주세요.';
        else if (u.err === '동') msg = u.dj.name + '에 없는 동입니다. 동 번호를 다시 확인해 주세요.';
        else if (u.err === '라인') msg = '배치도 기준 해당 층·라인에 세대가 없습니다. 호수를 다시 확인해 주세요.';
        else if (u.err === 'piloti') msg = '배치도 기준 이 위치는 필로티(개방) 구간입니다. 호수를 다시 확인해 주세요.';
        else msg = '배치도 기준 해당 층에는 세대가 없습니다. 동·호수를 다시 확인해 주세요.';
        errEl.innerHTML = '<div class="warn-box">' + esc(msg) + '</div>';
        return;
      }
      state.home = { dong: p.dong, ho: p.ho }; save(LS.home, state.home);
      render();
      toast(u.dong + '동 ' + u.ho + '호 · ' + u.type + ' 등록 완료');
    }
    if (btn) btn.addEventListener('click', submit);
    if (input) input.addEventListener('keydown', function (e) { if (e.key === 'Enter') submit(); });
    document.querySelectorAll('[data-ex]').forEach(function (b) {
      b.addEventListener('click', function () { input.value = b.dataset.ex; submit(); });
    });
    var installBtn = document.getElementById('installBtn');
    if (installBtn) installBtn.addEventListener('click', function () {
      if (!state.deferredPrompt) return;
      state.deferredPrompt.prompt();
      state.deferredPrompt.userChoice.finally(function () { state.deferredPrompt = null; render(); });
    });
    var installX = document.getElementById('installX');
    if (installX) installX.addEventListener('click', function () { state.installDismissed = true; save(LS.install, true); render(); });
  }

  /* ───────── 배치·평면 ───────── */
  function renderLayout() {
    var seg = state.layout.seg;
    var segs = [['site', '단지 배치도'], ['units', '동·호수 배치도'], ['plans', '평면도'], ['extra', '조감·커뮤니티']];
    var html = '<div class="seg" role="tablist">' + segs.map(function (s) {
      return '<button type="button" data-lseg="' + s[0] + '" class="' + (seg === s[0] ? 'on' : '') + '">' + s[1] + '</button>';
    }).join('') + '</div>';

    if (seg === 'plans') {
      // 단지 필터
      var dOpts = [['all', '전체 단지'], ['1', '1단지'], ['2', '2단지'], ['3', '3단지'], ['5', '5단지']];
      html += '<div class="chips">' + dOpts.map(function (o) {
        return '<button type="button" data-pdanji="' + o[0] + '" class="' + (state.layout.pDanji === o[0] ? 'on' : '') + '">' + o[1] + '</button>';
      }).join('') + '</div>';
      var tOpts = [['all', '전체 타입'], ['84', '84㎡형'], ['101', '101㎡형'], ['120', '120㎡형'], ['P', '펜트하우스']];
      html += '<div class="chips gold">' + tOpts.map(function (o) {
        return '<button type="button" data-ptype="' + o[0] + '" class="' + (state.layout.pType === o[0] ? 'on' : '') + '">' + o[1] + '</button>';
      }).join('') + '</div>';
      var list = D.plans.filter(function (p) {
        var okD = state.layout.pDanji === 'all' || p.groups.indexOf(state.layout.pDanji) >= 0;
        var okT = state.layout.pType === 'all' || (state.layout.pType === 'P' ? /P$/.test(p.type) : p.type.indexOf(state.layout.pType) === 0);
        return okD && okT;
      });
      html += '<div class="img-grid">';
      if (!list.length) html += '<div class="card muted" style="grid-column:1/-1">선택하신 조건의 평면도가 없습니다. 상담·접수 탭에서 보내드릴 수 있어요.</div>';
      list.forEach(function (p) {
        html += '<button type="button" class="icard plan" data-open-img="' + p.src + '" data-im-title="' + esc(p.typeLabel + ' 평면도') + '" data-im-sub="' + esc(p.groupLabel + ' · ' + p.area) + '">' +
          '<div class="im"><img src="' + p.src + '" alt="' + esc(p.typeLabel + ' 평면도 ' + p.groupLabel) + '" loading="lazy"><span class="zoom">확대</span></div>' +
          '<div class="cap"><div><b>' + esc(p.typeLabel) + ' 평면도</b><span>' + esc(p.groupLabel) + ' · ' + esc(p.area) + '</span></div><span class="tag">' + esc(p.typeLabel) + '<small>평면도</small></span></div></button>';
      });
      html += '</div>';
      html += '<div class="note">평면도는 입주자모집공고·분양 홍보물 기준이며, 동·호수별 오픈발코니 확장형 등 실제 시공과 차이가 있을 수 있습니다. <b>민간임대(59㎡ 등) 타입 평면도</b>는 상담·접수에서 보내드립니다.</div>';
      return html;
    }

    var cats = seg === 'site' ? ['site'] : seg === 'units' ? ['units'] : ['bird', 'map', 'community'];
    var imgs = D.images.filter(function (im) { return cats.indexOf(im.category) >= 0; });
    html += '<div class="img-grid' + (seg === 'extra' ? ' three' : '') + '">';
    imgs.forEach(function (im) {
      html += '<button type="button" class="icard" data-open-img="' + im.src + '" data-im-title="' + esc(im.title) + '" data-im-sub="' + esc(im.sub) + '">' +
        '<div class="im"><img src="' + im.src + '" alt="' + esc(im.title) + '" loading="lazy"><span class="zoom">확대</span></div>' +
        '<div class="cap"><div><b>' + esc(im.title) + '</b><span>' + esc(im.sub) + '</span></div><span class="tag">' + (im.category === 'site' ? '배치도' : im.category === 'units' ? '동호수' : im.category === 'bird' ? '조감도' : im.category === 'map' ? '위치도' : '커뮤니티') + '</span></div></button>';
    });
    html += '</div>';
    if (seg === 'site') html += '<div class="note">단지 배치도는 분양 홍보물 기준입니다. 실제 시공·동 배치는 준공 도면과 차이가 있을 수 있습니다.</div>';
    if (seg === 'units') html += '<div class="note">동·호수 배치도는 인쇄 배치도 기준이며, 색상(타입)과 임대세대 표시가 실제와 다를 수 있습니다. 내 집을 등록하면 타입·평면도를 자동으로 연결해 드립니다.</div>';
    if (seg === 'extra') html += '<div class="note">조감도·위치도·커뮤니티 배치도는 분양 홍보물 기준이며 실제 시공과 차이가 있을 수 있습니다. 위치도는 도보·차량 소요가 아닌 개략도입니다.</div>';
    return html;
  }

  function bindLayout() {
    view.querySelectorAll('[data-lseg]').forEach(function (b) {
      b.addEventListener('click', function () { state.layout.seg = b.dataset.lseg; render(); });
    });
    view.querySelectorAll('[data-pdanji]').forEach(function (b) {
      b.addEventListener('click', function () { state.layout.pDanji = b.dataset.pdanji; render(); });
    });
    view.querySelectorAll('[data-ptype]').forEach(function (b) {
      b.addEventListener('click', function () { state.layout.pType = b.dataset.ptype; render(); });
    });
  }

  /* ───────── 비용·대출 ───────── */
  function defaultCost() {
    if (!state.cost) state.cost = { d: '1', type: '84A', price: '', opt: '', balc: String(D.balcony['1']['84A'] || ''), p: '' };
    return state.cost;
  }
  function costNumbers() {
    var c = defaultCost();
    var price = Number(c.price) || 0, opt = Number(c.opt) || 0, balc = Number(c.balc) || 0, p = Number(c.p) || 0;
    var is12 = c.d === '1' || c.d === '2';
    var ratio = is12 ? 0.05 : 0.10;
    var opts = opt + balc;
    return {
      price: price, opt: opt, balc: balc, opts: opts, p: p, is12: is12, ratio: ratio,
      base: price * ratio, optPart: opts * 0.20, need: price * ratio + opts * 0.20 + p,
      sale: price + opts + p, midloan: price * 0.60
    };
  }
  function costResultHTML() {
    var n = costNumbers();
    var pctLbl = n.is12 ? '5%' : '10%';
    if (!n.price) return '<div class="result"><div class="r-lbl">명의변경 필요금액</div><div class="r-big">—</div><div class="r-sub">분양가를 입력하면 바로 계산됩니다.</div></div>';
    return '<div class="result">' +
      '<div class="r-lbl">' + (n.is12 ? '1·2단지' : '3·5단지') + ' · 명의변경 필요금액 (참고)</div>' +
      '<div class="r-big">' + fmt(n.need) + '<small>만원</small></div>' +
      '<div class="r-sub">' + wonMan(n.need) + '</div>' +
      '<div class="brow"><span>분양가의 ' + pctLbl + ' (계약금 상당)</span><b>' + fmt(n.base) + '만원</b></div>' +
      '<div class="brow"><span>유상옵션·발코니확장의 20%</span><b>' + fmt(n.optPart) + '만원</b></div>' +
      '<div class="brow"><span>프리미엄 P</span><b>' + (n.p >= 0 ? '+' : '−') + fmt(Math.abs(n.p)) + '만원</b></div>' +
      '<div class="brow total"><span>합계</span><b>' + fmt(n.need) + '만원</b></div>' +
      '<div class="brow"><span>참고 · 매매가 (분양가+옵션+확장+P)</span><b>' + fmt(n.sale) + '만원</b></div>' +
      '<div class="brow"><span>참고 · 중도금 규모 (분양가의 60%)</span><b>' + fmt(n.midloan) + '만원</b></div>' +
      '<div class="formula">계산식: 필요금액 = ' + pctLbl + '×분양가 + 20%×(유상옵션+발코니확장) + P. 실제 명의변경 조건은 잔여 중도금 납부 상태·중도금대출 승계 가능 여부·옵션 계약 내용에 따라 달라질 수 있습니다.</div>' +
      '</div>';
  }
  function rentNumbers() {
    var price = Number(state.rent.price) || 0, dep = Number(state.rent.dep) || 0;
    var reserve = price - dep;
    // 1단지 84A 예시(확정가 757,029,000원) 납부 비율
    var sh = { sign: 0.01321, m1: 0.03963, mid: 0.33024, move: 0.37740, yearly: 0.03488, y10: 0.10000 };
    return {
      price: price, dep: dep, reserve: reserve,
      sign: price * sh.sign, m1: price * sh.m1, mid: price * sh.mid, move: price * sh.move,
      yearly: price * sh.yearly, y10: price * sh.y10
    };
  }
  function rentResultHTML() {
    var r = rentNumbers();
    if (!r.price) return '<div class="result"><div class="r-lbl">납부 구성 미리보기</div><div class="r-big">—</div><div class="r-sub">확정 분양가를 입력하면 계산됩니다.</div></div>';
    if (r.reserve < 0) return '<div class="result"><div class="r-lbl">납부 구성 미리보기</div><div class="r-sub" style="color:#8A3A30;font-size:13px;margin-top:4px">임대보증금이 확정 분양가보다 큽니다. 금액을 다시 확인해 주세요.</div></div>';
    return '<div class="result">' +
      '<div class="r-lbl">매매예약금 (확정 분양가 − 임대보증금)</div>' +
      '<div class="r-big">' + fmt(r.reserve) + '<small>만원</small></div>' +
      '<div class="r-sub">' + wonMan(r.reserve) + ' · 임대보증금 ' + fmt(r.dep) + '만원</div>' +
      '<div class="brow"><span>계약금 (예시 비율 약 1.3%)</span><b>' + fmt(r.sign) + '만원</b></div>' +
      '<div class="brow"><span>계약 후 1개월 (약 4.0%)</span><b>' + fmt(r.m1) + '만원</b></div>' +
      '<div class="brow"><span>입주 전 중도금 (약 33.0%)</span><b>' + fmt(r.mid) + '만원</b></div>' +
      '<div class="brow"><span>입주 시 (약 37.7%)</span><b>' + fmt(r.move) + '만원</b></div>' +
      '<div class="brow"><span>입주 후 1~4년 (매년 약 3.5%)</span><b>' + fmt(r.yearly) + '만원 × 4회</b></div>' +
      '<div class="brow total"><span>10년 후 (약 10%)</span><b>' + fmt(r.y10) + '만원</b></div>' +
      '<div class="formula">1단지 84A 11~15층 예시(확정가 7억 5,702.9만원 · 임대보증금 5억원 · 매매예약금 2억 5,702.9만원)의 납부 비율을 단순 적용한 참고값입니다. 실제 납부 일정·비율·금액은 계약 조건에 따라 달라집니다.</div>' +
      '</div>';
  }
  function acqCalc(v) {
    if (!v || v <= 0) return null;
    var rate;
    if (v <= 60000) rate = 0.01;
    else if (v <= 90000) rate = (v / 30000 * 2 - 3) / 100;
    else rate = 0.03;
    var tax = v * rate, edu = tax * 0.10;
    return { rate: rate, tax: tax, edu: edu, total: tax + edu };
  }
  function feeRate(v) {
    if (v < 5000) return 0.006; if (v < 20000) return 0.005; if (v < 90000) return 0.004; if (v < 120000) return 0.005; if (v < 150000) return 0.006; return 0.007;
  }
  function taxResultHTML() {
    var v = Number(state.tax.acq) || 0;
    var a = acqCalc(v);
    if (!a) return '<div class="result"><div class="r-lbl">취득세 추정 (1주택 기준)</div><div class="r-big">—</div><div class="r-sub">취득가액을 입력하면 추정해 드립니다.</div></div>';
    return '<div class="result"><div class="r-lbl">취득세 추정 (1주택 기준 · 참고)</div>' +
      '<div class="r-big">' + fmt(a.total) + '<small>만원</small></div><div class="r-sub">' + wonMan(a.total) + ' · 적용세율 ' + (a.rate * 100).toFixed(2).replace(/\.?0+$/, '') + '%</div>' +
      '<div class="brow"><span>취득세</span><b>' + fmt(a.tax) + '만원</b></div>' +
      '<div class="brow"><span>지방교육세 (취득세의 10%)</span><b>' + fmt(a.edu) + '만원</b></div>' +
      '<div class="brow total"><span>합계 (참고)</span><b>' + fmt(a.total) + '만원</b></div>' +
      '<div class="formula">6억 이하 1% · 6~9억 구간식(1~3%) · 9억 초과 3%의 1주택 기준에 지방교육세만 반영한 단순 추정입니다. 다주택·법인·조정대상지역은 8% 등 중과가 적용될 수 있고, 분양권 취득세는 취득가액(분양가+프리미엄 등)·취득 시점과 옵션·발코니확장비 과세 여부에 따라 달라집니다. 정확한 금액은 세무 전문가·과세관청에 확인하세요.</div></div>';
  }
  function feeResultHTML() {
    var v = Number(state.tax.fee) || 0;
    if (!v) return '<div class="result"><div class="r-lbl">중개보수 상한 (참고)</div><div class="r-big">—</div><div class="r-sub">거래금액을 입력하면 상한 요율로 계산합니다.</div></div>';
    var r = feeRate(v), fee = v * r, vat = fee * 0.1;
    return '<div class="result"><div class="r-lbl">주택 매매 중개보수 상한 (참고)</div>' +
      '<div class="r-big">' + fmt(fee) + '<small>만원</small></div><div class="r-sub">' + wonMan(fee) + ' · 상한요율 ' + (r * 100).toFixed(1) + '% · 부가세 별도</div>' +
      '<div class="brow"><span>중개보수 상한</span><b>' + fmt(fee) + '만원</b></div>' +
      '<div class="brow"><span>부가가치세 (10%)</span><b>' + fmt(vat) + '만원</b></div>' +
      '<div class="brow total"><span>합계 (참고)</span><b>' + fmt(fee + vat) + '만원</b></div>' +
      '<div class="formula">2021.10 개정 주택 매매 중개보수 상한요율(5천만 미만 0.6% · 5천만~2억 0.5% · 2억~9억 0.4% · 9억~12억 0.5% · 12억~15억 0.6% · 15억 이상 0.7%) 기준이며, 실제 보수는 협의에 따릅니다.</div></div>';
  }
  function typeOptions(d, sel) {
    var tc = D.danji[d].type_counts;
    return Object.keys(tc).map(function (t) {
      var a = D.typeArea[t] ? ' (' + D.typeArea[t].area + '㎡)' : '';
      return '<option value="' + t + '"' + (t === sel ? ' selected' : '') + '>' + t + a + '</option>';
    }).join('');
  }
  function renderRentHero() {
    return '<section class="rent-hero">' +
      '<div class="hero-eyebrow">민간임대 · 10년 확정가 매매예약</div>' +
      '<h3 style="margin-top:6px">10년 전세처럼 거주하고,<br>확정된 가격으로 내 집 마련</h3>' +
      '<p>임대보증금을 내고 10년간 인상 없이 거주한 뒤, 미리 정한 확정 분양가로 매매예약을 완성하는 구조입니다. 납부 일정과 확정가를 계약 전에 반드시 계약서로 확인하세요.</p>' +
      '<div class="rent-facts"><div><b>전세 10년</b><span>보증금 인상 없음(예시 기준)</span></div><div><b>입주 시 취득세 X</b><span>매매예약 완성 전</span></div><div><b>10년간 주택 수 미포함</b><span>안내 자료 기준</span></div><div><b>10년 후 확정가</b><span>우선 매매예약</span></div></div>' +
      '</section>';
  }
  function renderRentExample() {
    return '<section class="card" style="margin-top:10px">' +
      '<div class="calc-head"><div><h3>예시 · 1단지 84A (11~15층)</h3><div class="tiny">확정 분양가 7억 5,702.9만원 기준 (발코니확장·유상옵션 1,500만원 상당 무상 포함)</div></div><span class="badge gold">공시 예시</span></div>' +
      '<div class="table-scroll"><table class="rt"><thead><tr><th>구분</th><th>총금액</th><th>계약금</th><th>1개월 후</th><th>중도금</th><th>입주 시</th><th>1~4년 후</th><th>10년 후</th></tr></thead><tbody>' +
      '<tr><td>임대보증금</td><td>50,000만</td><td>500만</td><td>2,000만</td><td>25,000만</td><td>22,500만</td><td>—</td><td>—</td></tr>' +
      '<tr><td>매매예약금</td><td>25,703만</td><td>500만</td><td>1,000만</td><td>6,070만</td><td>2,641만</td><td>2,641만</td><td>7,570만</td></tr>' +
      '<tr class="sum"><td>합계</td><td>75,703만</td><td>1,000만</td><td>3,000만</td><td>25,000만</td><td>28,570만</td><td>2,641만</td><td>7,570만</td></tr>' +
      '</tbody></table></div>' +
      '<div class="note">단위: 만원(원 단위 반올림). 위 표는 공시 예시를 정리한 것이며, 타입·층·계약 시점에 따라 확정가·보증금·납부 일정이 달라집니다. 계약 전 실제 계약서 조건을 확인하세요.</div>' +
      '</section>';
  }
  function renderCost() {
    var rentMode = state.mode === 'rent';
    var c = defaultCost();
    var html = '';

    var bunyangBlock =
      '<section class="card" id="calc-bunyang">' +
      '<div class="calc-head"><div><h3>분양권 명의변경 필요금액 계산기</h3><div class="tiny">1·2단지 5% · 3·5단지 10% + 옵션·확장 20% + 프리미엄 P</div></div><span class="badge">분양</span></div>' +
      '<div class="calc-form">' +
      '<div class="field"><label for="cD">단지</label><select id="cD">' + ['1', '2', '3', '5'].map(function (k) { return '<option value="' + k + '"' + (c.d === k ? ' selected' : '') + '>' + D.danji[k].name + ' (' + ((k === '1' || k === '2') ? '5%' : '10%') + ')</option>'; }).join('') + '</select></div>' +
      '<div class="field"><label for="cT">타입 (발코니확장비 자동)</label><select id="cT">' + typeOptions(c.d, c.type) + '</select></div>' +
      '<div class="field full"><label for="cP">분양가 (계약서상)</label><div class="input-unit"><input id="cP" type="text" inputmode="numeric" placeholder="예: 74095" value="' + esc(c.price) + '"><span>만원</span></div><div class="hint" id="cP_hint">' + (c.price ? wonMan(Number(c.price)) : '분양가를 입력하면 아래에서 바로 계산됩니다.') + '</div></div>' +
      '<div class="field"><label for="cO">유상옵션 합계</label><div class="input-unit"><input id="cO" type="text" inputmode="numeric" placeholder="예: 956" value="' + esc(c.opt) + '"><span>만원</span></div></div>' +
      '<div class="field"><label for="cB">발코니 확장비</label><div class="input-unit"><input id="cB" type="text" inputmode="numeric" placeholder="타입 선택 시 자동" value="' + esc(c.balc) + '"><span>만원</span></div></div>' +
      '<div class="field full"><label for="cPre">프리미엄 P</label><div class="input-unit"><input id="cPre" type="text" inputmode="numeric" placeholder="마이너스도 입력 (예: -2000)" value="' + esc(c.p) + '"><span>만원</span></div><div class="hint">매도자에게 지급하는 프리미엄. 마이너스(−)도 입력할 수 있습니다.</div></div>' +
      '</div><div id="costResult">' + costResultHTML() + '</div>' +
      '</section>';

    var rentBlock =
      renderRentHero() +
      '<section class="card" style="margin-top:10px" id="calc-rent">' +
      '<div class="calc-head"><div><h3>민간임대 납부구조 계산기</h3><div class="tiny">확정 분양가와 임대보증금을 넣어 보세요</div></div><span class="badge rent">민간임대</span></div>' +
      '<div class="mini-calc">' +
      '<div class="field"><label for="rP">확정 분양가</label><div class="input-unit"><input id="rP" type="text" inputmode="numeric" placeholder="예: 76439" value="' + esc(state.rent.price) + '"><span>만원</span></div></div>' +
      '<div class="field"><label for="rD">임대보증금</label><div class="input-unit"><input id="rD" type="text" inputmode="numeric" placeholder="예: 50000" value="' + esc(state.rent.dep) + '"><span>만원</span></div></div>' +
      '</div><div id="rentResult">' + rentResultHTML() + '</div>' +
      '</section>' + renderRentExample();

    if (rentMode) {
      html += rentBlock;
      html += '<div class="sec-h"><h2>분양 계산기</h2><small>분양권 기준</small></div>' + bunyangBlock;
    } else {
      html += bunyangBlock;
      html += '<div class="sec-h"><h2>민간임대</h2><small>상단에서 민간임대로 전환하면 자세히</small></div>' +
        '<button type="button" class="install" data-act="mode-rent" style="width:100%;text-align:left"><span class="i-ic">' + IC.bank + '</span><span class="i-tx"><b>10년 확정가 매매예약 안내·계산기</b><span>민간임대 납부구조와 예시를 확인하세요</span></span><span class="btn sm gold">보기</span></button>';
    }

    // 중도금대출
    html += '<div class="sec-h" id="loan"><h2>중도금대출 (MG새마을금고)</h2><small>1·2단지 / 3·5단지</small></div>' +
      '<div class="loan-grid">' +
      '<div class="loan"><div class="l-top"><b>1·2단지 (1차)</b><span class="badge">MG새마을금고</span></div><div class="rate"><small>금리</small>' + loanRate('12') + '</div>' +
      '<ul><li><b>분양가의 60%</b> 범위 · 계약금 10% 완납 후 신청 (입주자모집공고)</li><li><b>이자후불제</b> · 입주지정기간 최초일 전까지 시행위탁사 부담(공고 기준)</li><li><b>HUG 100% 보증</b> · 보증료 연 0.13%</li><li><b>1인 1개 호 이내</b> · 법인 불가</li><li><b>타행 대환 수수료 1.0%</b></li></ul></div>' +
      '<div class="loan"><div class="l-top"><b>3·5단지 (2차)</b><span class="badge">MG새마을금고</span></div><div class="rate"><small>금리</small>' + loanRate('35') + '</div>' +
      '<ul><li><b>분양가의 60%</b> 범위 · 계약금 10% 완납 후 신청 (입주자모집공고)</li><li><b>이자후불제</b> · 입주지정기간 최초일 전까지 시행위탁사 부담(공고 기준)</li><li><b>HUG 100% 보증</b> · 보증료 연 0.13%</li><li><b>1인 1개 호 이내</b> · 법인 불가</li><li><b>타행 대환 수수료 1.3%</b></li></ul></div>' +
      '</div>' +
      '<div class="lump"><span>내 중도금 대출 규모 (분양가의 60%)</span><b id="loanLump">' + (Number(c.price) ? fmt(Number(c.price) * 0.6) + '만원' : '계산기에서 분양가를 입력하세요') + '</b></div>' +
      '<div class="note">금리·보증료·수수료는 MG새마을금고 중도금대출 안내문(1·2단지 / 3·5단지) 기준 공시값이며, 신잔액 COFIX 6개월은 매월 변동됩니다. 개인 신용·심사·정부정책에 따라 조건이 달라질 수 있으니 실행 전 금융기관과 도담 상담으로 확인하세요.</div>';

    // 취득세 · 중개보수
    html += '<div class="sec-h"><h2>취득세·중개보수 간단 계산</h2><small>참고용 추정</small></div>' +
      '<section class="card">' +
      '<div class="mini-calc">' +
      '<div class="field"><label for="tA">취득가액 (분양가+프리미엄 등)</label><div class="input-unit"><input id="tA" type="text" inputmode="numeric" placeholder="예: 79000" value="' + esc(state.tax.acq) + '"><span>만원</span></div></div>' +
      '<div class="field"><label for="tF">매매(거래)금액</label><div class="input-unit"><input id="tF" type="text" inputmode="numeric" placeholder="예: 79000" value="' + esc(state.tax.fee) + '"><span>만원</span></div></div>' +
      '</div>' +
      '<div id="taxResult" style="margin-top:2px">' + taxResultHTML() + '</div>' +
      '<div id="feeResult" style="margin-top:-10px">' + feeResultHTML().replace('class="result"', 'class="result" style="margin-top:10px"') + '</div>' +
      '</section>';

    html += '<div class="note" style="margin-bottom:8px">모든 금액은 입력하신 값으로 계산한 <b>참고용 추정치</b>입니다. 실제 계약·납부·과세는 계약서, 사업주체·금융기관·과세관청 안내를 기준으로 확인하세요.</div>';
    return html;
  }

  function bindCost() {
    var c = defaultCost();
    function updateCost() {
      var res = document.getElementById('costResult'); if (res) res.innerHTML = costResultHTML();
      var lump = document.getElementById('loanLump'); if (lump) lump.textContent = Number(c.price) ? fmt(Number(c.price) * 0.6) + '만원' : '계산기에서 분양가를 입력하세요';
      var hint = document.getElementById('cP_hint'); if (hint) hint.textContent = Number(c.price) ? wonMan(Number(c.price)) : '분양가를 입력하면 아래에서 바로 계산됩니다.';
    }
    var cD = document.getElementById('cD');
    if (cD) cD.addEventListener('change', function () {
      c.d = cD.value;
      var tc = D.danji[c.d].type_counts;
      if (!tc[c.type]) c.type = Object.keys(tc)[0];
      c.balc = (D.balcony[c.d] && D.balcony[c.d][c.type] != null) ? String(D.balcony[c.d][c.type]) : '';
      render();
    });
    var cT = document.getElementById('cT');
    if (cT) cT.addEventListener('change', function () {
      c.type = cT.value;
      c.balc = (D.balcony[c.d] && D.balcony[c.d][c.type] != null) ? String(D.balcony[c.d][c.type]) : '';
      var cb = document.getElementById('cB'); if (cb) cb.value = c.balc;
      updateCost();
    });
    function bindNum(id, key, allowNeg) {
      var el = document.getElementById(id); if (!el) return;
      el.addEventListener('input', function () {
        var raw = digitsOnly(el.value, allowNeg);
        if (el.value !== raw) el.value = raw;
        c[key] = raw; updateCost();
      });
    }
    bindNum('cP', 'price', false); bindNum('cO', 'opt', false); bindNum('cB', 'balc', false); bindNum('cPre', 'p', true);

    // 민간임대 계산기
    var rP = document.getElementById('rP'), rD = document.getElementById('rD');
    function updateRent() {
      var el = document.getElementById('rentResult'); if (el) el.innerHTML = rentResultHTML();
    }
    if (rP) rP.addEventListener('input', function () { var v = digitsOnly(rP.value, false); if (rP.value !== v) rP.value = v; state.rent.price = v; updateRent(); });
    if (rD) rD.addEventListener('input', function () { var v = digitsOnly(rD.value, false); if (rD.value !== v) rD.value = v; state.rent.dep = v; updateRent(); });

    // 취득세·중개보수
    var tA = document.getElementById('tA'), tF = document.getElementById('tF');
    if (tA) tA.addEventListener('input', function () { var v = digitsOnly(tA.value, false); if (tA.value !== v) tA.value = v; state.tax.acq = v; var el = document.getElementById('taxResult'); if (el) el.innerHTML = taxResultHTML(); });
    if (tF) tF.addEventListener('input', function () { var v = digitsOnly(tF.value, false); if (tF.value !== v) tF.value = v; state.tax.fee = v; var el = document.getElementById('feeResult'); if (el) el.innerHTML = feeResultHTML(); });
  }

  /* ───────── 입주·시세 ───────── */
  var CHECKLIST = [
    { id: 'c1', t: '입주예정월·실입주일 안내 확인', n: '입주 3개월 전 입주예정월, 2개월 전 실입주일을 사업주체가 통보합니다.' },
    { id: 'c2', t: '입주자 사전방문(사전점검) 일정 확인', n: '입주 약 60일 전 통보. 도장·도배·가구·타일·주방·위생기구 상태를 확인합니다.' },
    { id: 'c3', t: '사전점검 하자 접수', n: '발견한 하자는 현장에서 접수하고 사진을 남겨 두세요.' },
    { id: 'c4', t: '잔금·대출 조건 점검', n: '중도금 대출 상환(승계·대환·잔금대출) 조건과 잔금 납부일을 금융기관에 확인합니다.' },
    { id: 'c5', t: '중도금 이자·잔여 대출 정산 확인', n: '이자후불제: 입주지정기간 최초일 전까지 시행위탁사 부담(공고 기준), 이후 이자는 입주자 부담.' },
    { id: 'c6', t: '잔금 납부', n: '계약금 10%·중도금 60% 납부 후 잔금 30%를 지정 계좌·지정일에 납부합니다.' },
    { id: 'c7', t: '소유권이전 등기 (법무사)', n: '잔금일 법무사가 등기·정산 서류를 처리합니다. 필요 서류와 비용을 미리 확인하세요.' },
    { id: 'c8', t: '실거래 신고필증 확인', n: '실거래 신고필증은 법무사가 잔금일에 전달·확인해 줍니다.' },
    { id: 'c9', t: '입주지정기간 내 입주·관리비 정산', n: '입주지정기간 종료 후에는 미입주여도 관리비·제세공과금이 발생할 수 있습니다.' },
    { id: 'c10', t: '전입신고', n: '입주 후 전입신고. 전세·임대차가 있으면 확정일자까지 챙기세요.' }
  ];
  function ddayInfo(ym) {
    var today = new Date(); today.setHours(0, 0, 0, 0);
    var parts = ym.split('-');
    var target = new Date(Number(parts[0]), Number(parts[1]) - 1, 1);
    var days = Math.ceil((target - today) / 86400000);
    return { days: days, target: target, label: parts[0] + '년 ' + Number(parts[1]) + '월' };
  }
  function addMonths(ym, delta) {
    var p = ym.split('-'); var dt = new Date(Number(p[0]), Number(p[1]) - 1 + delta, 1);
    return dt.getFullYear() + '년 ' + (dt.getMonth() + 1) + '월';
  }
  function renderMove() {
    var sel = state.moveDanji || (state.home ? String(state.home.dong)[0] : '1');
    if (!D.danji[sel]) sel = '1';
    state.moveDanji = sel;
    var dj = D.danji[sel];
    var dd = ddayInfo(dj.move_in_ym);
    var m3 = addMonths(dj.move_in_ym, -3);
    var html = '';
    html += '<div class="dday">' +
      '<div class="dd-top"><span>입주 D-day (예정 기준)</span><span class="badge gold">' + dj.name + '</span></div>' +
      '<div class="chips" style="margin-top:8px">' + ['1', '2', '3', '5'].map(function (k) {
        return '<button type="button" data-moved="' + k + '" class="' + (k === sel ? 'on' : '') + '" style="' + (k === sel ? 'background:#F6F5F0;color:#184231;border-color:#F6F5F0' : 'background:rgba(246,245,240,.08);border-color:rgba(246,245,240,.18);color:rgba(246,245,240,.85)') + '">' + D.danji[k].name + '</button>';
      }).join('') + '</div>' +
      '<div class="dd-main"><div class="dd-big">' + (dd.days >= 0 ? 'D-' + dd.days : 'D+' + Math.abs(dd.days)) + '</div>' +
      '<div class="dd-tx"><b>' + dj.name + ' · ' + dj.move_in + '</b><span>사업주체 공고 기준 · 정확한 입주일은 추후 통보</span></div></div>' +
      '<div class="dd-steps">' +
      '<div><span>입주 3개월 전</span><b>' + m3 + ' 무렵<br>입주예정월 통보</b></div>' +
      '<div><span>입주 약 60일 전</span><b>사전방문 일정 통보<br>사전점검(하자 접수)</b></div>' +
      '<div><span>입주 지정기간</span><b>잔금 납부<br>등기·전입신고</b></div>' +
      '</div></div>';

    // checklist
    var done = 0; CHECKLIST.forEach(function (c) { if (state.check[c.id]) done++; });
    var pct = Math.round(done / CHECKLIST.length * 100);
    html += '<div class="sec-h" id="checklist"><h2>사전점검 ~ 입주 체크리스트</h2><button type="button" class="btn sm ghost" id="checkReset">초기화</button></div>' +
      '<section class="card"><div class="check-top"><b id="checkPct">' + done + ' / ' + CHECKLIST.length + ' 완료 · ' + pct + '%</b><span class="tiny">체크 상태는 이 기기에 저장</span></div>' +
      '<div class="progress"><i id="checkBar" style="width:' + pct + '%"></i></div>' +
      '<div class="clist">' + CHECKLIST.map(function (c) {
        return '<label class="citem"><input type="checkbox" data-check="' + c.id + '"' + (state.check[c.id] ? ' checked' : '') + '><span class="box"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#F6F5F0" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>' +
          '<span class="c-tx"><b>' + c.t + '</b><span>' + c.n + '</span></span></label>';
      }).join('') + '</div>' +
      '<div class="note">입주 절차는 입주자모집공고와 사업주체 안내를 기준으로 한 일반 순서입니다. 단지·계약 조건(분양권·민간임대 등)에 따라 순서와 준비물이 달라질 수 있습니다.</div></section>';

    // 실거래
    html += '<div class="sec-h" id="trades"><h2>분양권 실거래 요약</h2><small>국토교통부 · ' + esc(D.tradePeriod.from.slice(5).replace('-', '.')) + '~' + esc(D.tradePeriod.to.slice(5).replace('-', '.')) + '</small></div>';
    html += '<div class="sum-grid">';
    D.tradeSummary.forEach(function (s) {
      html += '<div class="sum-card"><div class="s-d"><b>' + s.d + '단지 · ' + s.area + '</b><span class="badge line">' + s.count + '건</span></div>' +
        '<div class="s-a">평균 ' + wonMan(s.avg) + '</div><div class="s-r">최저 ' + wonMan(s.min) + ' ~ 최고 ' + wonMan(s.max) + '</div></div>';
    });
    html += '</div>';
    html += '<section class="card" style="margin-top:10px"><div class="calc-head"><h3>최근 실거래 (최신순)</h3><span class="badge line">동·호수 없음</span></div><div class="tlist">';
    D.trades.slice(0, 10).forEach(function (t) {
      var md = t.date.slice(5).replace('-', '.');
      html += '<div class="titem"><span class="t-d">' + md + '</span><div class="t-m"><b>' + t.d + '단지 · ' + (t.area < 90 ? '84㎡' : t.area < 110 ? '101㎡' : t.area.toFixed(0) + '㎡') + ' · ' + esc(t.floor) + '층</b><span>' + esc(t.deal) + ' · ' + t.area.toFixed(2) + '㎡</span></div><span class="t-a">' + wonMan(t.amount) + '</span></div>';
    });
    html += '</div><div class="note">국토교통부 실거래가 공개자료(분양권) 기준 · 취소 거래 제외 · ' + D.trades.length + '건 중 최근 10건 표시 · 금액은 만원 단위로 반올림했을 수 있습니다. 실거래가는 계약 조건·층·향에 따라 차이가 있습니다.</div></section>';

    // 학군
    html += '<div class="sec-h"><h2>학군 (예정)</h2><small>교육지원청 고시·배정 기준</small></div>' +
      '<section class="card"><ul class="info-list">' +
      '<li><b>신설 예정 초·중학교(가칭 학하2초·학하중)</b> — 단지 인근 학교 신설 계획은 교육부 재정투자심사 결과와 학교 설립 정책·교육 여건에 따라 변경·취소될 수 있고, 입주일과 개교 시기는 다를 수 있습니다. (입주자모집공고 기준)</li>' +
      '<li><b>기존 학교</b> — 복용초·유성중 등 인근 학교가 있습니다. (분양 홍보물 표기)</li>' +
      '<li><b>배정 학교는 입주 시 대전광역시교육청의 고시·배정 결과에 따라 결정됩니다.</b> 본 안내는 취학을 보장하지 않습니다.</li>' +
      '</ul><div class="note">학교 배정·개교 시기는 확정된 사실이 아니므로, 이사·계약 전 대전광역시교육청과 사업주체 공식 안내를 반드시 확인하세요.</div></section>';

    // 커뮤니티
    html += '<div class="sec-h"><h2>커뮤니티</h2><button type="button" class="btn sm soft" data-act="go-community">배치도 보기</button></div>' +
      '<section class="card"><div class="info-sub">1·2단지 CLUB HILLS</div><ul class="info-list">' +
      '<li>수영장(실내), 사우나(남·여), 피트니스, GX룸, 골프연습장, 스크린골프</li>' +
      '<li>작은도서관, H with Pet(반려견), 힐스 라운지, H Forest 힐링정원</li>' +
      '<li>2단지: 프라이빗 시네마, 게스트하우스, 다함께돌봄센터·키즈클럽, 커뮤니티 카페·독서실</li>' +
      '</ul><div class="info-sub">3·5단지 CLUB HILLS</div><ul class="info-list">' +
      '<li>3단지: 수영장, 사우나, 피트니스, 골프연습장, 스크린골프, 작은도서관, 프라이빗 시네마, H with Pet, WORK LOUNGE, 힐스 라운지, 게스트하우스, 키즈스테이션, 다함께돌봄센터, H Forest</li>' +
      '<li>5단지: 작은도서관, 피트니스, 사우나, 스크린골프, 생활지원센터, H with Pet, 힐스 라운지, 게스트하우스, 골든라운지</li>' +
      '</ul><div class="note">커뮤니티 시설은 분양 홍보물 기준이며, 실제 운영·입주민 전용 여부·이용료는 입주 후 관리단 결정에 따라 달라질 수 있습니다.</div></section>';

    // 교통
    html += '<div class="sec-h"><h2>교통·입지</h2></div>' +
      '<section class="card"><ul class="info-list">' +
      '<li><b>도시철도</b> — 1호선 반석역·유성온천역 인근, 도시철도 2호선(트램) 예정</li>' +
      '<li><b>도로</b> — 도안대로·유성대로·동서대로, 호남고속도로·유성IC·북대전IC</li>' +
      '<li><b>생활 인프라</b> — 서남부종합스포츠타운(예정), 유성구청·유성 복합터미널 등 유성 중심생활권</li>' +
      '</ul><div class="note">개발 계획(트램·스포츠타운 등)은 예정 사항이며 관계기관의 발표·일정에 따라 변경될 수 있습니다. 위치도는 개략도이므로 실제 거리·소요시간과 다를 수 있습니다.</div></section>';
    return html;
  }
  function bindMove() {
    view.querySelectorAll('[data-moved]').forEach(function (b) {
      b.addEventListener('click', function () { state.moveDanji = b.dataset.moved; render(); });
    });
    view.querySelectorAll('[data-check]').forEach(function (cb) {
      cb.addEventListener('change', function () {
        if (cb.checked) state.check[cb.dataset.check] = true; else delete state.check[cb.dataset.check];
        save(LS.check, state.check);
        var done = 0; CHECKLIST.forEach(function (c) { if (state.check[c.id]) done++; });
        var pct = Math.round(done / CHECKLIST.length * 100);
        var p = document.getElementById('checkPct'); if (p) p.textContent = done + ' / ' + CHECKLIST.length + ' 완료 · ' + pct + '%';
        var bar = document.getElementById('checkBar'); if (bar) bar.style.width = pct + '%';
      });
    });
    var reset = document.getElementById('checkReset');
    if (reset) reset.addEventListener('click', function () {
      state.check = {}; save(LS.check, {}); render(); toast('체크리스트를 초기화했습니다');
    });
  }

  /* ───────── 상담·접수 ───────── */
  function smokeAlertText() {
    var c = state.contact;
    return '[도담 리버파크 · 매물 알림 신청]\n단지: ' + c.alertD + '단지\n타입: ' + c.alertType + '\n거래: ' + c.alertKind + '\n매물이 나오면 연락 주세요.';
  }
  function listText() {
    var c = state.contact;
    var dongho = (c.listDong || c.listHo) ? (' ' + (c.listDong ? c.listDong + '동 ' : '') + (c.listHo ? c.listHo + '호' : '')).trim() : ' 미기재';
    return '[도담 리버파크 · 내놓기 접수]\n구분: ' + c.listKind + '\n단지: ' + c.listD + '단지\n동·호수:' + dongho + '\n타입: ' + c.listType +
      '\n희망가: ' + (c.listPrice ? wonMan(Number(c.listPrice)) : '협의') + (c.listMemo ? '\n메모: ' + c.listMemo : '');
  }
  function renderContact() {
    var c = state.contact;
    var types1 = Object.keys(D.danji['1'].type_counts).map(function (t) { return '<option' + (t === c.alertType ? ' selected' : '') + '>' + t + '</option>'; }).join('');
    var types2 = Object.keys(D.danji['1'].type_counts).map(function (t) { return '<option' + (t === c.listType ? ' selected' : '') + '>' + t + '</option>'; }).join('');
    var html = '';
    html += '<section class="ceo-card">' +
      '<div class="ceo-photo"><img src="assets/ceo.webp" alt="도담공인중개사사무소 대표 남미애" loading="eager"><div class="ceo-cap"><b>남미애</b><span>도담공인중개사사무소 대표 · 등록번호 30200-2026-00060</span></div></div>' +
      '<div class="ceo-body"><p><b>안녕하세요, 도담공인중개사사무소 대표 남미애입니다.</b><br>힐스테이트 도안리버파크 1·2·3·5단지 분양권·매매·임대, 명의변경과 중도금 조건까지 직접 확인하고 안내해 드립니다. 궁금한 점이 있으면 언제든 편하게 연락 주세요.</p>' +
      '<div class="btn-row"><a class="btn gold" href="' + KAKAO + '" target="_blank" rel="noopener">' + IC.chat + ' 카카오톡 오픈채팅</a><a class="btn ghost" href="' + TEL_HREF + '">' + IC.phone + ' ' + TEL + '</a></div>' +
      '<div class="tiny" style="margin-top:9px">주소: 대전광역시 유성구 도안대로 311, 더샵 도안트위넌스 2단지 상가 104호</div></div>' +
      '</section>';

    // 매물 알림 신청
    html += '<div class="sec-h"><h2>매물 알림 신청</h2><small>원하는 단지·타입 매물 나오면 연락</small></div>' +
      '<section class="card form-card">' +
      '<div class="fc-title">' + IC.chat + ' 원하는 조건을 골라 주세요<small>문구 복사 → 카톡 전송</small></div>' +
      '<div class="calc-form">' +
      '<div class="field"><label for="aD">단지</label><select id="aD">' + ['1', '2', '3', '5'].map(function (k) { return '<option value="' + k + '"' + (c.alertD === k ? ' selected' : '') + '>' + k + '단지</option>'; }).join('') + '</select></div>' +
      '<div class="field"><label for="aT">타입</label><select id="aT">' + types1 + '</select></div>' +
      '<div class="field full"><label for="aK">거래 유형</label><select id="aK">' + ['매매', '전세', '월세', '민간임대'].map(function (k) { return '<option' + (c.alertKind === k ? ' selected' : '') + '>' + k + '</option>'; }).join('') + '</select></div>' +
      '</div>' +
      '<div class="btn-row"><button type="button" class="btn gold" data-act="alert-kakao">문구 복사 + 카톡 열기</button><button type="button" class="btn ghost" data-act="alert-sms">문자로 신청</button></div>' +
      '<div class="tiny" style="margin-top:8px">내 집·연락처 등 개인정보는 여기에 저장하지 않습니다. 카톡·문자로 보내주시면 도담에서 확인 후 연락드립니다.</div>' +
      '</section>';

    // 내놓기 접수
    html += '<div class="sec-h"><h2>내놓기 접수 (팔기 · 전세)</h2><small>매도·임대 의뢰</small></div>' +
      '<section class="card form-card">' +
      '<div class="fc-title">' + IC.home + ' 매물 정보를 적어 주세요<small>문구 복사 → 카톡/문자 전송</small></div>' +
      '<div class="calc-form">' +
      '<div class="field"><label for="lD">단지</label><select id="lD">' + ['1', '2', '3', '5'].map(function (k) { return '<option value="' + k + '"' + (c.listD === k ? ' selected' : '') + '>' + k + '단지</option>'; }).join('') + '</select></div>' +
      '<div class="field"><label for="lT">타입</label><select id="lT">' + types2 + '</select></div>' +
      '<div class="field"><label for="lDong">동 (선택)</label><input id="lDong" type="text" inputmode="numeric" maxlength="3" placeholder="예: 103" value="' + esc(c.listDong) + '"></div>' +
      '<div class="field"><label for="lHo">호수 (선택)</label><input id="lHo" type="text" inputmode="numeric" maxlength="4" placeholder="예: 1502" value="' + esc(c.listHo) + '"></div>' +
      '<div class="field"><label for="lK">거래 유형</label><select id="lK">' + ['매매', '전세', '월세', '민간임대'].map(function (k) { return '<option' + (c.listKind === k ? ' selected' : '') + '>' + k + '</option>'; }).join('') + '</select></div>' +
      '<div class="field"><label for="lP">희망가 (선택)</label><div class="input-unit"><input id="lP" type="text" inputmode="numeric" placeholder="예: 75000" value="' + esc(c.listPrice) + '"><span>만원</span></div></div>' +
      '<div class="field full"><label for="lM">메모 (선택)</label><textarea id="lM" placeholder="옵션·확장·입주 가능 시기 등" maxlength="200">' + esc(c.listMemo) + '</textarea></div>' +
      '</div>' +
      '<div class="btn-row"><button type="button" class="btn gold" data-act="list-kakao">문구 복사 + 카톡 열기</button><button type="button" class="btn ghost" data-act="list-sms">문자로 접수</button></div>' +
      '<div class="tiny" style="margin-top:8px">보내주신 내용은 도담부동산에서만 확인하며, 매도·임대 조건은 상담 후 확정됩니다.</div>' +
      '</section>';

    // 공인중개사법 표시 카드
    html += '<div class="sec-h"><h2>부동산 중개 안내</h2></div>' +
      '<section class="card"><ul class="info-list">' +
      '<li><b>상호</b> 도담공인중개사사무소 · <b>대표</b> 남미애</li>' +
      '<li><b>등록번호</b> 30200-2026-00060</li>' +
      '<li><b>소재지</b> 대전광역시 유성구 도안대로 311, 더샵 도안트위넌스 2단지 상가 104호</li>' +
      '<li><b>전화</b> <a href="' + TEL_HREF + '">042-543-1723</a> · <b>오픈카톡</b> <a href="' + KAKAO + '" target="_blank" rel="noopener">open.kakao.com/o/sXzVAy0b</a></li>' +
      '</ul><div class="note">본 앱은 정보 제공 목적의 참고 자료이며, 중개대상물 확인·설명서는 계약 전 반드시 서면으로 확인하세요. 표시된 분양가·실거래·대출·세금 정보는 공개 자료 기준으로 실제와 다를 수 있습니다.</div></section>';
    return html;
  }
  function bindContact() {
    var c = state.contact;
    function bindSel(id, key) { var el = document.getElementById(id); if (el) el.addEventListener('change', function () { c[key] = el.value; }); }
    bindSel('aD', 'alertD'); bindSel('aT', 'alertType'); bindSel('aK', 'alertKind');
    bindSel('lD', 'listD'); bindSel('lT', 'listType'); bindSel('lK', 'listKind');
    function bindTxt(id, key, numeric) {
      var el = document.getElementById(id); if (!el) return;
      el.addEventListener('input', function () {
        var v = numeric ? digitsOnly(el.value, false) : el.value;
        if (numeric && el.value !== v) el.value = v;
        c[key] = v;
      });
    }
    bindTxt('lDong', 'listDong', true); bindTxt('lHo', 'listHo', true); bindTxt('lP', 'listPrice', true); bindTxt('lM', 'listMemo', false);
  }

  function sendText(mode, text) {
    if (mode === 'kakao') {
      copyText(text).then(function () { toast('문구를 복사했어요. 카톡에 붙여넣어 보내주세요'); }).catch(function () { toast('문구를 복사하지 못했어요. 직접 적어 보내주세요'); });
      setTimeout(function () { window.open(KAKAO, '_blank', 'noopener'); }, 350);
    } else {
      window.location.href = 'sms:' + TEL + '?body=' + encodeURIComponent(text);
    }
  }

  /* ───────── 전역 클릭 위임 ───────── */
  view.addEventListener('click', function (e) {
    var t = e.target.closest('[data-open-img],[data-open-plan],[data-act],[data-dact]');
    if (!t) return;
    if (t.dataset.openImg) { openViewer(t.dataset.openImg, t.dataset.imTitle, t.dataset.imSub); return; }
    if (t.dataset.openPlan) { openViewer(t.dataset.openPlan, t.dataset.planTitle, t.dataset.planSub); return; }
    if (t.dataset.dact) {
      var k = t.dataset.d;
      if (t.dataset.dact === 'types') {
        var card = t.closest('.dcard'); if (card) card.classList.toggle('open');
      } else if (t.dataset.dact === 'layout') {
        state.layout.seg = 'units'; goTab('layout');
      }
      return;
    }
    var act = t.dataset.act;
    if (!act) return;
    if (act === 'clear-home') { state.home = null; save(LS.home, null); render(); return; }
    if (act === 'go-layout') { state.layout.seg = state.layout.seg || 'site'; goTab('layout'); return; }
    if (act === 'go-community') { state.layout.seg = 'extra'; goTab('layout'); return; }
    if (act === 'go-cost') { if (state.mode !== 'bunyang') { state.mode = 'bunyang'; save(LS.mode, 'bunyang'); } goTab('cost'); return; }
    if (act === 'go-cost-rent') { goTab('cost'); return; }
    if (act === 'mode-rent') { state.mode = 'rent'; save(LS.mode, 'rent'); goTab('cost'); return; }
    if (act === 'go-loan') { goTab('cost', { to: 'loan' }); return; }
    if (act === 'go-trades') { goTab('move', { to: 'trades' }); return; }
    if (act === 'go-check') { goTab('move', { to: 'checklist' }); return; }
    if (act === 'alert-kakao') { sendText('kakao', smokeAlertText()); return; }
    if (act === 'alert-sms') { sendText('sms', smokeAlertText()); return; }
    if (act === 'list-kakao') { sendText('kakao', listText()); return; }
    if (act === 'list-sms') { sendText('sms', listText()); return; }
  });

  /* ───────── 렌더 ───────── */
  function render() {
    syncHeader();
    var html = '';
    if (state.tab === 'home') { html = renderHome(); view.innerHTML = html; bindHome(); }
    else if (state.tab === 'layout') { view.innerHTML = renderLayout(); bindLayout(); }
    else if (state.tab === 'cost') { view.innerHTML = renderCost(); bindCost(); }
    else if (state.tab === 'move') { view.innerHTML = renderMove(); bindMove(); }
    else if (state.tab === 'contact') { view.innerHTML = renderContact(); bindContact(); }
    validateMarks();
  }
  // matchMedia 없이 일부러 빈 함수(확장 여지)
  function validateMarks() {}

  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault(); state.deferredPrompt = e;
    if (state.tab === 'home') render();
  });
  window.addEventListener('appinstalled', function () { state.installDismissed = true; save(LS.install, true); });

  // 초기 탭
  var hash = (location.hash || '').replace('#', '');
  var savedTab = load(LS.tab, '');
  if (['home', 'layout', 'cost', 'move', 'contact'].indexOf(hash) >= 0) state.tab = hash;
  else if (['home', 'layout', 'cost', 'move', 'contact'].indexOf(savedTab) >= 0) state.tab = savedTab;
  if (state.tab === 'home' && state.home && !state.moveDanji) state.moveDanji = String(state.home.dong)[0];
  render();

  // 서비스워커 등록 (PWA 오프라인 캐시)
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }
})();
