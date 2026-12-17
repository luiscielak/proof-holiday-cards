(function () {
  "use strict";
  var RC = window.RuleCards;
  var $ = function (id) { return document.getElementById(id); };
  var canvas = $("card"), frame = $("frame"), status = $("status");
  var state = { to: "Jordan Rivera", msg: "Warm wishes for the new year", rule: "lines", palette: "proof", seed: "1217", from: "", brand: true };
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var DRAW_MS = 2600;
  var mobile = window.matchMedia("(max-width: 900px)");

  var q = new URLSearchParams(location.search);
  ["to", "msg", "rule", "palette", "seed", "from"].forEach(function (k) { if (q.has(k)) state[k] = q.get(k).slice(0, 40); });
  state.from = String(state.from || "").slice(0, 24);
  if (q.has("brand")) state.brand = !/^(0|off|false|no)$/i.test(q.get("brand"));
  if (!RC.RULES.some(function (r) { return r.id === state.rule; })) state.rule = "lines";
  state.palette = RC.findPalette(state.palette).id;
  if (q.get("motion") === "off") reduce = true;

  // ===== Editable rules (Dec 16, 2026) =====
  // state.edits: {ruleId: {token: value}} for tapped words. state.own: {ruleId: {text, params}} for "Write your own".
  state.edits = {}; state.own = {};
  function ruleId() { return state.rule; }
  function activeParams(id) {
    id = id || state.rule;
    if (state.own[id]) return RC.cleanParams(id, state.own[id].params);
    return RC.cleanParams(id, state.edits[id]);
  }
  function activeCustom(id) { id = id || state.rule; return state.own[id] ? state.own[id].text : ""; }
  function isEdited(id) { id = id || state.rule; return !!state.own[id] || !RC.isOriginal(id, activeParams(id)); }
  function encodeEdits() {
    var out = [];
    RC.RULES.forEach(function (r) {
      var e = state.edits[r.id]; if (!e) return;
      var p = RC.cleanParams(r.id, e), bits = [];
      Object.keys(p).forEach(function (k) { if (p[k] !== RC.TOKENS[r.id][k].def) bits.push(k + "." + p[k]); });
      if (bits.length) out.push(r.id + ":" + bits.join(","));
    });
    return out.join(";");
  }
  function decodeEdits(str) {
    var out = {};
    String(str || "").slice(0, 400).split(";").forEach(function (part) {
      var i = part.indexOf(":"); if (i < 1) return;
      var id = part.slice(0, i); if (!RC.TOKENS[id]) return;
      var p = {};
      part.slice(i + 1).split(",").forEach(function (kv) { var j = kv.indexOf("."); if (j > 0) p[kv.slice(0, j)] = kv.slice(j + 1); });
      out[id] = RC.cleanParams(id, p);
    });
    return out;
  }
  if (q.has("edits")) state.edits = decodeEdits(q.get("edits"));
  if (q.has("own")) {
    var ownText = q.get("own").slice(0, 240).trim();
    if (ownText) { var pr = RC.parseRule(ownText, state.rule); state.rule = pr.rule; state.own[pr.rule] = { text: ownText, params: pr.params }; }
  }
  function syncEngine() { state.params = activeParams(); state.custom = activeCustom(); }

  // Share link and PNG both carry the edited rule.
  var baseSeedParams = seedParams;
  seedParams = function () {
    var sp = baseSeedParams();
    var enc = encodeEdits(); if (enc) sp.set("edits", enc);
    var c = activeCustom(); if (c) sp.set("own", c);
    return sp;
  };

  function renderInstruction(info) {
    var box = $("instruction-text"); box.textContent = "";
    var custom = activeCustom();
    var parts = RC.instructionParts(info.rule.id, activeParams(), state.seed, custom);
    if (custom) {
      var q1 = document.createElement("span"); q1.className = "own-text"; q1.textContent = "\u201C" + custom + "\u201D"; box.appendChild(q1);
      var tag = document.createElement("span"); tag.className = "own-by"; tag.textContent = " Your rule, after Sol LeWitt."; box.appendChild(tag);
    } else {
      parts.forEach(function (pt, i) {
        if (pt.t === "text") { box.appendChild(document.createTextNode(pt.s)); return; }
        var b = document.createElement("button");
        // Changed words keep the normal tappable style; data-changed only marks them.
        b.type = "button"; b.className = "tok"; if (pt.changed) b.dataset.changed = "1"; b.dataset.tok = pt.k;
        // Glue punctuation that follows the word to it, so a line never starts with a comma.
        var nx = parts[i + 1], punct = "";
        if (nx && nx.t === "text") { var pm = /^[,.;:!?]+/.exec(nx.s); if (pm) { punct = pm[0]; nx.s = nx.s.slice(punct.length); } }
        b.textContent = pt.s; if (punct) { var pu = document.createElement("span"); pu.className = "tok-punct"; pu.textContent = punct; b.appendChild(pu); }
        b.setAttribute("aria-haspopup", "dialog");
        b.setAttribute("aria-label", RC.TOKENS[info.rule.id][pt.k].name + ": " + pt.s + ". Tap to change.");
        box.appendChild(b);
      });
    }
    var edited = isEdited();
    $("reset-rule").hidden = !edited;
    $("write-own").textContent = custom ? "Edit your rule" : "Write your own";
    var hint = $("edit-hint");
    if (custom) {
      var unk = state.own[info.rule.id].unknown || [];
      hint.textContent = unk.length ? "Drawn as Rule " + info.rule.no + ". Not used: " + unk.join(", ") + "." : "Drawn as Rule " + info.rule.no + ", " + info.rule.name.toLowerCase() + ".";
    } else hint.textContent = edited ? "Changed from LeWitt's original. Reset brings it back." : "Tap any highlighted word to change LeWitt's rule.";
  }

  // Token picker
  var tokSheet = $("tok-sheet"), tokKey = "";
  function openTok(k) {
    tokKey = k;
    var id = state.rule, t = RC.TOKENS[id][k], cur = activeParams()[k];
    $("tok-h").textContent = t.name;
    var wrap = $("tok-opts"); wrap.textContent = "";
    t.opts.forEach(function (o) {
      var b = document.createElement("button"); b.type = "button"; b.className = "tok-opt" + (o.v === cur ? " on" : "");
      b.setAttribute("aria-pressed", o.v === cur ? "true" : "false");
      b.textContent = o.label || o.short;
      if (o.v === t.def) { var sm = document.createElement("small"); sm.textContent = "Original"; b.appendChild(sm); }
      b.addEventListener("click", function () { setTok(k, o.v); closeTok(); });
      wrap.appendChild(b);
    });
    var ob = document.querySelector('#instruction-text .tok[data-tok="' + k + '"]'); if (ob) ob.classList.add("open");
    if (typeof tokSheet.showModal === "function") tokSheet.showModal(); else tokSheet.setAttribute("open", "");
  }
  function closeTok() { if (typeof tokSheet.close === "function") tokSheet.close(); else tokSheet.removeAttribute("open"); clearTokOpen(); }
  function clearTokOpen() { document.querySelectorAll("#instruction-text .tok.open").forEach(function (x) { x.classList.remove("open"); }); }
  tokSheet.addEventListener("close", clearTokOpen);
  function setTok(k, v) {
    var id = state.rule;
    // Changing a word in your own rule moves it onto the highlighted sentence, so the change is visible.
    var p = activeParams(); p[k] = v;
    if (state.own[id]) delete state.own[id];
    state.edits[id] = p;
    syncEngine(); draw(true);
  }
  $("instruction-text").addEventListener("click", function (e) { var b = e.target.closest && e.target.closest(".tok"); if (b) openTok(b.dataset.tok); });
  $("tok-close").addEventListener("click", closeTok);
  tokSheet.addEventListener("click", function (e) { if (e.target === tokSheet) closeTok(); });

  // Write your own
  var ownSheet = $("own-sheet"), ownArea = $("own-text"), ownBase = "", ownTimer = 0, ownStart = "";
  function ownKey(pr) { var p = RC.cleanParams(pr.rule, pr.params); return pr.rule + "|" + Object.keys(p).sort().map(function (k) { return k + "=" + p[k]; }).join(",") + "|" + (pr.palette || state.palette); }
  function currentKey() { return ownKey({ rule: state.rule, params: activeParams(), palette: null }); }
  function readOwn() {
    var text = ownArea.value.replace(/\s+/g, " ").trim();
    var out = $("own-read"); out.textContent = "";
    if (!text) { out.textContent = "Write an instruction to see it drawn."; return null; }
    var pr = RC.parseRule(text, ownBase);
    var rule = RC.RULES.filter(function (r) { return r.id === pr.rule; })[0];
    var l1 = document.createElement("p"); l1.className = "own-as";
    l1.textContent = pr.matchedRule ? "Drawn as Rule " + rule.no + ", " + rule.name.toLowerCase() + "." : "Drawn as Rule " + rule.no + ". Name a shape, like arcs, bands, waves or circles, to pick another rule.";
    out.appendChild(l1);
    var l2 = document.createElement("p"); l2.className = "own-instr"; l2.textContent = RC.instructionText(pr.rule, pr.params, state.seed, "");
    out.appendChild(l2);
    if (pr.palette) { var pn = RC.findPalette(pr.palette).name; var l4 = document.createElement("p"); l4.className = "own-pal"; l4.textContent = "Palette: " + pn + "."; out.appendChild(l4); }
    if (pr.unknown.length) { var l3 = document.createElement("p"); l3.className = "own-unk"; l3.textContent = "Not used: " + pr.unknown.join(", ") + ". Try a shape, direction, count, size or color."; out.appendChild(l3); }
    if (ownStart && ownKey(pr) === ownStart) { var l5 = document.createElement("p"); l5.className = "own-same"; l5.textContent = "This reads the same as the card you started from, so the drawing stays the same. Try a shape, direction, count, size or color."; out.appendChild(l5); }
    return { text: text, pr: pr };
  }
  function applyOwn() {
    var r = readOwn(); if (!r) return;
    var id = r.pr.rule;
    state.rule = id;
    if (r.pr.palette) {
      state.palette = r.pr.palette;
      var pr_ = document.querySelector('input[name="palette"][value="' + state.palette + '"]'); if (pr_) pr_.checked = true;
    }
    var bare = function (t) { return t.replace(/\s*\(seed \d+\)\.?\s*$/, "").replace(/\.$/, "").trim().toLowerCase(); };
    if (RC.isOriginal(id, r.pr.params) && bare(r.text) === bare(RC.instructionText(id, null, state.seed, ""))) {
      delete state.own[id]; delete state.edits[id];
      var rb = document.querySelector('input[name="rule"][value="' + id + '"]'); if (rb) rb.checked = true;
      syncEngine(); draw(true); return;
    }
    state.own[id] = { text: r.text, params: r.pr.params, unknown: r.pr.unknown };
    var radio = document.querySelector('input[name="rule"][value="' + id + '"]'); if (radio) radio.checked = true;
    syncEngine(); draw(true);
  }
  function openOwn() {
    ownBase = state.rule;
    ownStart = currentKey();
    ownArea.value = activeCustom() || RC.instructionText(state.rule, activeParams(), state.seed, "").replace(/ \(seed \d+\)\.$/, ".");
    readOwn();
    if (typeof ownSheet.showModal === "function") ownSheet.showModal(); else ownSheet.setAttribute("open", "");
    setTimeout(function () { ownArea.focus(); }, 50);
  }
  function closeOwn() { if (typeof ownSheet.close === "function") ownSheet.close(); else ownSheet.removeAttribute("open"); }
  $("write-own").addEventListener("click", openOwn);
  ownArea.addEventListener("input", function () { clearTimeout(ownTimer); ownTimer = setTimeout(applyOwn, 350); readOwn(); });
  $("own-done").addEventListener("click", function () { applyOwn(); closeOwn(); });
  ownSheet.addEventListener("close", function () { applyOwn(); });
  function resetRule() {
    var id = state.rule;
    delete state.edits[id]; delete state.own[id];
    syncEngine(); draw(true);
  }
  $("own-reset").addEventListener("click", function () { resetRule(); closeOwn(); });
  $("reset-rule").addEventListener("click", resetRule);

  // Saved PNG: add the share link (with the edited rule) as a tEXt chunk, so the file carries the rule that made it.
  var CRC_T = null;
  function crc32(bytes) {
    if (!CRC_T) { CRC_T = new Uint32Array(256); for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; CRC_T[n] = c >>> 0; } }
    var crc = 0xFFFFFFFF;
    for (var i = 0; i < bytes.length; i++) crc = CRC_T[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }
  function pngWithLink(blob, link) {
    return blob.arrayBuffer().then(function (buf) {
      var src = new Uint8Array(buf), key = "Holiday Cards link", data = [];
      for (var i = 0; i < key.length; i++) data.push(key.charCodeAt(i));
      data.push(0);
      for (var j = 0; j < link.length; j++) { var cc = link.charCodeAt(j); if (cc > 255) return blob; data.push(cc); }
      var chunk = new Uint8Array(12 + data.length), dv = new DataView(chunk.buffer);
      dv.setUint32(0, data.length); chunk.set([0x74, 0x45, 0x58, 0x74], 4); chunk.set(data, 8);
      dv.setUint32(8 + data.length, crc32(chunk.subarray(4, 8 + data.length)));
      // insert before IEND (last 12 bytes)
      var end = src.length - 12;
      var out = new Uint8Array(src.length + chunk.length);
      out.set(src.subarray(0, end), 0); out.set(chunk, end); out.set(src.subarray(end), end + chunk.length);
      return new Blob([out], { type: "image/png" });
    }, function () { return blob; });
  }

  syncEngine();

  function option(group, item, label, extra) {
    var wrap = document.createElement("label"); wrap.className = "opt";
    var input = document.createElement("input");
    input.type = "radio"; input.name = group; input.value = item.id; input.checked = state[group] === item.id;
    var span = document.createElement("span");
    span.innerHTML = extra + label;
    wrap.appendChild(input); wrap.appendChild(span);
    input.addEventListener("change", function () { state[group] = item.id; syncEngine(); draw(true); });
    return wrap;
  }
  RC.RULES.forEach(function (rule) { $("rules").appendChild(option("rule", rule, rule.short + "<small>RULE " + rule.no + "</small>", "")); });
  RC.PALETTES.forEach(function (p) {
    var sw = '<span class="sw" aria-hidden="true">' + p.colors.slice(0, 3).map(function (c) { return '<i style="background:' + c + '"></i>'; }).join("") + "</span>";
    $("palettes").appendChild(option("palette", p, p.name, sw));
  });
  $("to").value = state.to; $("msg").value = state.msg; $("seed").value = state.seed;
  $("from").value = state.from; $("brand").checked = state.brand;
  // Tap the name field and the placeholder name is selected, so typing replaces it.
  $("to").addEventListener("focus", function (e) { var t = e.target; if (t.value === "Jordan Rivera") setTimeout(function () { t.select(); }, 0); });

  var INSPIRED_LABEL = { flowers: "Lines in Four Directions in Flowers (1981, Philadelphia)", wd130: "Wall Drawing 130 (1972)", wd391: "Wall Drawing 391 (1983)", wd289: "Wall Drawing 289 (1976)", wd46: "Wall Drawing 46 (1970)", wd351: "On a Blue Ceiling, Wall Drawing No. 351 (1981, Philadelphia)" };

  function validSeed(s) { return /^\d{1,6}$/.test(s) && Number(s) >= 1; }
  function setStatus(text, kind, el) { el = el || status; el.textContent = text; el.className = "status" + (kind ? " " + kind : ""); }
  function seedParams() {
    var o = { to: state.to, msg: state.msg, rule: state.rule, palette: state.palette, seed: state.seed };
    if (state.from.trim()) o.from = state.from.trim();
    if (!state.brand) o.brand = "0";
    return new URLSearchParams(o);
  }
  function seedLink() { var path = location.pathname.replace(/index\.html$/, "").replace(/\/?$/, "/"); return location.origin + path + "?" + seedParams().toString(); }
  function syncUrl() { history.replaceState(null, "", "?" + seedParams().toString()); }
  function marks(n, total) { $("marks").textContent = n === total ? total + " marks" : (mobile.matches ? n + "/" + total : "Placing " + n + " of " + total) ; if (n !== total && mobile.matches) $("marks").textContent += " marks"; }
  function inspired(rule) {
    var box = $("inspired"); box.textContent = "";
    if (!rule.inspiredBy) return;
    box.appendChild(document.createTextNode("Inspired by "));
    var a = document.createElement("a"); a.href = "#" + rule.inspiredBy; a.textContent = INSPIRED_LABEL[rule.inspiredBy]; box.appendChild(a); box.appendChild(document.createTextNode("."));
  }
  function chip(id, key, value, swatches) {
    var c = $(id); c.textContent = "";
    var k = document.createElement("span"); k.className = "k"; k.textContent = key; c.appendChild(k);
    if (swatches) {
      var sw = document.createElement("span"); sw.className = "sw"; sw.setAttribute("aria-hidden", "true");
      swatches.slice(0, 3).forEach(function (col) { var i = document.createElement("i"); i.style.background = col; sw.appendChild(i); });
      c.appendChild(sw);
    }
    var v = document.createElement("span"); v.className = "v"; v.textContent = value; c.appendChild(v);
  }
  function chips(info) {
    var to = state.to.trim();
    chip("chip-to", "For", to || "no name");
    $("chip-to").hidden = false;
    chip("chip-palette", "", info.palette.name, info.palette.colors);
    chip("chip-seed", "Seed", state.seed);
  }

  var job = null;
  // art = true: the rule, palette or seed changed, so place every mark again (animated).
  // art = false: only the words changed, so repaint at once.
  function draw(art) {
    var ok = validSeed(state.seed);
    $("seed").setAttribute("aria-invalid", ok ? "false" : "true");
    $("seed-error").hidden = ok;
    $("save").disabled = !ok; $("share").disabled = !ok;
    if (!ok) { setStatus("Use a whole number from 1 to 999999 for the seed.", "bad"); return; }
    if (status.classList.contains("bad")) setStatus("", "");
    syncUrl();
    if (job && !job.isDone()) { art = true; }
    if (job) job.cancel();
    var info;
    if (!art || reduce) {
      info = RC.render(canvas, previewOpts()); job = null;
      frame.dataset.state = "ready"; marks(info.ops.length, info.ops.length);
    } else {
      frame.dataset.state = "drawing";
      job = RC.animate(canvas, previewOpts(), DRAW_MS, function (p) { frame.dataset.state = "ready"; marks(p.ops.length, p.ops.length); }, marks);
      info = job.plan; marks(0, info.ops.length);
    }
    frame.style.background = info.palette.bg; // frame fill matches the card paper
    renderInstruction(info);
    $("rule-name").textContent = "Rule " + info.rule.no;
    chips(info);
    inspired(info.rule);
    canvas.setAttribute("aria-label", "Holiday card. " + info.rule.name + " in the " + info.palette.name + " palette, seed " + state.seed + (state.to.trim() ? ", for " + state.to.trim() : "") + ".");
  }

  $("to").addEventListener("input", function (e) { state.to = e.target.value; draw(false); });
  $("msg").addEventListener("input", function (e) { state.msg = e.target.value; draw(false); });
  $("from").addEventListener("input", function (e) { state.from = e.target.value; draw(false); });
  $("brand").addEventListener("change", function (e) { state.brand = e.target.checked; draw(false); });
  $("seed").addEventListener("input", function (e) { state.seed = e.target.value.trim(); draw(true); });
  $("shuffle").addEventListener("click", function () {
    state.seed = String(1 + Math.floor(Math.random() * 999999));
    $("seed").value = state.seed; setStatus("", ""); draw(true);
  });
  $("replay").addEventListener("click", function () { draw(true); });

  // Palette chip opens a compact palette picker.
  var palSheet = $("pal-sheet");
  function openPal() {
    var wrap = $("pal-opts"); wrap.textContent = "";
    RC.PALETTES.forEach(function (pl) {
      var b = document.createElement("button"); b.type = "button"; b.className = "pal-opt" + (pl.id === state.palette ? " on" : "");
      b.setAttribute("aria-pressed", pl.id === state.palette ? "true" : "false");
      var sw = document.createElement("span"); sw.className = "sw"; sw.setAttribute("aria-hidden", "true");
      var bg = document.createElement("i"); bg.style.background = pl.bg; sw.appendChild(bg);
      pl.colors.slice(0, 4).forEach(function (c) { var i = document.createElement("i"); i.style.background = c; sw.appendChild(i); });
      b.appendChild(sw);
      var t = document.createElement("span"); t.textContent = pl.name; b.appendChild(t);
      b.addEventListener("click", function () {
        state.palette = pl.id;
        var radio = document.querySelector('input[name="palette"][value="' + pl.id + '"]'); if (radio) radio.checked = true;
        draw(true);
        if (typeof palSheet.close === "function") palSheet.close(); else palSheet.removeAttribute("open");
      });
      wrap.appendChild(b);
    });
    if (typeof palSheet.showModal === "function") palSheet.showModal(); else palSheet.setAttribute("open", "");
  }
  $("chip-palette").addEventListener("click", openPal);
  $("pal-close").addEventListener("click", function () { if (typeof palSheet.close === "function") palSheet.close(); else palSheet.removeAttribute("open"); });
  palSheet.addEventListener("click", function (e) { if (e.target === palSheet) $("pal-close").click(); });


  // Preview draws exactly what render() exports: no edit hints on the card.
  function previewOpts() { var o = {}; for (var k in state) o[k] = state[k]; return o; }

  function openDlg(d) { if (typeof d.showModal === "function") d.showModal(); else d.setAttribute("open", ""); }
  // Name sheet
  var toSheet = $("to-sheet"), toEdit = $("to-edit");
  function openTo() {
    toEdit.value = state.to;
    openDlg(toSheet);
    setTimeout(function () { toEdit.focus(); toEdit.select(); }, 60);
  }
  toEdit.addEventListener("input", function () { state.to = toEdit.value; $("to").value = state.to; draw(false); });
  $("chip-to").addEventListener("click", openTo);
  toSheet.addEventListener("close", function () { toEdit.blur(); });

  // Seed sheet
  var seedSheet = $("seed-sheet"), seedEdit = $("seed-edit");
  function openSeed() {
    seedEdit.value = state.seed;
    seedEdit.setAttribute("aria-invalid", "false"); $("seed-edit-error").hidden = true;
    openDlg(seedSheet);
    setTimeout(function () { seedEdit.focus(); seedEdit.select(); }, 60);
  }
  seedEdit.addEventListener("input", function () {
    var v = seedEdit.value.trim(), ok = validSeed(v);
    seedEdit.setAttribute("aria-invalid", ok ? "false" : "true"); $("seed-edit-error").hidden = ok;
    if (!ok) return;
    state.seed = v; $("seed").value = v; draw(true);
  });
  $("seed-dice").addEventListener("click", function () {
    var n = String(1 + Math.floor(Math.random() * 999999));
    state.seed = n; seedEdit.value = n; $("seed").value = n;
    seedEdit.setAttribute("aria-invalid", "false"); $("seed-edit-error").hidden = true;
    draw(true);
  });
  $("chip-seed").addEventListener("click", openSeed);
  seedSheet.addEventListener("close", function () {
    seedEdit.blur();
    if (!validSeed(state.seed)) { state.seed = $("seed").value = "1217"; draw(true); }
  });
  // Keep the sheets in step when the form fields change the same values.
  $("seed").addEventListener("input", function () { if (seedSheet.open) seedEdit.value = state.seed; });


  // Mobile tabs: one group of settings at a time, so the prompt and the card stay on screen.
  var tabs = Array.prototype.slice.call(document.querySelectorAll(".tab"));
  function showTab(name, focus) {
    tabs.forEach(function (t) {
      var on = t.dataset.tab === name;
      t.setAttribute("aria-selected", on ? "true" : "false");
      t.tabIndex = on ? 0 : -1;
      $("grp-" + t.dataset.tab).classList.toggle("is-active", on);
      if (on && focus) t.focus();
    });
  }
  tabs.forEach(function (t, i) {
    t.addEventListener("click", function () { showTab(t.dataset.tab); });
    t.addEventListener("keydown", function (e) {
      var d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (!d) return;
      e.preventDefault();
      showTab(tabs[(i + d + tabs.length) % tabs.length].dataset.tab, true);
    });
  });
  showTab("rule");
  // On phones the settings are tabs; on desktop they are a plain form, so drop tab roles there.
  function syncRoles() {
    var m = mobile.matches;
    $("tabs").setAttribute("role", m ? "tablist" : "presentation");
    tabs.forEach(function (t) { if (m) t.setAttribute("role", "tab"); else { t.removeAttribute("role"); t.removeAttribute("aria-selected"); } });
    ["text", "rule", "palette", "seed"].forEach(function (g) {
      var el = $("grp-" + g);
      if (m) { el.setAttribute("role", "tabpanel"); } else { el.removeAttribute("role"); }
    });
  }
  syncRoles();
  if (mobile.addEventListener) mobile.addEventListener("change", syncRoles);
  // Enter in a text field closes the phone keyboard instead of doing nothing.
  ["to", "msg", "from", "seed"].forEach(function (id) {
    $(id).addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); e.target.blur(); } });
  });

  // Keyboard on phones: keep the studio one screen tall inside the visible area.
  if (window.visualViewport) {
    var fitViewport = function () {
      if (!mobile.matches) { document.documentElement.style.removeProperty("--vvh"); return; }
      var vv = window.visualViewport;
      if (vv.height < window.innerHeight - 80) document.documentElement.style.setProperty("--vvh", vv.height + "px");
      else document.documentElement.style.removeProperty("--vvh");
    };
    window.visualViewport.addEventListener("resize", fitViewport);
  }

  function fileName() { return "card-" + state.rule + "-" + state.palette + "-" + state.seed + ".png"; }
  // Always export the finished card, even if the preview is still drawing.
  var blobCache = { key: "", blob: null };
  function cacheKey() { return seedParams().toString(); }
  function makeBlob() {
    return new Promise(function (resolve) {
      if (blobCache.key === cacheKey() && blobCache.blob) { resolve(blobCache.blob); return; }
      var off = document.createElement("canvas"); off.width = canvas.width; off.height = canvas.height;
      RC.render(off, state);
      var key = cacheKey();
      off.toBlob(function (blob) {
        if (!blob) { resolve(blob); return; }
        pngWithLink(blob, seedLink()).then(function (b2) { blobCache = { key: key, blob: b2 }; resolve(b2); });
      }, "image/png");
    });
  }
  // Warm the PNG after each change so Share can open the share sheet straight from the tap (iOS needs a fresh user gesture).
  var warmTimer = 0;
  function warm() { clearTimeout(warmTimer); warmTimer = setTimeout(function () { if (validSeed(state.seed)) makeBlob(); }, 400); }
  function cachedBlob() { return blobCache.key === cacheKey() ? blobCache.blob : null; }

  function downloadBlob(blob) {
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = fileName();
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  }
  var ua = navigator.userAgent || "";
  var isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

  function canShareFiles(file) {
    try { return !!(navigator.share && navigator.canShare && navigator.canShare({ files: [file] })); } catch (e) { return false; }
  }
  function probeFile() { return new File([new Blob(["x"], { type: "image/png" })], "card.png", { type: "image/png" }); }
  var filesShareable = canShareFiles(probeFile());
  var linkShareable = !!navigator.share;

  function shareText() { return "A holiday card made from a written rule. Same seed, same card: " + seedLink(); }

  // Share the PNG (plus the seed link) through the system share sheet. Resolves "shared", "cancelled" or "unsupported".
  function shareFile(blob) {
    var file = new File([blob], fileName(), { type: "image/png" });
    if (canShareFiles(file)) {
      return navigator.share({ files: [file], title: "A holiday card from Proof", text: shareText() })
        .then(function () { return "shared"; }, function (err) { return err && err.name === "AbortError" ? "cancelled" : "failed"; });
    }
    if (linkShareable) {
      return navigator.share({ title: "A holiday card from Proof", text: "A holiday card made from a written rule. Same seed, same card.", url: seedLink() })
        .then(function () { return "shared"; }, function (err) { return err && err.name === "AbortError" ? "cancelled" : "failed"; });
    }
    return Promise.resolve("unsupported");
  }

  function copyLink(el) {
    var url = seedLink();
    var done = function () { setStatus("Seed link copied. It opens this exact card.", "ok", el); };
    var fallback = function () { window.prompt("Copy this seed link", url); };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(url).then(done, fallback);
    else fallback();
  }

  // Long-press fallback: show the finished PNG so it can be saved to Photos.
  var sheet = $("save-sheet"), sheetImg = $("save-img"), sheetUrl = "";
  function openSheet(blob, tip) {
    if (sheetUrl) URL.revokeObjectURL(sheetUrl);
    sheetUrl = URL.createObjectURL(blob);
    sheetImg.src = sheetUrl;
    $("save-tip").textContent = tip;
    var link = $("save-link"); link.href = seedLink(); link.textContent = seedLink().replace(/^https?:\/\//, "");
    $("save-share").hidden = !filesShareable;
    setStatus("", "", $("save-status"));
    if (typeof sheet.showModal === "function") sheet.showModal(); else sheet.setAttribute("open", "");
  }
  function closeSheet() { if (typeof sheet.close === "function") sheet.close(); else sheet.removeAttribute("open"); }
  $("save-close").addEventListener("click", closeSheet);
  sheet.addEventListener("click", function (e) { if (e.target === sheet) closeSheet(); });
  $("save-copy").addEventListener("click", function () { copyLink($("save-status")); });
  $("save-share").addEventListener("click", function () {
    var blob = cachedBlob();
    if (!blob) return;
    shareFile(blob).then(function (r) { if (r === "shared") setStatus("Shared.", "ok", $("save-status")); });
  });

  function withBlob(fn) {
    if (!validSeed(state.seed)) return;
    var b = cachedBlob();
    if (b) { fn(b); return; }
    makeBlob().then(function (blob) { if (!blob) { setStatus("Could not make the PNG. Try again.", "bad"); return; } fn(blob); });
  }

  $("share").addEventListener("click", function () {
    withBlob(function (blob) {
      shareFile(blob).then(function (r) {
        if (r === "shared") setStatus("Shared, with the seed link.", "ok");
        else if (r === "cancelled") setStatus("", "");
        else { copyLink(); }
      });
    });
  });

  $("save").addEventListener("click", function () {
    withBlob(function (blob) {
      if (isIOS) {
        // iOS ignores the download attribute for reliable Photos saving, so use the share sheet (Save Image) and offer long-press.
        var file = new File([blob], fileName(), { type: "image/png" });
        if (canShareFiles(file)) {
          navigator.share({ files: [file], title: "A holiday card from Proof" }).then(function () {
            setStatus("Done. Save Image puts it in Photos.", "ok");
          }, function (err) {
            if (err && err.name === "AbortError") return;
            openSheet(blob, "Touch and hold the card, then tap Save to Photos.");
          });
        } else {
          openSheet(blob, "Touch and hold the card, then tap Save to Photos.");
        }
        return;
      }
      downloadBlob(blob);
      setStatus("Saved " + fileName(), "ok");
    });
  });

  // Keep the PNG warm.
  var origDraw = draw;
  draw = function (art) { origDraw(art); warm(); };

  var fonts = document.fonts ? Promise.all([document.fonts.load("800 76px Inter"), document.fonts.load("500 46px Inter"), document.fonts.load("500 24px 'Fira Code'")]) : Promise.resolve();
  fonts.then(function () { RC.whenWordmark(function () { blobCache = { key: "", blob: null }; draw(true); }); }, function () { RC.whenWordmark(function () { draw(true); }); });

  // Inspiration and footer open in a dialog, so the card and controls fit one screen.
  var inspoDlg = $("inspo-dialog");
  function openInspo(hash) {
    if (typeof inspoDlg.showModal === "function") { if (!inspoDlg.open) inspoDlg.showModal(); } else inspoDlg.setAttribute("open", "");
    if (hash) { var t = document.getElementById(hash); if (t) t.scrollIntoView({ block: "start" }); }
  }
  function closeInspo() { if (typeof inspoDlg.close === "function") inspoDlg.close(); else inspoDlg.removeAttribute("open"); }
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]'); if (!a) return;
    var id = a.getAttribute("href").slice(1); if (!id || id === "controls") return;
    if (!inspoDlg.contains(document.getElementById(id) || inspoDlg)) return;
    e.preventDefault(); openInspo(id);
  });
  $("inspo-close").addEventListener("click", closeInspo);
  inspoDlg.addEventListener("click", function (e) { if (e.target === inspoDlg) closeInspo(); });
  if (location.hash && location.hash.length > 1 && inspoDlg.contains(document.getElementById(location.hash.slice(1)) || inspoDlg)) openInspo(location.hash.slice(1));

  // Title row: top of the form panel on desktop, a slim row above the card on phones.
  var titleRow = document.querySelector(".panel-title"), panelEl = $("controls"), studioEl = document.querySelector(".studio");
  var desktopQ = window.matchMedia("(min-width: 901px)");
  function placeTitle() {
    if (desktopQ.matches) { if (titleRow.parentNode !== panelEl) panelEl.insertBefore(titleRow, panelEl.firstChild); }
    else if (titleRow.parentNode !== studioEl) studioEl.insertBefore(titleRow, studioEl.querySelector(".layout"));
  }
  placeTitle();
  if (desktopQ.addEventListener) desktopQ.addEventListener("change", placeTitle);
})();
