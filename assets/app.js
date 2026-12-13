/* 廣慈宮線上登記（一份程式，各活動用自己的 config.js：window.EVENT）
 * 畫面：首頁 → 填寫（家人卡、毛孩卡）→ 聯絡人 → 確認 → 送出 → 序號；另有查詢頁。
 * 不收錢、不存任何資料在網頁上；送出的資料只到 Google 後台（EVENT.api）。 */
(function () {
'use strict';
var E = window.EVENT, T = window.LUNAR_T;
var Q = new URLSearchParams(location.search);
var TEST = !!Q.get('test'), TEST_KEY = Q.get('test') || '';   // 內部試用：網址 ?test=測試碼（後台會核對）
var ROC_NOW = new Date().getFullYear() - 1911;
var ZOD = '鼠牛虎兔龍蛇馬羊猴雞狗豬';
var MON = ['正','二','三','四','五','六','七','八','九','十','十一','十二'];
var DAYS = ['初一','初二','初三','初四','初五','初六','初七','初八','初九','初十','十一','十二','十三','十四','十五','十六','十七','十八','十九','二十','廿一','廿二','廿三','廿四','廿五','廿六','廿七','廿八','廿九','三十'];
var HOURS = [['子','23～1 點'],['丑','1～3 點'],['寅','3～5 點'],['卯','5～7 點'],['辰','7～9 點'],['巳','9～11 點'],['午','11～13 點'],['未','13～15 點'],['申','15～17 點'],['酉','17～19 點'],['戌','19～21 點'],['亥','21～23 點']];
var SPECIES = ['狗','貓','兔','鳥','其他'];
var MAX_PEOPLE = 20;

/* ---------- 農曆 ---------- */
function rec(y) { var i = (y - 1911) * 11, c = T.substr(i, 11); return { ny: +c.substr(0, 6), leap: parseInt(c.charAt(6), 16), bm: parseInt(c.substr(7, 4), 16) }; }
function ordinal(y, m, d) { return Math.round(Date.UTC(y, m - 1, d) / 86400000) + 719163; }
function s2l(y, m, d) {
  var o = ordinal(y, m, d), ly = y;
  if (ly > 2030) return null;
  while (ly >= 1911 && rec(ly).ny > o) ly--;
  if (ly < 1911) return null;
  var r = rec(ly), n = r.leap ? 13 : 12, off = o - r.ny, idx = 0;
  while (idx < n) { var len = (r.bm >> idx) & 1 ? 30 : 29; if (off < len) break; off -= len; idx++; }
  if (idx >= n) return null;
  var mo, lp = false;
  if (r.leap && idx === r.leap) { mo = r.leap; lp = true; } else if (r.leap && idx > r.leap) { mo = idx; } else { mo = idx + 1; }
  return { y: ly, m: mo, d: off + 1, leap: lp };
}
function solarOk(y, m, d) { if (!(y >= 1 && m >= 1 && m <= 12 && d >= 1 && d <= 31)) return false; var t = new Date(Date.UTC(y + 1911, m - 1, d)); return t.getUTCMonth() === m - 1 && t <= new Date(); }
function zodOf(roc) { if (!roc) return ''; var y = +roc + 1911; return ZOD.charAt(((y - 4) % 12 + 12) % 12); }
function lunarTxt(y, m, d, leap) { return '農曆 民國 ' + y + ' 年 ' + (leap ? '閏' : '') + MON[m - 1] + '月' + DAYS[d - 1]; }
window.__s2l = s2l;

/* ---------- 狀態 ---------- */
var S = { screen: 'home', people: [], contact: { name: '', phone: '' }, agree: false, err: '', no: '', status: null, sending: false, key: '' };
function blank() { return { kind: 'p', name: '', sex: '', y: '', m: '', leap: false, d: '', h: '', lamps: [], conv: false, cy: '', cm: '', cd: '', cmsg: '' }; }
function blankPet() { return { kind: 'pet', name: '', sp: '', spx: '', sex: '', bm: '', cal: 'solar', sy: '', sm: '', sd: '', ly: '', lm: '', ld: '', lleap: false, yy: '', ym: '', age: '' }; }
function newKey() { var a = new Uint8Array(8); (window.crypto || {}).getRandomValues ? crypto.getRandomValues(a) : a.forEach(function (_, i) { a[i] = Math.random() * 256; }); return Array.prototype.map.call(a, function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }

function petLabel(p) { var sp = p.sp === '狗' ? '犬' : p.sp === '其他' ? p.spx.trim() : p.sp; return (p.sex === '不確定' ? '' : p.sex) + sp; }
/* 毛孩生日 → {ok, txt：給飼主看, plate：燈牌寫法, y,m,d,leap：農曆（不知道的留空）} */
function petBirth(p) {
  var two = function (v) { return (v < 10 ? '0' : '') + v; };
  if (p.bm === 'full') {
    if (p.cal === 'solar') {
      var sy = +p.sy, sm = +p.sm, sd = +p.sd;
      if (!solarOk(sy, sm, sd)) return { ok: false };
      var r = s2l(sy + 1911, sm, sd); if (!r) return { ok: false };
      var y = r.y - 1911;
      return { ok: true, txt: lunarTxt(y, r.m, r.d, r.leap) + '（國曆 ' + sy + '/' + sm + '/' + sd + '）', plate: y + '.' + (r.leap ? '閏' : '') + two(r.m) + '.' + two(r.d) + '.吉', y: y, m: r.m, d: r.d, leap: r.leap, how: '國曆' + sy + '/' + sm + '/' + sd };
    }
    if (!p.ly || !p.lm || !p.ld) return { ok: false };
    return { ok: true, txt: lunarTxt(+p.ly, +p.lm, +p.ld, p.lleap), plate: p.ly + '.' + (p.lleap ? '閏' : '') + two(+p.lm) + '.' + two(+p.ld) + '.吉', y: +p.ly, m: +p.lm, d: +p.ld, leap: p.lleap, how: '農曆' };
  }
  if (p.bm === 'ym') { if (!p.yy) return { ok: false }; return { ok: true, txt: '民國 ' + p.yy + ' 年' + (p.ym ? (' ' + p.ym + ' 月') : '') + '（其餘寫吉）', plate: p.yy + '.' + (p.ym ? two(+p.ym) : '吉') + '.吉.吉', y: +p.yy, m: p.ym ? +p.ym : '', d: '', leap: false, how: '只知年' + (p.ym ? '月' : '') }; }
  if (p.bm === 'age') { if (p.age === '') return { ok: false }; var yy = ROC_NOW - (+p.age); return { ok: true, txt: '約民國 ' + yy + ' 年出生（' + (+p.age === 0 ? '未滿 1 歲' : p.age + ' 歲') + '；月日寫吉）', plate: yy + '.吉.吉.吉', y: yy, m: '', d: '', leap: false, how: '約' + p.age + '歲' }; }
  if (p.bm === 'none') return { ok: true, txt: '生日不詳', plate: '四吉時', y: '', m: '', d: '', leap: false, how: '不知道' };
  return { ok: false };
}
function count(p) { return p.kind === 'pet' ? 1 : p.lamps.length; }
function total() { return S.people.reduce(function (a, p) { return a + count(p); }, 0); }

/* ---------- 畫面零件 ---------- */
var app = document.getElementById('app');
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function phonesHtml() { return E.phones.map(function (x) { return '<span class="nw">' + esc(x[0]) + ' <a href="tel:' + x[1].replace(/\D/g, '') + '">' + esc(x[1]) + '</a></span>'; }).join('　'); }
function top() { return (TEST ? '<span class="testbar">測試模式：只做測試，不會排進點燈名單</span>' : '') + '<div class="top"><img src="' + E.base + 'assets/emblem.png" alt="台北廣慈宮"><div class="tt">' + esc(E.short) + '線上登記<small>' + esc(E.yearLabel) + '</small></div></div>'; }
function steps(k) { var a = ['填寫點燈人', '聯絡人', '確認送出'], h = '<div class="steplab">第 ' + k + ' 步，共 3 步：' + a[k - 1] + '</div><div class="steps">'; for (var i = 1; i <= 3; i++) h += '<span' + (i <= k ? ' class="on"' : '') + '></span>'; return h + '</div>'; }
function opt(v, t, cur) { return '<option value="' + v + '"' + (String(cur) === String(v) ? ' selected' : '') + '>' + t + '</option>'; }
function seg(act, vals, cur, i, cls) { var h = '<div class="seg' + (cls ? ' ' + cls : '') + '">'; vals.forEach(function (v) { h += '<button type="button" data-act="' + act + '" data-v="' + v + '" data-i="' + i + '"' + (cur === v ? ' class="on"' : '') + '>' + v + '</button>'; }); return h + '</div>'; }
function rmBtn(i) { return S.people.length > 1 ? '<button type="button" class="rm" data-act="rm" data-i="' + i + '">移除</button>' : ''; }

function personCard(p, i) {
  var h = '<div class="person" data-i="' + i + '"><div class="ph"><span>第 ' + (i + 1) + ' 位：家人</span>' + rmBtn(i) + '</div>';
  h += '<label class="f">姓名</label><input type="text" data-k="name" data-i="' + i + '" value="' + esc(p.name) + '" placeholder="例：王小明" autocomplete="off" maxlength="20">';
  h += '<label class="f">性別</label>' + seg('sex', ['男', '女'], p.sex, i);
  h += '<label class="f">農曆生日</label><div class="row"><select data-k="y" data-i="' + i + '">' + opt('', '民國　年', p.y);
  for (var y = ROC_NOW + 1; y >= 1; y--) h += opt(y, '民國 ' + y + ' 年', p.y);
  h += '</select></div><div class="zod">' + (p.y ? ('屬' + zodOf(p.y) + '（農曆 ' + (+p.y + 1911) + ' 年）') : '') + '</div>';
  h += '<div class="row"><select data-k="m" data-i="' + i + '">' + opt('', '　月', p.m); for (var m = 1; m <= 12; m++) h += opt(m, MON[m - 1] + '月', p.m);
  h += '</select><select data-k="d" data-i="' + i + '">' + opt('', '　日', p.d); for (var d = 1; d <= 30; d++) h += opt(d, DAYS[d - 1], p.d); h += '</select></div>';
  h += '<label class="chk"><input type="checkbox" data-k="leap" data-i="' + i + '"' + (p.leap ? ' checked' : '') + '>是閏月</label>';
  h += '<button type="button" class="link" data-act="conv" data-i="' + i + '">' + (p.conv ? '收起國曆換算' : '只知道國曆生日？點這裡幫您換算') + '</button>';
  if (p.conv) h += '<div class="conv">輸入國曆生日（民國年）：<div class="row" style="margin-top:6px"><input type="tel" inputmode="numeric" data-k="cy" data-i="' + i + '" value="' + esc(p.cy) + '" placeholder="年"><input type="tel" inputmode="numeric" data-k="cm" data-i="' + i + '" value="' + esc(p.cm) + '" placeholder="月"><input type="tel" inputmode="numeric" data-k="cd" data-i="' + i + '" value="' + esc(p.cd) + '" placeholder="日"></div><button type="button" class="btn ghost" style="min-height:48px;font-size:18px" data-act="doconv" data-i="' + i + '">換成農曆並填好</button><div class="ok-msg">' + esc(p.cmsg) + '</div></div>';
  h += '<label class="f">出生時辰</label><select data-k="h" data-i="' + i + '">' + opt('', '請選擇（不知道也可以選）', p.h);
  HOURS.forEach(function (x) { h += opt(x[0], x[0] + '時（' + x[1] + '）', p.h); }); h += opt('吉', '不知道（寫吉時）', p.h) + '</select>';
  h += '<label class="f">要點的燈（可以選好幾盞）</label><div class="lamps">';
  E.items.forEach(function (l) { h += '<button type="button" class="lamp' + (p.lamps.indexOf(l) >= 0 ? ' on' : '') + '" data-act="lamp" data-v="' + l + '" data-i="' + i + '">' + l + '<small>' + E.price + ' 元</small></button>'; });
  return h + '</div></div>';
}
function petCard(p, i) {
  var h = '<div class="person pet" data-i="' + i + '"><div class="ph"><span>第 ' + (i + 1) + ' 位：毛孩（' + esc(E.pet.item) + '）</span>' + rmBtn(i) + '</div>';
  h += '<p style="font-size:15px;color:#6c6259;margin:0">燈牌上寫的是毛孩的名字和生日。</p>';
  h += '<label class="f">毛孩的名字</label><input type="text" data-k="name" data-i="' + i + '" value="' + esc(p.name) + '" placeholder="例：布丁" autocomplete="off" maxlength="20">';
  h += '<label class="f">種類</label>' + seg('sp', SPECIES, p.sp, i, 'wrap');
  if (p.sp === '其他') h += '<input type="text" data-k="spx" data-i="' + i + '" value="' + esc(p.spx) + '" placeholder="例：守宮、蜜袋鼯、鸚鵡" maxlength="8" style="margin-top:8px">';
  h += '<label class="f">公母</label>' + seg('psex', ['公', '母', '不確定'], p.sex, i);
  h += '<label class="f">生日（知道多少填多少）</label>';
  [['full', '知道生日'], ['ym', '只知道哪一年（或哪年幾月）'], ['age', '只知道大概幾歲'], ['none', '不知道']].forEach(function (x) { h += '<button type="button" class="bopt' + (p.bm === x[0] ? ' on' : '') + '" data-act="bm" data-v="' + x[0] + '" data-i="' + i + '">' + x[1] + '</button>'; });
  if (p.bm === 'full') {
    h += '<div class="conv">' + seg('cal', ['國曆', '農曆'], p.cal === 'solar' ? '國曆' : '農曆', i);
    if (p.cal === 'solar') h += '<div style="margin-top:8px">國曆生日（民國年）：</div><div class="row" style="margin-top:6px"><input type="tel" inputmode="numeric" data-k="sy" data-i="' + i + '" value="' + esc(p.sy) + '" placeholder="年"><input type="tel" inputmode="numeric" data-k="sm" data-i="' + i + '" value="' + esc(p.sm) + '" placeholder="月"><input type="tel" inputmode="numeric" data-k="sd" data-i="' + i + '" value="' + esc(p.sd) + '" placeholder="日"></div>';
    else {
      h += '<div class="row" style="margin-top:8px"><select data-k="ly" data-i="' + i + '">' + opt('', '民國　年', p.ly); for (var y = ROC_NOW + 1; y >= ROC_NOW - 40; y--) h += opt(y, '民國 ' + y + ' 年', p.ly);
      h += '</select></div><div class="row"><select data-k="lm" data-i="' + i + '">' + opt('', '　月', p.lm); for (var m = 1; m <= 12; m++) h += opt(m, MON[m - 1] + '月', p.lm);
      h += '</select><select data-k="ld" data-i="' + i + '">' + opt('', '　日', p.ld); for (var d = 1; d <= 30; d++) h += opt(d, DAYS[d - 1], p.ld);
      h += '</select></div><label class="chk"><input type="checkbox" data-k="lleap" data-i="' + i + '"' + (p.lleap ? ' checked' : '') + '>是閏月</label>';
    }
    h += '</div>';
  } else if (p.bm === 'ym') {
    h += '<div class="conv"><div class="row"><select data-k="yy" data-i="' + i + '">' + opt('', '民國　年', p.yy); for (var y2 = ROC_NOW + 1; y2 >= ROC_NOW - 40; y2--) h += opt(y2, '民國 ' + y2 + ' 年', p.yy);
    h += '</select><select data-k="ym" data-i="' + i + '">' + opt('', '幾月（不知道免選）', p.ym); for (var m2 = 1; m2 <= 12; m2++) h += opt(m2, m2 + ' 月', p.ym); h += '</select></div></div>';
  } else if (p.bm === 'age') {
    h += '<div class="conv"><select data-k="age" data-i="' + i + '">' + opt('', '今年大概幾歲', p.age) + opt(0, '未滿 1 歲', p.age); for (var a = 1; a <= 40; a++) h += opt(a, a + ' 歲', p.age); h += '</select></div>';
  } else if (p.bm === 'none') h += '<div class="conv">沒關係，燈牌會寫「四吉時」，跟廟裡往年的寫法一樣。</div>';
  h += '<div class="ok-msg pmsg">' + petMsg(p) + '</div>';
  h += '<label class="f">要點的燈</label><div class="petlamp">' + esc(E.pet.item) + '<small>' + E.price + ' 元・毛孩只點' + esc(E.pet.item) + '</small></div>';
  return h + '</div>';
}
function petMsg(p) { var b = petBirth(p); if (b.ok && p.bm !== 'none') return '燈牌會寫：' + esc(b.txt); if (p.bm === 'full' && p.cal === 'solar' && p.sy && p.sm && p.sd) return '<span style="color:#b3261e">日期看不懂，請再確認（例：112 年 4 月 5 日）</span>'; return ''; }
function card(p, i) { return p.kind === 'pet' ? petCard(p, i) : personCard(p, i); }
function sumBar(label, act) { var n = total(); return '<div class="sum"><div class="err">' + esc(S.err) + '</div><div class="l">共 <b>' + n + '</b> 盞，功德金 <b>' + (n * E.price).toLocaleString() + '</b> 元<br><span style="font-size:14px">（' + esc(E.payNote) + '）</span></div><button type="button" class="btn" data-act="' + act + '">' + label + '</button></div>'; }
function isOpen() { return TEST || !S.status || S.status.open !== false; }   // 測試網址（?test=測試碼）暫停時也能填

var R = {
  home: function () {
    var h = top() + '<div class="body"><div class="hero"><div class="yr">' + esc(E.yearLabel) + '</div><div class="big">' + esc(E.short) + '</div><div class="hl">' + E.heroLines.map(esc).join('<br>') + '</div></div>';
    if (isOpen() && TS.state === 'bad') h += tsHelp();
    if (!isOpen()) {
      h += '<div class="note stop">' + esc(S.status.msg || '線上登記目前暫停。') + '</div><div class="note">歡迎來電或到宮內登記：<br>' + phonesHtml() + '</div>';
      h += '<button type="button" class="btn ghost" data-act="go" data-v="query">查詢我的登記</button>';
      return h + '</div>';
    }
    h += '<div class="note">線上只做<b>登記</b>，' + esc(E.payNote) + '。<br>本頁<b>不收任何款項</b>，也不會問您的銀行資料。</div>';
    h += '<button type="button" class="btn" data-act="start" data-v="p">我要登記</button>';
    if (E.pet) h += '<button type="button" class="btn ghost" data-act="start" data-v="pet">只幫毛孩點' + esc(E.pet.item) + '</button>';
    h += '<button type="button" class="btn ghost" data-act="go" data-v="query">查詢我的登記</button>';
    h += '<div class="note" style="margin-top:18px">不方便上網？歡迎來電或到宮內登記<br>' + phonesHtml() + '</div>';
    return h + '</div>';
  },
  form: function () {
    var h = top() + '<div class="body">' + steps(1) + '<h1>誰要點燈？</h1><p style="font-size:16px;color:#4a403a;margin:0">家人' + (E.pet ? '、毛孩' : '') + '可以一起登記，按最下面的按鈕再加一位。</p>';
    S.people.forEach(function (p, i) { h += card(p, i); });
    if (S.people.length < MAX_PEOPLE) {
      h += '<button type="button" class="btn ghost" data-act="add">＋ 再幫一位家人登記</button>';
      if (E.pet) h += '<button type="button" class="btn ghost" data-act="addpet">＋ 加一隻毛孩（' + esc(E.pet.item) + '）</button>';
    } else h += '<div class="note">一次最多登記 ' + MAX_PEOPLE + ' 位，其他請送出後再登記一次。</div>';
    return h + sumBar('下一步：填聯絡人', 'toContact') + '</div>';
  },
  contact: function () {
    return top() + '<div class="body">' + steps(2) + '<h1>聯絡人</h1><p style="font-size:16px;color:#4a403a;margin:0">有問題時宮裡會打這支電話。查詢登記也要用。</p>' +
      '<label class="f">聯絡人姓名</label><input type="text" data-c="name" value="' + esc(S.contact.name) + '" placeholder="例：王大同" maxlength="20" autocomplete="name">' +
      '<label class="f">手機號碼</label><input type="tel" data-c="phone" value="' + esc(S.contact.phone) + '" placeholder="0912345678" inputmode="numeric" autocomplete="tel" maxlength="12">' +
      '<div class="hp" aria-hidden="true"><label>網站<input type="text" data-c="website" tabindex="-1" autocomplete="off"></label></div>' +
      '<div class="agree"><details><summary>個人資料怎麼使用（點開看全文）</summary><p>' + esc(E.privacy) + '</p></details>' +
      '<label class="chk" style="margin-top:10px"><input type="checkbox" data-c="agree"' + (S.agree ? ' checked' : '') + '>我已閱讀並同意</label></div>' +
      '<div class="err">' + esc(S.err) + '</div><button type="button" class="btn" data-act="toConfirm">下一步：確認</button><button type="button" class="btn ghost" data-act="go" data-v="form">上一步</button></div>';
  },
  confirm: function () {
    var h = top() + '<div class="body">' + steps(3) + '<h1>請確認</h1><p style="font-size:16px;color:#4a403a;margin:0">送出前請再看一次，名字和生日會照這樣寫上燈牌。</p>';
    S.people.forEach(function (p) {
      if (p.kind === 'pet') { var b = petBirth(p); h += '<div class="cf"><div class="n">' + esc(p.name) + '　' + esc(petLabel(p)) + '</div>生日：' + esc(b.txt) + '<br><span class="sub">燈牌寫：' + esc(b.plate) + '</span><br><span class="lp">' + esc(E.pet.item) + '</span></div>'; return; }
      h += '<div class="cf"><div class="n">' + esc(p.name) + '　' + p.sex + '</div>' + lunarTxt(+p.y, +p.m, +p.d, p.leap) + '　' + (p.h === '吉' ? '吉時' : p.h + '時') + '（屬' + zodOf(p.y) + '）<br>';
      p.lamps.forEach(function (l) { h += '<span class="lp">' + l + '</span>'; }); h += '</div>';
    });
    h += '<div class="cf">聯絡人：' + esc(S.contact.name) + '　' + esc(S.contact.phone) + '</div>';
    if (TS.state === 'bad') h += tsHelp();
    return h + sumBar(S.err ? '再送一次' : '確認送出', 'submit') + '<button type="button" class="btn ghost" data-act="go" data-v="form" style="margin-top:8px">回去修改</button></div>';
  },
  done: function () {
    return top() + '<div class="body"><div class="done"><span class="badge">登記完成</span><p style="margin:12px 0 0;font-size:16px">您的登記序號</p><div class="no">' + esc(S.no) + '</div><p style="font-size:17px;margin:0">請<b>截圖保存</b>這個畫面</p></div>' +
      '<div class="note">共 <b>' + S.doneTotal + '</b> 盞，功德金 <b>' + (S.doneTotal * E.price).toLocaleString() + '</b> 元<br>' + esc(E.payNote) + '，繳納時請告訴我們序號 <b>' + esc(S.no) + '</b>。</div>' +
      '<div class="note">要修改或取消，請來電：<br>' + phonesHtml() + '</div><button type="button" class="btn ghost" data-act="go" data-v="query">查詢我的登記</button><button type="button" class="btn ghost" data-act="reset">回首頁</button></div>';
  },
  query: function () {
    return top() + '<div class="body"><h1>查詢我的登記</h1><label class="f">手機號碼</label><input type="tel" data-q="phone" placeholder="0912345678" inputmode="numeric" value="' + esc(S.qphone || '') + '">' +
      '<label class="f">登記序號</label><input type="text" data-q="no" placeholder="例：0007" autocapitalize="characters" autocomplete="off" value="' + esc(S.qno || '') + '">' +
      '<div class="err">' + esc(S.err) + '</div><button type="button" class="btn" data-act="doquery">查詢</button><div id="qres">' + (S.qres || '') + '</div><button type="button" class="btn ghost" data-act="go" data-v="home">回首頁</button></div>';
  }
};
function draw(keep) { var st = window.scrollY; app.innerHTML = R[S.screen]() + '<div class="foot">台北廣慈宮・' + esc(E.short) + '線上登記</div>' + (S.sending ? '<div class="sending">送出中，請稍候…</div>' : S.checking ? '<div class="sending">安全檢查中，請稍候…</div>' : ''); window.scrollTo(0, keep ? st : 0); }
function go(s) { TS.waiting = false; S.checking = false; clearTimeout(TS.timer); tsAsk(false); S.screen = s; S.err = ''; if (s !== 'query') S.qres = ''; if (s === 'form' || s === 'contact') S.key = ''; draw(); }   // 回去改過就算新的一筆（不沿用舊送出代碼，免得改的內容被當成重送而丟掉）

/* ---------- 檢查 ---------- */
function validPeople() {
  if (!S.people.length) return '至少要登記一位';
  for (var i = 0; i < S.people.length; i++) {
    var p = S.people[i], w = '第 ' + (i + 1) + ' 位'; S.errAt = i;
    if (p.kind === 'pet') {
      if (!p.name.trim()) return w + '還沒填毛孩的名字';
      if (!p.sp || (p.sp === '其他' && !p.spx.trim())) return w + '還沒選種類';
      if (!p.sex) return w + '還沒選公母（不確定也可以選）';
      if (!p.bm) return w + '生日還沒選（不知道可以選「不知道」）';
      if (!petBirth(p).ok) return w + (p.bm === 'full' && p.cal === 'solar' ? '國曆生日看不懂，請再確認（例：112 年 4 月 5 日）' : '生日還沒選完');
      continue;
    }
    if (!p.name.trim()) return w + '還沒填姓名';
    if (!p.sex) return w + '還沒選性別';
    if (!p.y || !p.m || !p.d) return w + '農曆生日還沒選完';
    if (!p.h) return w + '時辰還沒選（不知道可選「不知道」）';
    if (!p.lamps.length) return w + '還沒選要點的燈';
  }
  return '';
}
function payload() {
  return {
    a: 'submit', ev: E.code, test: TEST ? TEST_KEY : false, key: S.key, ts: TS.token, website: S.contact.website || '',
    contact: { name: S.contact.name.trim(), phone: S.contact.phone.replace(/\D/g, '') },
    people: S.people.map(function (p) {
      if (p.kind === 'pet') { var b = petBirth(p); return { kind: 'pet', name: p.name.trim(), sex: petLabel(p), y: b.y, m: b.m, d: b.d, leap: !!b.leap, h: '吉', lamps: [E.pet.item], how: b.how }; }
      return { kind: 'p', name: p.name.trim(), sex: p.sex, y: +p.y, m: +p.m, d: +p.d, leap: !!p.leap, h: p.h, lamps: E.items.filter(function (l) { return p.lamps.indexOf(l) >= 0; }) };
    })
  };
}

/* ---------- 真人驗證（Cloudflare Turnstile；config.js 有 turnstile 站台金鑰才開） ----------
 * 元件放在 #app 外面（重畫畫面不會動到它），一打開網頁就在背景檢查，通行證 5 分鐘過期會自己換新；
 * 多數人什麼都看不到。Cloudflare 判斷要人點一下時，等按了「確認送出」才跳出小視窗請他點方框，點完自動送出。
 * 這個瀏覽器過不了（載不進來、不支援、連錯兩次）→ 首頁與確認頁顯示「改用手機瀏覽器開啟」與電話。 */
var TS = { on: !!E.turnstile, wid: null, token: '', state: E.turnstile ? 'loading' : 'off', errs: 0, code: '', waiting: false, timer: 0, wrap: null };
function inLine() { return /\bLine\//i.test(navigator.userAgent); }
function extUrl() { var u = new URL(location.href); u.searchParams.set('openExternalBrowser', '1'); return u.toString(); }   // LINE 看到這個參數會改用手機的瀏覽器開
function tsHelp() {
  var h = '<div class="note warn tshelp"><b>這個瀏覽器沒辦法完成送出前的安全檢查。</b><br>';
  if (inLine()) h += '請按下面的按鈕，改用手機的瀏覽器開啟再登記（已經填的要重填一次）。<a class="btn ghost" href="' + esc(extUrl()) + '">用手機瀏覽器開啟</a>';
  else h += '請改用手機的 Safari 或 Chrome 開這個網頁再登記。如果是從 LINE、臉書點進來的，請點畫面角落的「⋯」，選「用瀏覽器開啟」。';
  return h + '<div style="margin-top:8px">也歡迎來電登記：<br>' + phonesHtml() + '</div></div>';
}
function tsAsk(show) { if (TS.wrap) TS.wrap.classList.toggle('ask', !!show); }
function tsRepaint() { if (S.screen === 'home' || S.screen === 'confirm') draw(true); }   // 填寫中不重畫（會打斷輸入），到下一個畫面自然會出現
function tsBad(why) {
  var was = TS.state, waited = TS.waiting; TS.state = 'bad'; TS.token = ''; TS.why = why; tsAsk(false);
  if (waited) { TS.waiting = false; clearTimeout(TS.timer); S.checking = false; S.err = '安全檢查沒有通過，還不能送出。請照上面的說明換一個瀏覽器，或來電登記。'; }
  if (was !== 'bad' || waited) tsRepaint();
}
function tsGot(token) {
  var was = TS.state; TS.token = token; TS.state = 'ok'; TS.errs = 0; tsAsk(false);
  if (TS.waiting) { TS.waiting = false; clearTimeout(TS.timer); S.checking = false; S.err = ''; submit(); return; }
  if (was === 'bad') { if (/安全檢查/.test(S.err)) S.err = ''; tsRepaint(); }   // 恢復了：「換瀏覽器」的說明與錯誤一起收掉
}
function tsReset() { TS.token = ''; if (TS.state !== 'bad') TS.state = 'loading'; try { if (window.turnstile && TS.wid !== null) turnstile.reset(TS.wid); } catch (e) {} }
function tsWait() {
  if (TS.state === 'bad') { S.err = '安全檢查沒有通過，還不能送出。請照上面的說明換一個瀏覽器，或來電登記。'; tsReset(); draw(true); return; }
  TS.waiting = true; S.err = '';
  if (TS.state === 'interactive') { tsAsk(true); return; }
  S.checking = true; draw(true);
  clearTimeout(TS.timer); TS.timer = setTimeout(function () {   // 等了 20 秒還沒有：不卡住畫面，請他再按一次；元件可能掛了，順便重啟
    if (!TS.waiting) return; TS.waiting = false; S.checking = false; tsReset();
    S.err = '安全檢查還沒完成，請過幾秒再按一次「確認送出」。一直不行，請改用手機的 Safari 或 Chrome 開這個網頁，或來電登記。'; draw(true);
  }, 20000);
}
function tsRender() {
  try {
    TS.wid = turnstile.render('#tsbox', {
      sitekey: E.turnstile, action: 'submit', language: 'zh-tw', size: 'flexible', appearance: 'interaction-only',
      callback: tsGot,
      'expired-callback': function () { TS.token = ''; if (TS.state === 'ok') TS.state = 'loading'; },
      'timeout-callback': function () { TS.token = ''; tsAsk(false); if (TS.state !== 'bad') TS.state = 'loading'; try { turnstile.reset(TS.wid); } catch (e) {} },
      'error-callback': function (code) { TS.code = String(code || ''); TS.token = ''; TS.errs++; if (TS.errs >= 2 || /^(110[12]|400|200100)/.test(TS.code)) tsBad('error'); },   // 不回傳 true：讓元件照自己的做法重試
      'unsupported-callback': function () { tsBad('unsupported'); },
      'before-interactive-callback': function () {
        TS.state = 'interactive';
        if (TS.waiting) { clearTimeout(TS.timer); S.checking = false; draw(true); tsAsk(true); }
      },
      'after-interactive-callback': function () { tsAsk(false); if (TS.state === 'interactive') TS.state = 'loading'; }
    });
  } catch (e) { tsBad('error'); }
}
function tsInit() {
  if (!TS.on) return;
  var w = TS.wrap = document.createElement('div'); w.id = 'tswrap';
  w.innerHTML = '<div class="tscard"><p class="tslab">最後一步：請點一下下面的方框，點完會自動送出</p><div id="tsbox"></div><button type="button" class="link tsclose">先不送出，回去再看看</button></div>';
  document.body.appendChild(w);
  w.querySelector('.tsclose').addEventListener('click', function () { TS.waiting = false; tsAsk(false); });
  window.__tsReady = tsRender;
  var s = document.createElement('script'); s.async = true; s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=__tsReady';
  s.onerror = function () { tsBad('load'); };
  document.head.appendChild(s);
  setTimeout(function () { if (!window.turnstile && TS.state !== 'bad') tsBad('load'); }, 15000);
  // 網路回來、或手機從睡眠／別的 App 切回來時，手上沒有通行證就重拿一張（不等信眾按了才發現）
  var again = function () { if (window.turnstile && !TS.token && TS.state !== 'interactive' && !S.sending && document.visibilityState !== 'hidden') tsReset(); };
  window.addEventListener('online', again); document.addEventListener('visibilitychange', again);
}
window.__TS = TS;

/* ---------- 後台 ---------- */
function api(body, ms) {
  var ctl = window.AbortController ? new AbortController() : null, timer = setTimeout(function () { if (ctl) ctl.abort(); }, ms || 60000);
  var opt = body ? { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), redirect: 'follow' } : { redirect: 'follow' };
  if (ctl) opt.signal = ctl.signal;
  var url = body ? E.api : (E.api + (E.api.indexOf('?') < 0 ? '?' : '&') + 'a=status&ev=' + encodeURIComponent(E.code));
  return fetch(url, opt).then(function (r) { clearTimeout(timer); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }, function (e) { clearTimeout(timer); throw e; });
}
function submit() {
  if (S.sending || S.checking) return;
  if (TS.on && !TS.token) { tsWait(); return; }   // 通行證還沒拿到：等它（多半一兩秒），拿到會自己接著送
  S.sending = true; S.err = ''; draw(true);
  api(payload()).then(function (res) {
    S.sending = false; tsReset();                 // 通行證只能用一次：後台回來了才換新的（斷網當下去換，元件會卡死，12-13 審查實測）
    if (res && res.ok) { S.no = res.no; S.doneTotal = total(); S.qphone = S.contact.phone.replace(/\D/g, ''); S.qno = res.no; S.people = []; S.key = ''; go('done'); return; }
    S.err = (res && res.msg) || '送出沒有成功，請稍後再試，或來電登記。'; if (res && res.closed) S.status = { open: false, msg: res.msg }; draw(true);
  }, function () {
    S.sending = false; tsReset(); S.err = '網路不穩，送出沒有成功。資料還在，請按「再送一次」；一直不行請來電登記：' + E.phones.map(function (x) { return x[0] + ' ' + x[1]; }).join('、'); draw(true);
  });
}
function doQuery() {
  var no = (S.qno || '').replace(/\s/g, '').toUpperCase(), ph = (S.qphone || '').replace(/\D/g, '');
  if (!/^09\d{8}$/.test(ph) || !no) { S.err = '請輸入手機（10 碼）與登記序號'; draw(true); return; }
  S.err = ''; S.qres = '<div class="note">查詢中…</div>'; draw(true);
  api({ a: 'query', ev: E.code, phone: ph, no: no }).then(function (r) {
    if (!r || !r.ok) { S.qres = '<div class="note">' + esc((r && r.msg) || '查不到這組手機與序號，請確認後再試，或來電詢問。') + '</div>'; draw(true); return; }
    var h = '<div class="note"><b>序號 ' + esc(r.no) + '</b>　' + esc(r.time) + ' 收到<table class="q">';
    (r.items || []).forEach(function (x) { h += '<tr><td>' + esc(x.name) + '</td><td>' + esc(x.lamps.join('、')) + '</td></tr>'; });
    h += '</table><p style="margin:8px 0 0;font-size:16px">共 ' + r.count + ' 盞<br>宮內處理：' + esc(r.state) + '<br>功德金：' + (r.paid ? '已收到，感謝您' : '尚未收到（' + esc(E.payNote) + '）') + '</p>';
    if (r.brief) h += '<p style="margin:8px 0 0;font-size:15px;color:#6c6259">這支手機剛才查不到的次數比較多，為了保護個人資料，暫時不顯示姓名與燈種；一小時後再查就看得到，或來電詢問。</p>';
    h += '</div>';
    S.qres = h; draw(true);
  }, function () { S.qres = '<div class="note warn">網路不穩，查詢沒有成功，請稍後再試。</div>'; draw(true); });
}

/* ---------- 事件 ---------- */
app.addEventListener('click', function (e) {
  var b = e.target.closest('[data-act]'); if (!b) return; e.preventDefault();
  var a = b.dataset.act, i = +b.dataset.i, p = S.people[i];
  if (a === 'go') go(b.dataset.v);
  else if (a === 'start') { if (!isOpen()) return; if (!S.people.length || S.screen === 'home' && !S.people.some(function (x) { return x.name; })) S.people = [b.dataset.v === 'pet' ? blankPet() : blank()]; go('form'); }
  else if (a === 'sex' || a === 'psex') { p.sex = b.dataset.v; draw(true); }
  else if (a === 'lamp') { var k = p.lamps.indexOf(b.dataset.v); k >= 0 ? p.lamps.splice(k, 1) : p.lamps.push(b.dataset.v); draw(true); }
  else if (a === 'add' || a === 'addpet') { S.people.push(a === 'add' ? blank() : blankPet()); draw(true); var cs = app.querySelectorAll('.person'); cs[cs.length - 1].scrollIntoView({ block: 'start' }); }
  else if (a === 'rm') { if (confirm('確定移除第 ' + (i + 1) + ' 位？')) { S.people.splice(i, 1); draw(true); } }
  else if (a === 'conv') { p.conv = !p.conv; draw(true); }
  else if (a === 'doconv') {
    var y = +p.cy, m = +p.cm, d = +p.cd, r = solarOk(y, m, d) ? s2l(y + 1911, m, d) : null;
    if (!r) p.cmsg = '日期看不懂，請再確認（例：80 年 3 月 15 日）';
    else { p.y = r.y - 1911; p.m = r.m; p.d = r.d; p.leap = r.leap; p.cmsg = '已換好：' + lunarTxt(r.y - 1911, r.m, r.d, r.leap) + '（屬' + zodOf(r.y - 1911) + '），上面已幫您填好'; }
    draw(true);
  }
  else if (a === 'sp') { p.sp = b.dataset.v; draw(true); }
  else if (a === 'bm') { p.bm = b.dataset.v; draw(true); }
  else if (a === 'cal') { p.cal = b.dataset.v === '國曆' ? 'solar' : 'lunar'; draw(true); }
  else if (a === 'toContact') {   // 沒填完：錯誤顯示在黏在底部的那條，並捲到出錯的那一位
    S.err = validPeople();
    if (!S.err) go('contact');
    else { draw(true); var ec = app.querySelectorAll('.person')[S.errAt]; if (ec) ec.scrollIntoView({ block: 'start', behavior: 'smooth' }); }
  }
  else if (a === 'toConfirm') {
    var ph = S.contact.phone.replace(/\D/g, '');
    S.err = !S.contact.name.trim() ? '還沒填聯絡人姓名' : !/^09\d{8}$/.test(ph) ? '手機號碼要 10 碼、09 開頭' : !S.agree ? '請勾選「我已閱讀並同意」' : '';
    if (S.err) draw(true); else { if (!S.key) S.key = newKey(); go('confirm'); }
  }
  else if (a === 'submit') submit();
  else if (a === 'reset') { S.people = []; S.contact = { name: '', phone: '' }; S.agree = false; S.key = ''; go('home'); }
  else if (a === 'doquery') doQuery();
});
app.addEventListener('input', function (e) {
  var t = e.target, i = +t.dataset.i;
  if (t.dataset.k) {
    var p = S.people[i]; p[t.dataset.k] = t.type === 'checkbox' ? t.checked : t.value;
    if (p.kind === 'pet') { var pm = t.closest('.person').querySelector('.pmsg'); if (pm) pm.innerHTML = petMsg(p); return; }
    if (t.dataset.k === 'y') { var z = t.closest('.person').querySelector('.zod'); z.textContent = t.value ? ('屬' + zodOf(t.value) + '（農曆 ' + (+t.value + 1911) + ' 年）') : ''; }
  } else if (t.dataset.c) { if (t.dataset.c === 'agree') S.agree = t.checked; else S.contact[t.dataset.c] = t.value; }
  else if (t.dataset.q) { S['q' + t.dataset.q] = t.value; }
});
app.addEventListener('change', function (e) { var t = e.target; if (t.type === 'checkbox' || t.tagName === 'SELECT') t.dispatchEvent(new Event('input', { bubbles: true })); });
window.addEventListener('beforeunload', function (e) { if (S.screen !== 'done' && S.people.some(function (p) { return p.name; })) { e.preventDefault(); e.returnValue = ''; } });

/* ---------- 開始 ---------- */
if (Q.get('q') === '1') S.screen = 'query';
draw();
tsInit();
api(null, 12000).then(function (r) { if (r && r.ok) { S.status = { open: r.open, msg: r.msg }; if (S.screen === 'home') draw(true); } }, function () { /* 看不到狀態也先讓人填；送出時後台會再擋 */ });
window.__S = S;
})();
