(function () {
  "use strict";
  var RC = window.RuleCards;
  var $ = function (id) { return document.getElementById(id); };
  var canvas = $("card"), frame = $("frame"), status = $("status");
  var state = { to: "Jordan Rivera", msg: "Warm wishes for the new year", rule: "lines", palette: "proof", seed: "1217" };
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var DRAW_MS = 2600;

  var q = new URLSearchParams(location.search);
  ["to", "msg", "rule", "palette", "seed"].forEach(function (k) { if (q.has(k)) state[k] = q.get(k).slice(0, 40); });
  if (!RC.RULES.some(function (r) { return r.id === state.rule; })) state.rule = "lines";
  if (!RC.PALETTES.some(function (p) { return p.id === state.palette; })) state.palette = "proof";
  if (q.get("motion") === "off") reduce = true;

  function option(group, item, label, extra) {
    var wrap = document.createElement("label"); wrap.className = "opt";
    var input = document.createElement("input");
    input.type = "radio"; input.name = group; input.value = item.id; input.checked = state[group] === item.id;
    var span = document.createElement("span");
    span.innerHTML = extra + label;
    wrap.appendChild(input); wrap.appendChild(span);
    input.addEventListener("change", function () { state[group] = item.id; draw(true); });
    return wrap;
  }
  RC.RULES.forEach(function (rule) { $("rules").appendChild(option("rule", rule, rule.short + "<small>RULE " + rule.no + "</small>", "")); });
  RC.PALETTES.forEach(function (p) {
    var sw = '<span class="sw" aria-hidden="true">' + p.colors.slice(0, 3).map(function (c) { return '<i style="background:' + c + '"></i>'; }).join("") + "</span>";
    $("palettes").appendChild(option("palette", p, p.name, sw));
  });
  $("to").value = state.to; $("msg").value = state.msg; $("seed").value = state.seed;
  // Tap the name field and the placeholder name is selected, so typing replaces it.
  $("to").addEventListener("focus", function (e) { var t = e.target; if (t.value === "Jordan Rivera") setTimeout(function () { t.select(); }, 0); });

  var INSPIRED_LABEL = { flowers: "Lines in Four Directions in Flowers (1981, Philadelphia)", wd130: "Wall Drawing 130 (1972)", wd391: "Wall Drawing 391 (1983)", wd289: "Wall Drawing 289 (1976)", wd46: "Wall Drawing 46 (1970)", wd351: "On a Blue Ceiling, Wall Drawing No. 351 (1981, Philadelphia)" };

  function validSeed(s) { return /^\d{1,6}$/.test(s) && Number(s) >= 1; }
  function setStatus(text, kind) { status.textContent = text; status.className = "status" + (kind ? " " + kind : ""); }
  function syncUrl() {
    var p = new URLSearchParams({ to: state.to, msg: state.msg, rule: state.rule, palette: state.palette, seed: state.seed });
    history.replaceState(null, "", "?" + p.toString());
  }
  function marks(n, total) { $("marks").textContent = n === total ? total + " marks placed" : "Placing " + n + " of " + total + " marks"; }
  function inspired(rule) {
    var box = $("inspired"); box.textContent = "";
    if (!rule.inspiredBy) return;
    box.appendChild(document.createTextNode("Inspired by "));
    var a = document.createElement("a"); a.href = "#" + rule.inspiredBy; a.textContent = INSPIRED_LABEL[rule.inspiredBy]; box.appendChild(a); box.appendChild(document.createTextNode("."));
  }

  var job = null;
  // art = true: the rule, palette or seed changed, so place every mark again (animated).
  // art = false: only the words changed, so repaint at once.
  function draw(art) {
    var ok = validSeed(state.seed);
    $("seed").setAttribute("aria-invalid", ok ? "false" : "true");
    $("seed-error").hidden = ok;
    $("download").disabled = !ok; $("share").disabled = !ok;
    if (!ok) { setStatus("", ""); return; }
    syncUrl();
    if (job && !job.isDone()) { art = true; }
    if (job) job.cancel();
    var info;
    if (!art || reduce) {
      info = RC.render(canvas, state); job = null;
      frame.dataset.state = "ready"; marks(info.ops.length, info.ops.length);
    } else {
      frame.dataset.state = "drawing";
      job = RC.animate(canvas, state, DRAW_MS, function (p) { frame.dataset.state = "ready"; marks(p.ops.length, p.ops.length); }, marks);
      info = job.plan; marks(0, info.ops.length);
    }
    $("instruction-text").textContent = info.instruction;
    inspired(info.rule);
    canvas.setAttribute("aria-label", "Holiday card. " + info.rule.name + " in the " + info.palette.name + " palette, seed " + state.seed + (state.to.trim() ? ", for " + state.to.trim() : "") + ".");
  }

  $("to").addEventListener("input", function (e) { state.to = e.target.value; draw(false); });
  $("msg").addEventListener("input", function (e) { state.msg = e.target.value; draw(false); });
  $("seed").addEventListener("input", function (e) { state.seed = e.target.value.trim(); draw(true); });
  $("shuffle").addEventListener("click", function () {
    state.seed = String(1 + Math.floor(Math.random() * 999999));
    $("seed").value = state.seed; setStatus("", ""); draw(true);
  });
  $("replay").addEventListener("click", function () { draw(true); });

  function fileName() { return "card-" + state.rule + "-" + state.palette + "-" + state.seed + ".png"; }
  // Always export the finished card, even if the preview is still drawing.
  function makeBlob() {
    return new Promise(function (resolve) {
      var off = document.createElement("canvas"); off.width = canvas.width; off.height = canvas.height;
      RC.render(off, state); off.toBlob(resolve, "image/png");
    });
  }
  function saveBlob(blob) {
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = fileName();
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
    setStatus("Saved " + fileName(), "ok");
  }

  $("download").addEventListener("click", function () {
    if (!validSeed(state.seed)) return;
    makeBlob().then(function (blob) { if (!blob) { setStatus("Could not make the PNG. Try again.", "bad"); return; } saveBlob(blob); });
  });

  // Web Share with the PNG where the browser supports files; otherwise the Share button stays hidden and Download is the main action.
  function canShareFiles() {
    try { return !!(navigator.share && navigator.canShare && navigator.canShare({ files: [new File([new Blob(["x"])], "card.png", { type: "image/png" })] })); } catch (e) { return false; }
  }
  if (canShareFiles()) {
    $("share").hidden = false;
    $("download").classList.remove("primary");
    $("share").addEventListener("click", function () {
      if (!validSeed(state.seed)) return;
      makeBlob().then(function (blob) {
        if (!blob) { setStatus("Could not make the PNG. Try again.", "bad"); return; }
        var file = new File([blob], fileName(), { type: "image/png" });
        if (!navigator.canShare({ files: [file] })) { saveBlob(blob); return; }
        navigator.share({ files: [file], title: "A holiday card from Holiday Cards", text: "Made from a written rule. Same seed, same card." })
          .then(function () { setStatus("Shared.", "ok"); })
          .catch(function (err) { if (err && err.name === "AbortError") return; saveBlob(blob); });
      });
    });
  }

  $("copy").addEventListener("click", function () {
    var url = location.href;
    var done = function () { setStatus("Link copied. It opens this exact card.", "ok"); };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(url).then(done, function () { window.prompt("Copy this link", url); });
    else window.prompt("Copy this link", url);
  });

  var fonts = document.fonts ? Promise.all([document.fonts.load("800 76px Inter"), document.fonts.load("500 46px Inter"), document.fonts.load("500 24px 'Fira Code'")]) : Promise.resolve();
  fonts.then(function () { draw(true); }, function () { draw(true); });
})();
