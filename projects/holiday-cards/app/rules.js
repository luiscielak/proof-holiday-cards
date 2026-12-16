/* Holiday Cards drawing engine.
   Each rule is a written instruction (shown to the user) plus a function that carries it out.
   A rule does not draw directly. It plans a list of marks (ops), the way a drafter reads a wall
   drawing's instructions before starting. The planner can then place every mark at once (for the
   PNG) or one batch per frame (for the animated preview). All randomness comes from a seeded PRNG,
   so the same rule + palette + seed always plans the same marks. */
(function (global) {
  "use strict";

  function hash(str) {
    var h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (var i = 0; i < str.length; i++) {
      var ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (h1 ^ h2) >>> 0;
  }
  function rng(seed) {
    var a = seed >>> 0;
    var r = function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    r.int = function (lo, hi) { return lo + Math.floor(r() * (hi - lo + 1)); };
    r.pick = function (arr) { return arr[Math.floor(r() * arr.length)]; };
    r.shuffle = function (arr) { for (var i = arr.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)); var t = arr[i]; arr[i] = arr[j]; arr[j] = t; } return arr; };
    return r;
  }

  var PALETTES = [
    { id: "proof",     name: "Proof",     bg: "#F6F4EF", ink: "#111111", colors: ["#111111", "#FEF852", "#FF5FA2", "#3B6CFF"] },
    { id: "primary",   name: "Primary",   bg: "#FFFFFF", ink: "#111111", colors: ["#D7263D", "#F4C20D", "#1B4FBF", "#111111"] },
    { id: "evergreen", name: "Evergreen", bg: "#FBF4E9", ink: "#16302B", colors: ["#1F5C3F", "#C8102E", "#D9A441", "#16302B"] },
    { id: "frost",     name: "Frost",     bg: "#0E1E3A", ink: "#F4F7FB", colors: ["#F4F7FB", "#9CC9F5", "#5B8DEF", "#C9B8FF"] },
    { id: "candy",     name: "Candy",     bg: "#FFF6F6", ink: "#3A0D12", colors: ["#E23B4E", "#FFFFFF", "#FF9DB0", "#3A0D12"] },
    { id: "midnight",  name: "Midnight",  bg: "#111111", ink: "#F6F4EF", colors: ["#FEF852", "#F6F4EF", "#FF5FA2", "#22C55E"] }
  ];

  var RULES = [
    { id: "lines", no: "01", name: "Lines in four directions", short: "Short lines",
      text: "On a grid, draw one short straight line in each square. Each line goes one of four ways: vertical, horizontal, diagonal left, diagonal right. Choose the way and the color at random (seed {seed}).",
      plan: planLines },
    { id: "arcs", no: "02", name: "Arcs from the corners", short: "Arcs",
      text: "Divide the area into squares. In each square, pick one corner and draw arcs out from it, one inside the next, until the square is full. Choose the corner and the color at random (seed {seed}).",
      plan: planArcs },
    { id: "bands", no: "03", name: "Bands of lines", short: "Color bands",
      text: "Draw bands across the area, all in one direction, each band a different width. Fill every band with thin parallel lines that turn a different way from the band before it (seed {seed}).",
      plan: planBands },
    { id: "center", no: "04", name: "Lines from the center", short: "From the center",
      text: "Mark points on a grid. Draw straight lines from the center to some of the points, each line one color. Then draw lines from the four corners to a few more points (seed {seed}).",
      plan: planCenter },
    { id: "waves", no: "05", name: "Not straight lines", short: "Not straight",
      text: "Draw lines that are not straight from one side of the area to the other, close together, never touching. Let each line drift a little from the one before it (seed {seed}).",
      plan: planWaves },
    { id: "figures", no: "06", name: "Eight geometric figures", short: "Geometric figures",
      text: "On a grid, draw one geometric figure in each square: a circle, trapezoid, parallelogram, rectangle, square, triangle, right triangle or X. Choose the figure and the color at random (seed {seed}).",
      plan: planFigures }
  ];

  function planLines(box, pal, r) {
    var ops = [], n = r.int(12, 18), cell = box.w / n, rows = Math.floor(box.h / cell);
    var oy = box.y + (box.h - rows * cell) / 2, lw = Math.max(5, cell * r.pick([0.1, 0.13, 0.16]));
    var cells = [];
    for (var j = 0; j < rows; j++) for (var i = 0; i < n; i++) cells.push([i, j]);
    r.shuffle(cells);
    cells.forEach(function (c) {
      var cx = box.x + (c[0] + 0.5) * cell, cy = oy + (c[1] + 0.5) * cell, h = cell * 0.38;
      var dir = r.int(0, 3), col = r.pick(pal.colors);
      ops.push(function (ctx) {
        ctx.lineCap = "round"; ctx.lineWidth = lw; ctx.strokeStyle = col; ctx.beginPath();
        if (dir === 0) { ctx.moveTo(cx, cy - h); ctx.lineTo(cx, cy + h); }
        else if (dir === 1) { ctx.moveTo(cx - h, cy); ctx.lineTo(cx + h, cy); }
        else if (dir === 2) { ctx.moveTo(cx - h, cy - h); ctx.lineTo(cx + h, cy + h); }
        else { ctx.moveTo(cx + h, cy - h); ctx.lineTo(cx - h, cy + h); }
        ctx.stroke();
      });
    });
    return ops;
  }

  function planArcs(box, pal, r) {
    var ops = [], n = r.int(3, 6), cell = box.w / n, rows = Math.round(box.h / cell), ch = box.h / rows;
    for (var j = 0; j < rows; j++) for (var i = 0; i < n; i++) (function (i, j) {
      var x = box.x + i * cell, y = box.y + j * ch, corner = r.int(0, 3);
      var px = (corner === 1 || corner === 2) ? x + cell : x, py = (corner >= 2) ? y + ch : y;
      var step = cell / r.int(5, 9), col = r.pick(pal.colors);
      for (var rad = step; rad < Math.hypot(cell, ch); rad += step) (function (rad) {
        ops.push(function (ctx) {
          ctx.save(); ctx.beginPath(); ctx.rect(x, y, cell, ch); ctx.clip();
          ctx.lineWidth = step * 0.42; ctx.strokeStyle = col;
          ctx.beginPath(); ctx.arc(px, py, rad, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
        });
      })(rad);
    })(i, j);
    return ops;
  }

  function planBands(box, pal, r) {
    var ops = [], angle = r.pick([0, 45, 90, 135]) * Math.PI / 180, diag = Math.hypot(box.w, box.h);
    var cx = box.x + box.w / 2, cy = box.y + box.h / 2, y = -diag / 2, k = 0, prev = -1;
    var dirs = [0, Math.PI / 2, Math.PI / 4, -Math.PI / 4];
    while (y < diag / 2) (function () {
      var by = y, bw = r.int(70, 220), ci = r.int(0, pal.colors.length - 1);
      if (ci === prev) ci = (ci + 1) % pal.colors.length;
      prev = ci;
      var turn = dirs[k % 4], lw = r.pick([4, 6, 8]), gap = lw * r.pick([2.2, 2.8, 3.4]), col = pal.colors[ci];
      for (var t = -diag; t < diag; t += gap * 4) (function (t0) {
        ops.push(function (ctx) {
          ctx.save(); ctx.beginPath(); ctx.rect(box.x, box.y, box.w, box.h); ctx.clip();
          ctx.translate(cx, cy); ctx.rotate(angle);
          ctx.beginPath(); ctx.rect(-diag / 2, by, diag, bw); ctx.clip();
          ctx.rotate(turn); ctx.strokeStyle = col; ctx.lineWidth = lw;
          for (var s = 0; s < 4; s++) { var tt = t0 + s * gap; ctx.beginPath(); ctx.moveTo(-diag, tt); ctx.lineTo(diag, tt); ctx.stroke(); }
          ctx.restore();
        });
      })(t);
      ops.push(function (ctx) {
        ctx.save(); ctx.beginPath(); ctx.rect(box.x, box.y, box.w, box.h); ctx.clip();
        ctx.translate(cx, cy); ctx.rotate(angle);
        ctx.strokeStyle = pal.ink; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-diag / 2, by); ctx.lineTo(diag / 2, by); ctx.stroke();
        ctx.restore();
      });
      y += bw; k++;
    })();
    return ops;
  }

  function planCenter(box, pal, r) {
    var ops = [], n = r.int(8, 14), sx = box.w / n, rows = Math.round(box.h / sx), sy = box.h / rows, pts = [];
    for (var j = 0; j <= rows; j++) for (var i = 0; i <= n; i++) pts.push([box.x + i * sx, box.y + j * sy]);
    var cx = box.x + box.w / 2, cy = box.y + box.h / 2;
    ops.push(function (ctx) {
      ctx.fillStyle = pal.ink; ctx.globalAlpha = 0.35;
      pts.forEach(function (p) { ctx.beginPath(); ctx.arc(p[0], p[1], 3.5, 0, Math.PI * 2); ctx.fill(); });
      ctx.globalAlpha = 1;
    });
    var count = r.int(48, 90);
    for (var c = 0; c < count; c++) (function () {
      var p = r.pick(pts), col = r.pick(pal.colors), lw = r.pick([3, 5, 8]);
      ops.push(function (ctx) { ctx.lineCap = "round"; ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(p[0], p[1]); ctx.stroke(); });
    })();
    [[box.x, box.y], [box.x + box.w, box.y], [box.x, box.y + box.h], [box.x + box.w, box.y + box.h]].forEach(function (o) {
      var m = r.int(3, 6);
      for (var k = 0; k < m; k++) (function () {
        var q = r.pick(pts);
        ops.push(function (ctx) { ctx.strokeStyle = pal.ink; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(o[0], o[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); });
      })();
    });
    var dot = r.pick(pal.colors);
    ops.push(function (ctx) { ctx.fillStyle = dot; ctx.strokeStyle = pal.ink; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(cx, cy, 16, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); });
    return ops;
  }

  function planWaves(box, pal, r) {
    var ops = [], vertical = r() < 0.5, len = vertical ? box.h : box.w, span = vertical ? box.w : box.h;
    var gap = r.pick([16, 20, 24]), lw = gap * 0.42, lines = Math.ceil(span / gap) + 4;
    var amp = r.int(10, 26), freq = r.pick([2, 3, 4]), drift = (r() - 0.5) * 0.35, phase = r() * 6.28;
    var colors = pal.colors.slice(), bandLen = r.int(4, 9), ci = r.int(0, colors.length - 1);
    for (var k = 0; k < lines; k++) (function (k) {
      if (k % bandLen === 0) ci = (ci + 1 + r.int(0, 1)) % colors.length;
      var col = colors[ci], off = -2 * gap + k * gap, ph = phase + k * drift, a = amp * (0.7 + 0.6 * Math.sin(k / 7));
      ops.push(function (ctx) {
        ctx.save(); ctx.beginPath(); ctx.rect(box.x, box.y, box.w, box.h); ctx.clip();
        ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.lineCap = "round"; ctx.beginPath();
        for (var s = 0; s <= 120; s++) {
          var u = s / 120 * len, v = off + a * Math.sin(u / len * Math.PI * 2 * freq + ph);
          var x = vertical ? box.x + v : box.x + u, y = vertical ? box.y + u : box.y + v;
          if (s === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke(); ctx.restore();
      });
    })(k);
    return ops;
  }

  function figurePath(ctx, kind, cx, cy, h) {
    ctx.beginPath();
    var P = function (pts) { pts.forEach(function (p, i) { if (i === 0) ctx.moveTo(cx + p[0] * h, cy + p[1] * h); else ctx.lineTo(cx + p[0] * h, cy + p[1] * h); }); ctx.closePath(); };
    if (kind === "circle") ctx.arc(cx, cy, h, 0, Math.PI * 2);
    else if (kind === "square") P([[-0.85, -0.85], [0.85, -0.85], [0.85, 0.85], [-0.85, 0.85]]);
    else if (kind === "rectangle") P([[-1, -0.6], [1, -0.6], [1, 0.6], [-1, 0.6]]);
    else if (kind === "triangle") P([[0, -1], [1, 0.8], [-1, 0.8]]);
    else if (kind === "right") P([[-0.9, -1], [-0.9, 0.9], [0.95, 0.9]]);
    else if (kind === "parallelogram") P([[-0.55, -0.7], [1, -0.7], [0.55, 0.7], [-1, 0.7]]);
    else if (kind === "trapezoid") P([[-0.5, -0.7], [0.5, -0.7], [1, 0.7], [-1, 0.7]]);
  }
  var FIGURES = ["circle", "trapezoid", "parallelogram", "rectangle", "square", "triangle", "right", "x"];
  function planFigures(box, pal, r) {
    var ops = [], n = r.int(3, 5), cell = box.w / n, rows = Math.round(box.h / cell), ch = box.h / rows, cells = [];
    for (var j = 0; j < rows; j++) for (var i = 0; i < n; i++) cells.push([i, j]);
    r.shuffle(cells);
    cells.forEach(function (c) {
      var cx = box.x + (c[0] + 0.5) * cell, cy = box.y + (c[1] + 0.5) * ch, h = Math.min(cell, ch) * 0.34;
      var kind = r.pick(FIGURES), col = r.pick(pal.colors);
      ops.push(function (ctx) {
        ctx.lineJoin = "round"; ctx.lineCap = "round";
        if (kind === "x") {
          ctx.strokeStyle = pal.ink; ctx.lineWidth = h * 0.5 + 6;
          ctx.beginPath(); ctx.moveTo(cx - h, cy - h); ctx.lineTo(cx + h, cy + h); ctx.moveTo(cx + h, cy - h); ctx.lineTo(cx - h, cy + h); ctx.stroke();
          ctx.strokeStyle = col; ctx.lineWidth = h * 0.5;
          ctx.beginPath(); ctx.moveTo(cx - h, cy - h); ctx.lineTo(cx + h, cy + h); ctx.moveTo(cx + h, cy - h); ctx.lineTo(cx - h, cy + h); ctx.stroke();
        } else {
          figurePath(ctx, kind, cx, cy, h); ctx.fillStyle = col; ctx.fill();
          ctx.strokeStyle = pal.ink; ctx.lineWidth = 4; ctx.stroke();
        }
      });
    });
    return ops;
  }

  function fitText(ctx, text, maxW, size, weight, family) {
    var s = size;
    do { ctx.font = weight + " " + s + "px " + family; s -= 2; } while (ctx.measureText(text).width > maxW && s > 20);
  }

  var INSPIRED = { lines: "flowers", arcs: "wd130", bands: "wd391", center: "wd289", waves: "wd46", figures: "wd351" };
  RULES.forEach(function (r) { r.inspiredBy = INSPIRED[r.id]; });

  var W = 1200, H = 1680, BOX = { x: 80, y: 80, w: 1040, h: 1140 };

  function resolve(opts) {
    var rule = RULES.filter(function (x) { return x.id === opts.rule; })[0] || RULES[0];
    var pal = PALETTES.filter(function (x) { return x.id === opts.palette; })[0] || PALETTES[0];
    return { rule: rule, pal: pal };
  }
  function plan(opts) {
    var x = resolve(opts);
    var r = rng(hash(x.rule.id + ":" + x.pal.id + ":" + String(opts.seed)));
    return { rule: x.rule, palette: x.pal, ops: x.rule.plan(BOX, x.pal, r), instruction: x.rule.text.replace("{seed}", String(opts.seed)) };
  }
  function paintBase(ctx, pal) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.fillStyle = pal.bg; ctx.fillRect(0, 0, W, H);
  }
  function paintOps(ctx, ops, from, to) {
    ctx.save(); ctx.beginPath(); ctx.rect(BOX.x, BOX.y, BOX.w, BOX.h); ctx.clip();
    for (var i = from; i < to; i++) { ctx.save(); ops[i](ctx); ctx.restore(); }
    ctx.restore();
  }
  function paintText(ctx, p, opts) {
    var pal = p.palette;
    ctx.save();
    ctx.strokeStyle = pal.ink; ctx.lineWidth = 4; ctx.strokeRect(BOX.x, BOX.y, BOX.w, BOX.h);
    ctx.fillStyle = pal.ink; ctx.textBaseline = "alphabetic";
    var to = (opts.to || "").trim(), msg = (opts.msg || "").trim(), ty = 1350;
    if (to) { fitText(ctx, "For " + to, W - 160, 76, 800, "Inter"); ctx.fillText("For " + to, 80, ty); ty += 70; } else { ty -= 20; }
    if (msg) { fitText(ctx, msg, W - 160, 46, 500, "Inter"); ctx.fillText(msg, 80, ty); }
    ctx.font = "500 24px 'Fira Code'"; ctx.globalAlpha = 0.75;
    ctx.fillText(("Rule " + p.rule.no + " \u00B7 " + p.rule.name + " \u00B7 seed " + opts.seed).toUpperCase(), 80, H - 80);
    ctx.restore();
  }
  function paintTextBand(ctx, p, opts) {
    ctx.save(); ctx.fillStyle = p.palette.bg; ctx.fillRect(0, BOX.y + BOX.h + 2, W, H - BOX.y - BOX.h - 2); ctx.restore();
    paintText(ctx, p, opts);
  }

  // Draw the whole card in one go (used for the PNG and for reduced motion).
  function render(canvas, opts) {
    var ctx = canvas.getContext("2d"), p = plan(opts);
    paintBase(ctx, p.palette); paintOps(ctx, p.ops, 0, p.ops.length); paintText(ctx, p, opts);
    return p;
  }

  // Place the marks over about durationMs, a batch per frame. Returns a handle with cancel().
  function animate(canvas, opts, durationMs, onDone, onTick) {
    var ctx = canvas.getContext("2d"), p = plan(opts), done = 0, start = 0, id = 0, live = true;
    paintBase(ctx, p.palette); paintText(ctx, p, opts);
    function ease(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
    function tick(now) {
      if (!live) return;
      if (!start) start = now;
      var t = Math.min(1, (now - start) / durationMs), target = Math.round(ease(t) * p.ops.length);
      if (target > done) { paintOps(ctx, p.ops, done, target); done = target; paintTextBand(ctx, p, opts); if (onTick) onTick(done, p.ops.length); }
      if (t < 1) id = requestAnimationFrame(tick); else if (onDone) onDone(p);
    }
    id = requestAnimationFrame(tick);
    return { plan: p, cancel: function () { live = false; cancelAnimationFrame(id); }, isDone: function () { return done >= p.ops.length; } };
  }

  global.RuleCards = { RULES: RULES, PALETTES: PALETTES, render: render, animate: animate, plan: plan, paintTextBand: paintTextBand, hash: hash, rng: rng };
})(window);
