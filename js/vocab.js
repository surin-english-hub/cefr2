/* การ์ดคำศัพท์ (flashcards) · CEFR 2 · Designed by Suparat Walakanon
   ข้อมูลจาก data/vocab.json · เสียงจาก practice/audio/vocab/ (สร้างด้วย edge-tts ใน GitHub Actions)
   ถ้ายังไม่มีไฟล์เสียง ใช้เสียงอ่านของเบราว์เซอร์แทน
   สถานะ "จำได้แล้ว" เก็บในเครื่องของผู้เรียนเท่านั้น (localStorage) */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var KEY = "cefr2-vocab-v1";
  var store = { known: {}, accent: "us" };
  try { var saved = JSON.parse(localStorage.getItem(KEY) || "null"); if (saved) store = Object.assign(store, saved); } catch (e) { /* storage unavailable */ }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* ignore */ } }

  var DATA = null, deck = [], pos = 0, flipped = false, onlyUnknown = false, week = null;

  function allWords(n) {
    var out = [], seen = {};
    DATA.weeks.forEach(function (w) {
      if (n !== "all" && w.n !== n) return;
      w.groups.forEach(function (g) {
        g.words.forEach(function (x) {
          if (n === "all" && seen[x.word]) return;
          seen[x.word] = 1;
          out.push(Object.assign({ week: w.n, group: g.name }, x));
        });
      });
    });
    return out;
  }
  function buildDeck(shuffle) {
    deck = allWords(week).filter(function (x) { return !onlyUnknown || !store.known[x.id]; });
    if (shuffle) for (var i = deck.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = deck[i]; deck[i] = deck[j]; deck[j] = t; }
    pos = 0; flipped = false;
  }

  // ---------- audio ----------
  var current = null;
  function speak(text, kind, id) {
    if (current) { current.pause(); current = null; }
    if (window.speechSynthesis) speechSynthesis.cancel();
    var a = new Audio("practice/audio/vocab/" + id + "-" + kind + "-" + store.accent + ".mp3");
    current = a;
    a.play().catch(function () { tts(text); });
    a.onerror = function () { tts(text); };
  }
  function tts(text) {
    if (!window.speechSynthesis) return;
    var u = new SpeechSynthesisUtterance(text);
    u.lang = store.accent === "uk" ? "en-GB" : "en-US";
    u.rate = 0.9;
    var v = speechSynthesis.getVoices().filter(function (x) { return x.lang.replace("_", "-") === u.lang; })[0];
    if (v) u.voice = v;
    speechSynthesis.speak(u);
  }

  // ---------- render ----------
  function knownCount() { return allWords(week).filter(function (x) { return store.known[x.id]; }).length; }
  function render() {
    var total = allWords(week).length, k = knownCount();
    var opts = DATA.weeks.map(function (w) { return '<option value="' + w.n + '"' + (week === w.n ? " selected" : "") + ">สัปดาห์ที่ " + w.n + " · " + esc(w.title) + "</option>"; }).join("") +
      '<option value="all"' + (week === "all" ? " selected" : "") + ">ทุกสัปดาห์</option>";
    var card;
    if (!deck.length) {
      card = '<div class="vc-empty card"><p><b>เก่งมาก! จำได้ครบทุกคำในชุดนี้แล้ว</b></p><p class="muted small">กด "ดูทุกคำ" เพื่อทวนอีกรอบ หรือเลือกสัปดาห์อื่น</p></div>';
    } else {
      var w = deck[pos];
      card =
        '<div class="vc-stage"><button class="vc-card' + (flipped ? " flipped" : "") + '" type="button" aria-label="พลิกการ์ด">' +
          '<span class="vc-face vc-front"><span class="vc-meta">สัปดาห์ ' + w.week + " · " + esc(w.group) + "</span>" +
            '<span class="vc-word" lang="en">' + esc(w.word) + '</span><span class="vc-pos">' + esc(w.pos) + "</span>" +
            '<span class="vc-hint">แตะการ์ดเพื่อดูความหมาย</span></span>' +
          '<span class="vc-face vc-back"><span class="vc-th">' + esc(w.th) + '</span>' +
            '<span class="vc-row"><b>ตระกูลคำ</b><span lang="en">' + esc(w.family) + "</span></span>" +
            '<span class="vc-row"><b>ใช้คู่กับ</b><span lang="en">' + esc(w.colloc) + "</span></span>" +
            '<span class="vc-row vc-ex"><b>ตัวอย่าง</b><span lang="en">' + esc(w.example) + "</span></span></span>" +
        "</button>" +
        '<div class="vc-audio"><button class="btn" data-say="word">🔊 คำศัพท์</button><button class="btn" data-say="ex">🔊 ประโยคตัวอย่าง</button></div>' +
        '<div class="vc-mark"><button class="btn vc-no" data-mark="0">🔁 ยังไม่แน่ใจ</button><button class="btn vc-yes" data-mark="1">✓ จำได้แล้ว</button></div>' +
        '<div class="vc-nav"><button class="btn" data-go="-1" aria-label="ก่อนหน้า">←</button><span class="vc-count">' + (pos + 1) + " / " + deck.length + '</span><button class="btn" data-go="1" aria-label="ถัดไป">→</button></div></div>';
    }
    var list = allWords(week).map(function (x) {
      return "<tr" + (store.known[x.id] ? ' class="vc-known"' : "") + '><td lang="en"><b>' + esc(x.word) + "</b></td><td>" + esc(x.pos) + "</td><td>" + esc(x.th) + '</td><td lang="en">' + esc(x.colloc) + "</td></tr>";
    }).join("");
    $("#app").innerHTML =
      '<section class="hero small-hero"><p class="eyebrow">' + esc((window.COURSE || {}).code || "") + '</p><h1>การ์ดคำศัพท์</h1>' +
      '<p class="lead">ท่องคำศัพท์ประจำสัปดาห์ ฟังการออกเสียง ดูความหมาย คำที่ใช้คู่กัน และประโยคตัวอย่าง คำที่กด "ยังไม่แน่ใจ" จะวนกลับมาให้ทวนซ้ำ</p></section>' +
      '<div class="vc-tools card"><label>ชุดคำศัพท์ <select id="vc-week">' + opts + "</select></label>" +
        '<div class="vc-seg" role="group" aria-label="สำเนียง"><button class="btn' + (store.accent === "us" ? " on" : "") + '" data-acc="us">US</button><button class="btn' + (store.accent === "uk" ? " on" : "") + '" data-acc="uk">UK</button></div>' +
        '<button class="btn" id="vc-shuffle">🔀 สลับลำดับ</button>' +
        '<button class="btn' + (onlyUnknown ? " on" : "") + '" id="vc-filter">' + (onlyUnknown ? "ดูทุกคำ" : "ทวนเฉพาะคำที่ยังไม่แน่ใจ") + "</button>" +
        '<span class="vc-progress"><span class="bar"><span style="width:' + (total ? Math.round(k * 100 / total) : 0) + '%"></span></span> จำได้ ' + k + " / " + total + " คำ</span></div>" +
      card +
      '<details class="vc-list card"><summary>รายการคำศัพท์ทั้งหมด (' + total + ' คำ)</summary><div class="table-wrap"><table class="sched"><thead><tr><th>คำ</th><th>ชนิด</th><th>ความหมาย</th><th>ใช้คู่กับ</th></tr></thead><tbody>' + list + "</tbody></table></div>" +
        '<p class="small muted">ปุ่มลัด: Space = พลิก · ← → = เปลี่ยนการ์ด · K = จำได้แล้ว · J = ยังไม่แน่ใจ · <a href="#" id="vc-reset">ล้างสถานะ "จำได้แล้ว" ของชุดนี้</a></p></details>';
    bind();
  }

  function flip() { flipped = !flipped; var c = $(".vc-card"); if (c) c.classList.toggle("flipped", flipped); }
  function go(d) { if (!deck.length) return; pos = (pos + d + deck.length) % deck.length; flipped = false; render(); }
  function mark(yes) {
    if (!deck.length) return;
    var w = deck[pos];
    if (yes) store.known[w.id] = 1; else { delete store.known[w.id]; deck.push(deck.splice(pos, 1)[0]); pos--; }
    save();
    if (yes && onlyUnknown) { deck.splice(pos, 1); pos--; }
    pos = deck.length ? (pos + 1 + deck.length) % deck.length : 0; flipped = false; render();
  }

  function bind() {
    var c = $(".vc-card"); if (c) c.onclick = flip;
    document.querySelectorAll("[data-say]").forEach(function (b) {
      b.onclick = function () { var w = deck[pos]; var kind = b.getAttribute("data-say"); speak(kind === "word" ? w.word : w.example, kind, w.id); };
    });
    document.querySelectorAll("[data-mark]").forEach(function (b) { b.onclick = function () { mark(b.getAttribute("data-mark") === "1"); }; });
    document.querySelectorAll("[data-go]").forEach(function (b) { b.onclick = function () { go(+b.getAttribute("data-go")); }; });
    document.querySelectorAll("[data-acc]").forEach(function (b) { b.onclick = function () { store.accent = b.getAttribute("data-acc"); save(); render(); }; });
    $("#vc-week").onchange = function (e) {
      week = e.target.value === "all" ? "all" : +e.target.value;
      history.replaceState(null, "", "vocab.html?w=" + week);
      buildDeck(false); render();
    };
    $("#vc-shuffle").onclick = function () { buildDeck(true); render(); };
    $("#vc-filter").onclick = function () { onlyUnknown = !onlyUnknown; buildDeck(false); render(); };
    var rs = $("#vc-reset");
    if (rs) rs.onclick = function (e) { e.preventDefault(); allWords(week).forEach(function (x) { delete store.known[x.id]; }); save(); buildDeck(false); render(); };
    var st = $(".vc-stage");
    if (st) {
      var x0 = null;
      st.addEventListener("touchstart", function (e) { x0 = e.touches[0].clientX; }, { passive: true });
      st.addEventListener("touchend", function (e) { if (x0 === null) return; var dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1); x0 = null; });
    }
  }
  document.addEventListener("keydown", function (e) {
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
    if (e.key === " " || e.key === "Enter") { if (e.target.tagName !== "BUTTON" || e.target.classList.contains("vc-card")) { e.preventDefault(); flip(); } }
    else if (e.key === "ArrowRight") go(1);
    else if (e.key === "ArrowLeft") go(-1);
    else if (e.key === "k" || e.key === "K") mark(true);
    else if (e.key === "j" || e.key === "J") mark(false);
  });

  fetch("data/vocab.json?v=20261203b").then(function (r) { return r.json(); }).then(function (d) {
    DATA = d;
    var q = new URLSearchParams(location.search).get("w");
    var ns = d.weeks.map(function (w) { return w.n; });
    week = q === "all" ? "all" : (ns.indexOf(+q) >= 0 ? +q : ns[ns.length - 1]);
    buildDeck(false); render();
  }).catch(function () { $("#app").innerHTML = '<p class="muted">โหลดคำศัพท์ไม่สำเร็จ ลองรีเฟรชหน้าอีกครั้ง</p>'; });
})();
