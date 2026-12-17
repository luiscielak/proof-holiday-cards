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

  // Palettes (Dec 16, 2026). colors = fills for shapes and bands (may include light tints).
  // lines = colors allowed for stroked lines; every one keeps at least 3:1 against bg and against
  // every band fill it can sit on. ink = text and outlines, at least 4.5:1 against bg.
  var PALETTES = [
    { id: "inkwash",  name: "Ink wash",    bg: "#F3EFE6", ink: "#1B1B1B",
      colors: ["#A6453C", "#24406E", "#8C857A", "#C8963E"], lines: ["#A6453C", "#24406E", "#5F594F"], bandFills: ["#EAD9A8", "#E3DCD0", "#E8CFC9", "#D3D9E4"] },
    { id: "wada",     name: "Wada",        bg: "#F4ECDC", ink: "#1F1D1A",
      colors: ["#2F6F6A", "#A34A3A", "#8A8B4F"], lines: ["#2F6F6A", "#A34A3A", "#5E6031"], bandFills: ["#E9DFC8", "#D9E2DA", "#EBD6CC", "#E2E0C6"] },
    { id: "riso",     name: "Riso",        bg: "#F7F1E3", ink: "#1A1A1A",
      colors: ["#FF48B0", "#00A3A1", "#2B4C9B"], lines: ["#2B4C9B", "#00706E", "#C2186E"], bandFills: ["#F9CFE6", "#C9E8E6", "#D5DCF0", "#F3E7CF"] },
    { id: "night",    name: "Winter night", bg: "#0E1B33", ink: "#F4F8FF", dark: true,
      colors: ["#BFE3FF", "#FFFFFF", "#7FB3E6"], lines: ["#BFE3FF", "#FFFFFF", "#9CC9F5"], bandFills: ["#16294A", "#1B3358", "#122240", "#1E2F52"] },
    { id: "hanukkah", name: "Hanukkah",    bg: "#F4F7FB", ink: "#0B2A5B",
      colors: ["#0F3D8C", "#4F86D6", "#C9CED6"], lines: ["#0F3D8C", "#2F5DA8"], bandFills: ["#DCE6F5", "#E6E8EC", "#CFDDF2", "#EEF1F6"] },
    { id: "kwanzaa",  name: "Kwanzaa",     bg: "#F6F0E4", ink: "#111111",
      colors: ["#B3202A", "#111111", "#1E7A3C"], lines: ["#B3202A", "#111111", "#1E7A3C"], bandFills: ["#EEDCD6", "#DCE6D8", "#EAE3D3", "#E4DCD0"] }
  ];
  // Old share links used these palette ids. Map each to the closest new palette.
  var LEGACY_PALETTES = { proof: "inkwash", primary: "inkwash", evergreen: "kwanzaa", frost: "night", candy: "riso", midnight: "night" };
  function findPalette(id) {
    var want = LEGACY_PALETTES[id] || id;
    return PALETTES.filter(function (x) { return x.id === want; })[0] || PALETTES[0];
  }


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

  function planLines(box, pal, r, p) {
    p = p || {};
    var ops = [], n = p.den === "loose" ? r.int(7, 9) : p.den === "dense" ? r.int(22, 27) : r.int(12, 18), cell = box.w / n, rows = Math.floor(box.h / cell);
    var oy = box.y + (box.h - rows * cell) / 2, lw = Math.max(p.den === "dense" ? 3 : 5, cell * r.pick([0.1, 0.13, 0.16]));
    var lenK = p.len === "long" ? 0.66 : p.len === "medium" ? 0.5 : 0.38;
    var waySet = { four: [0, 1, 2, 3], upright: [0, 1], diag: [2, 3], vert: [0], horiz: [1] }[p.way] || [0, 1, 2, 3];
    var cells = [];
    for (var j = 0; j < rows; j++) for (var i = 0; i < n; i++) cells.push([i, j]);
    r.shuffle(cells);
    cells.forEach(function (c) {
      var cx = box.x + (c[0] + 0.5) * cell, cy = oy + (c[1] + 0.5) * cell, h = cell * lenK;
      var dirPick = r.int(0, 3), dir = waySet[dirPick % waySet.length], col = r.pick(pal.lines);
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

  function planArcs(box, pal, r, p) {
    p = p || {};
    var ops = [], n = p.size === "large" ? r.int(2, 3) : p.size === "small" ? r.int(7, 9) : r.int(3, 6), cell = box.w / n, rows = Math.round(box.h / cell), ch = box.h / rows;
    var cornerMap = { tl: 0, tr: 1, br: 2, bl: 3 };
    for (var j = 0; j < rows; j++) for (var i = 0; i < n; i++) (function (i, j) {
      var x = box.x + i * cell, y = box.y + j * ch, cornerPick = r.int(0, 3), corner = cornerMap[p.corner] != null ? cornerMap[p.corner] : cornerPick;
      var px = (corner === 1 || corner === 2) ? x + cell : x, py = (corner >= 2) ? y + ch : y;
      var step = cell / r.int(5, 9), col = r.pick(pal.lines);
      var shape = p.shape || "arcs", middle = p.corner === "middle";
      if (middle) { px = x + cell / 2; py = y + ch / 2; if (shape === "arcs") shape = "circles"; }
      var reach = middle ? Math.hypot(cell, ch) / 2 : Math.hypot(cell, ch);
      for (var rad = step; rad < reach; rad += step) (function (rad) {
        ops.push(function (ctx) {
          ctx.save(); ctx.beginPath(); ctx.rect(x, y, cell, ch); ctx.clip();
          ctx.lineWidth = step * 0.42; ctx.strokeStyle = col;
          ctx.beginPath();
          if (shape === "squares") ctx.rect(px - rad, py - rad, rad * 2, rad * 2);
          else if (shape === "diamonds") { ctx.moveTo(px, py - rad * 1.3); ctx.lineTo(px + rad * 1.3, py); ctx.lineTo(px, py + rad * 1.3); ctx.lineTo(px - rad * 1.3, py); ctx.closePath(); }
          else ctx.arc(px, py, rad, 0, Math.PI * 2);
          ctx.stroke(); ctx.restore();
        });
      })(rad);
    })(i, j);
    return ops;
  }

  function planBands(box, pal, r, p) {
    p = p || {};
    var ops = [], anglePick = r.pick([0, 45, 90, 135]), angle = ({ across: 0, down: 90, diag: 45, any: null }[p.bdir] != null ? { across: 0, down: 90, diag: 45, any: null }[p.bdir] : anglePick) * Math.PI / 180, diag = Math.hypot(box.w, box.h);
    var cx = box.x + box.w / 2, cy = box.y + box.h / 2, y = -diag / 2, k = 0, prev = -1;
    var dirs = [0, Math.PI / 2, Math.PI / 4, -Math.PI / 4];
    while (y < diag / 2) (function () {
      var by = y, bwPick = r.int(70, 220), bw = p.wide === "same" ? 140 : p.wide === "narrow" ? Math.round(bwPick * 0.5) + 20 : p.wide === "wide" ? bwPick + 140 : bwPick, ci = r.int(0, pal.colors.length - 1);
      if (ci === prev) ci = (ci + 1) % pal.colors.length;
      prev = ci;
      var turnPick = dirs[k % 4], turn = p.turn === "same" ? 0 : p.turn === "zig" ? (k % 2 ? Math.PI / 4 : -Math.PI / 4) : turnPick, lwPick = r.pick([4, 6, 8]), lw = p.weight === "thick" ? lwPick * 2 : lwPick, gap = lw * r.pick([2.2, 2.8, 3.4]), col = pal.lines[ci % pal.lines.length], fill = pal.bandFills[ci % pal.bandFills.length];
      // Fill the band once, then draw its lines, so later line batches do not paint over earlier lines.
      ops.push(function (ctx) {
        ctx.save(); ctx.beginPath(); ctx.rect(box.x, box.y, box.w, box.h); ctx.clip();
        ctx.translate(cx, cy); ctx.rotate(angle);
        ctx.beginPath(); ctx.rect(-diag / 2, by, diag, bw); ctx.clip();
        ctx.fillStyle = fill; ctx.fillRect(-diag / 2, by, diag, bw);
        ctx.restore();
      });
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

  function planCenter(box, pal, r, p) {
    p = p || {};
    var ops = [], n = r.int(8, 14), sx = box.w / n, rows = Math.round(box.h / sx), sy = box.h / rows, pts = [];
    for (var j = 0; j <= rows; j++) for (var i = 0; i <= n; i++) pts.push([box.x + i * sx, box.y + j * sy]);
    var org = { top: [0.5, 0], bottom: [0.5, 1], left: [0, 0.5], right: [1, 0.5] }[p.origin] || [0.5, 0.5];
    var cx = box.x + box.w * org[0], cy = box.y + box.h * org[1];
    ops.push(function (ctx) {
      ctx.fillStyle = pal.ink; ctx.globalAlpha = 0.35;
      pts.forEach(function (p) { ctx.beginPath(); ctx.arc(p[0], p[1], 3.5, 0, Math.PI * 2); ctx.fill(); });
      ctx.globalAlpha = 1;
    });
    var countPick = r.int(48, 90), count = p.count === "few" ? Math.round(countPick * 0.35) : p.count === "many" ? Math.round(countPick * 1.9) : countPick;
    for (var c = 0; c < count; c++) (function () {
      var p = r.pick(pts), col = r.pick(pal.lines), lw = r.pick([3, 5, 8]);
      ops.push(function (ctx) { ctx.lineCap = "round"; ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(p[0], p[1]); ctx.stroke(); });
    })();
    var cornerList = [[box.x, box.y], [box.x + box.w, box.y], [box.x, box.y + box.h], [box.x + box.w, box.y + box.h]];
    if (p.corners === "two") cornerList = [cornerList[0], cornerList[3]]; else if (p.corners === "none") cornerList = [];
    cornerList.forEach(function (o) {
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

  function planWaves(box, pal, r, p) {
    p = p || {};
    var ops = [], vertPick = r() < 0.5, vertical = p.wdir === "down" ? true : p.wdir === "across" ? false : vertPick, len = vertical ? box.h : box.w, span = vertical ? box.w : box.h;
    var gapPick = r.pick([16, 20, 24]), gap = p.space === "wide" ? Math.round(gapPick * 1.9) : gapPick, lw = gap * 0.42, lines = Math.ceil(span / gap) + 4;
    var amp = r.int(10, 26), freq = r.pick([2, 3, 4]), driftPick = (r() - 0.5) * 0.35, drift = p.drift === "none" ? 0 : p.drift === "lot" ? driftPick * 4 : driftPick, phase = r() * 6.28;
    var colors = pal.lines.slice(), bandLen = r.int(4, 9), ci = r.int(0, colors.length - 1);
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

  function star(ctx, cx, cy, h) {
    ctx.beginPath();
    for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? h * 0.45 : h; var x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr; if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
    ctx.closePath();
  }
  function heartPath(ctx, cx, cy, s) {
    var k = s / 14;
    ctx.save(); ctx.translate(cx, cy + s * 0.1); ctx.scale(k, k);
    ctx.beginPath(); ctx.moveTo(0, 11); ctx.bezierCurveTo(-3, 8, -15, 0, -15, -8); ctx.bezierCurveTo(-15, -13, -11.5, -16, -7.5, -16);
    ctx.bezierCurveTo(-4, -16, -1.5, -14, 0, -11.5); ctx.bezierCurveTo(1.5, -14, 4, -16, 7.5, -16); ctx.bezierCurveTo(11.5, -16, 15, -13, 15, -8);
    ctx.bezierCurveTo(15, 0, 3, 8, 0, 11); ctx.closePath(); ctx.restore();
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
    else if (kind === "diamond") P([[0, -1], [0.8, 0], [0, 1], [-0.8, 0]]);
    else if (kind === "dot") ctx.arc(cx, cy, h * 0.55, 0, Math.PI * 2);
    else if (kind === "star") { star(ctx, cx, cy, h * 1.1); }
    else if (kind === "heart") heartPath(ctx, cx, cy, h * 1.05);
  }
  var FIGURES = ["circle", "trapezoid", "parallelogram", "rectangle", "square", "triangle", "right", "x"];
  function planFigures(box, pal, r, p) {
    p = p || {};
    var ops = [], nPick = r.int(3, 5), n = p.fden === "loose" ? 3 : p.fden === "dense" ? 7 : nPick, cell = box.w / n, rows = Math.round(box.h / cell), ch = box.h / rows, cells = [];
    for (var j = 0; j < rows; j++) for (var i = 0; i < n; i++) cells.push([i, j]);
    r.shuffle(cells);
    cells.forEach(function (c) {
      var cx = box.x + (c[0] + 0.5) * cell, cy = box.y + (c[1] + 0.5) * ch, h = Math.min(cell, ch) * 0.34;
      var kindPick = r.pick(FIGURES), set = FIG_SETS[p.figs] || (["dots", "stars", "diamonds", "hearts"].indexOf(p.figs) >= 0 ? [{ dots: "dot", stars: "star", diamonds: "diamond", hearts: "heart" }[p.figs]] : null);
      var kind = set ? set[FIGURES.indexOf(kindPick) % set.length] : kindPick, col = r.pick(pal.colors);
      ops.push(function (ctx) {
        ctx.lineJoin = "round"; ctx.lineCap = "round";
        if (kind === "x") {
          ctx.strokeStyle = pal.ink; ctx.lineWidth = h * 0.5 + 6;
          ctx.beginPath(); ctx.moveTo(cx - h, cy - h); ctx.lineTo(cx + h, cy + h); ctx.moveTo(cx + h, cy - h); ctx.lineTo(cx - h, cy + h); ctx.stroke();
          ctx.strokeStyle = pal.lines[pal.colors.indexOf(col) % pal.lines.length]; ctx.lineWidth = h * 0.5;
          ctx.beginPath(); ctx.moveTo(cx - h, cy - h); ctx.lineTo(cx + h, cy + h); ctx.moveTo(cx + h, cy - h); ctx.lineTo(cx - h, cy + h); ctx.stroke();
        } else {
          figurePath(ctx, kind, cx, cy, h); ctx.fillStyle = col; ctx.fill();
          ctx.strokeStyle = pal.ink; ctx.lineWidth = 4; ctx.stroke();
        }
      });
    });
    return ops;
  }


  // ===== Editable rules (Dec 16, 2026) =====
  // Each rule has a sentence template. {tok} marks a key word the reader can tap and change.
  // A token is one choice from a short list. The choices drive the planner, so the drawing
  // always follows the sentence as written. "custom" is a freeform instruction ("Write your own"):
  // the user's own words, carried out with the parameters parsed from them.
  var TEMPLATES = {
    lines: "On {den}, draw one {len} straight line in each square. Each line goes {way}. Choose the way and the color at random (seed {seed}).",
    arcs: "Divide the area into {size}. In each square, pick {corner} and draw {shape} out from it, one inside the next, until the square is full. Choose the corner and the color at random (seed {seed}).",
    bands: "Draw bands {bdir} the area, all in one direction, each band {wide}. Fill every band with {weight} parallel lines that {turn} from the band before it (seed {seed}).",
    center: "Mark points on a grid. Draw straight lines from {origin} to {count} of the points, each line one color. Then {corners} (seed {seed}).",
    waves: "Draw lines that are not straight {wdir}, {space}, never touching. Let each line drift {drift} from the one before it (seed {seed}).",
    figures: "On {fden}, draw one {figs} in each square: {list}. Choose the figure and the color at random (seed {seed})."
  };
  function O(v, label, short) { return { v: v, label: label, short: short || label }; }
  var TOKENS = {
    lines: {
      len: { name: "Line length", def: "short", opts: [O("short", "short"), O("medium", "medium"), O("long", "long")] },
      den: { name: "Grid", def: "plain", opts: [O("loose", "a loose grid", "loose"), O("plain", "a grid", "medium"), O("dense", "a dense grid", "dense")] },
      way: { name: "Line direction", def: "four", opts: [O("four", "one of four ways: vertical, horizontal, diagonal left, diagonal right", "four ways"), O("upright", "one of two ways: vertical or horizontal", "vertical or horizontal"), O("diag", "one of two ways: diagonal left or diagonal right", "diagonal only"), O("vert", "only one way: vertical", "vertical only"), O("horiz", "only one way: horizontal", "horizontal only")] }
    },
    arcs: {
      size: { name: "Square size", def: "plain", opts: [O("large", "large squares", "large"), O("plain", "squares", "medium"), O("small", "small squares", "small")] },
      corner: { name: "Where the arcs start", def: "one", opts: [O("one", "one corner"), O("tl", "the top left corner"), O("tr", "the top right corner"), O("bl", "the bottom left corner"), O("br", "the bottom right corner"), O("middle", "the middle of the square", "the middle")] },
      shape: { name: "Shape", def: "arcs", opts: [O("arcs", "arcs"), O("circles", "circles"), O("squares", "squares"), O("diamonds", "diamonds")] }
    },
    bands: {
      bdir: { name: "Band direction", def: "any", opts: [O("any", "across", "any direction"), O("across", "straight across", "across"), O("down", "down"), O("diag", "diagonally across", "diagonally")] },
      wide: { name: "Band width", def: "different", opts: [O("different", "a different width"), O("same", "the same width"), O("narrow", "a narrow width", "narrow"), O("wide", "a wide width", "wide")] },
      weight: { name: "Line weight", def: "thin", opts: [O("thin", "thin"), O("thick", "thick")] },
      turn: { name: "How the lines turn", def: "turn", opts: [O("turn", "turn a different way"), O("same", "go the same way"), O("zig", "zigzag")] }
    },
    center: {
      count: { name: "How many lines", def: "plain", opts: [O("few", "a few", "a few"), O("plain", "some", "some"), O("many", "many", "many")] },
      origin: { name: "Where the lines start", def: "center", opts: [O("center", "the center"), O("top", "the top middle", "the top"), O("bottom", "the bottom middle", "the bottom"), O("left", "the left middle", "the left"), O("right", "the right middle", "the right")] },
      corners: { name: "Lines from the corners", def: "four", opts: [O("four", "draw lines from the four corners to a few more points", "four corners"), O("two", "draw lines from two corners to a few more points", "two corners"), O("none", "leave the corners empty", "no corners")] }
    },
    waves: {
      wdir: { name: "Line direction", def: "side", opts: [O("side", "from one side of the area to the other", "side to side"), O("across", "from left to right, across the area", "left to right"), O("down", "from top to bottom, down the area", "top to bottom")] },
      space: { name: "Spacing", def: "close", opts: [O("close", "close together"), O("wide", "spaced apart")] },
      drift: { name: "Drift", def: "little", opts: [O("little", "a little"), O("lot", "a lot"), O("none", "not at all")] }
    },
    figures: {
      figs: { name: "Figures", def: "geometric", opts: [O("geometric", "geometric figure", "all eight"), O("circles", "circle", "circles"), O("triangles", "triangle", "triangles"), O("squares", "square or rectangle", "squares"), O("xs", "X", "X marks"), O("dots", "dot", "dots"), O("stars", "star", "stars"), O("diamonds", "diamond", "diamonds"), O("hearts", "heart", "hearts")] },
      fden: { name: "Grid", def: "plain", opts: [O("loose", "a loose grid", "loose"), O("plain", "a grid", "medium"), O("dense", "a dense grid", "dense")] }
    }
  };
  var FIG_SETS = { circles: ["circle"], triangles: ["triangle", "right"], squares: ["square", "rectangle"], xs: ["x"] };
  function tokOpt(ruleId, tok, v) { var t = TOKENS[ruleId][tok]; return t.opts.filter(function (o) { return o.v === v; })[0] || t.opts.filter(function (o) { return o.v === t.def; })[0]; }
  function defaults(ruleId) { var d = {}, t = TOKENS[ruleId] || {}; Object.keys(t).forEach(function (k) { d[k] = t[k].def; }); return d; }
  // Keep only known tokens with known values.
  function cleanParams(ruleId, p) {
    var out = defaults(ruleId), t = TOKENS[ruleId] || {};
    if (p) Object.keys(t).forEach(function (k) { if (p[k] != null && t[k].opts.some(function (o) { return o.v === p[k]; })) out[k] = p[k]; });
    return out;
  }
  function isOriginal(ruleId, p) { var d = cleanParams(ruleId, p); return Object.keys(d).every(function (k) { return d[k] === TOKENS[ruleId][k].def; }); }
  function figList(v) {
    if (v === "geometric") return "a circle, trapezoid, parallelogram, rectangle, square, triangle, right triangle or X";
    var names = { circles: "a circle", triangles: "a triangle or right triangle", squares: "a square or rectangle", xs: "an X", dots: "a dot", stars: "a star", diamonds: "a diamond", hearts: "a heart" };
    return names[v] || names.circles;
  }
  // The instruction as parts: [{t:"text", s}] and [{t:"tok", k, s, changed}]. custom replaces the sentence.
  function instructionParts(ruleId, params, seed, custom) {
    if (!TOKENS[ruleId]) ruleId = "lines";
    var p = cleanParams(ruleId, params), parts = [];
    if (custom) { parts.push({ t: "text", s: String(custom) }); return parts; }
    TEMPLATES[ruleId].split(/(\{[a-z]+\})/).forEach(function (seg) {
      var m = /^\{([a-z]+)\}$/.exec(seg);
      if (!m) { if (seg) parts.push({ t: "text", s: seg.replace("{seed}", String(seed)) }); return; }
      var k = m[1];
      if (k === "seed") { parts.push({ t: "text", s: String(seed) }); return; }
      if (k === "list") { parts.push({ t: "text", s: figList(p.figs) }); return; }
      parts.push({ t: "tok", k: k, s: tokOpt(ruleId, k, p[k]).label, changed: p[k] !== TOKENS[ruleId][k].def });
    });
    return parts;
  }
  function instructionText(ruleId, params, seed, custom) { return instructionParts(ruleId, params, seed, custom).map(function (x) { return x.s; }).join(""); }

  // ----- deterministic keyword parser for "Write your own" (no AI, no network) -----
  var NUMWORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, twenty: 20 };
  var STOP = ("a an the and or of to in on at from by with each every one some few more other another it its is are be as that this then let let " +
    "draw draws drawing drawn mark marks divide pick choose chosen fill filled into out until full area square squares grid point points line lines " +
    "straight color colors colour colours random randomly seed ways way different side area go goes goes turn turns next inside before again " +
    "going drifting left right direction width parallel drift little four right " +
    "all any not never touching together across make made put place add use using your my our card holiday cards shape shapes figure figures " +
    "geometric please just only very really so them they their there here up do does can will would should like also but if for").split(/\s+/);
  function has(s, re) { return re.test(s); }
  function parseRule(text, currentRule) {
    var raw = String(text || "").slice(0, 240);
    var s = " " + raw.toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[^a-z0-9'x ]+/g, " ").replace(/\s+/g, " ") + " ";
    var used = {};
    function mark(re) { var m, g = new RegExp(re.source, "g"); while ((m = g.exec(s))) { m[0].trim().split(" ").forEach(function (w) { used[w] = 1; }); if (!m[0].length) break; } }
    function hit(re) { if (has(s, re)) { mark(re); return true; } return false; }
    // 1. Which rule? Score keywords; keep the current rule on a tie or when nothing points elsewhere.
    var score = { lines: 0, arcs: 0, bands: 0, center: 0, waves: 0, figures: 0 };
    var kw = {
      arcs: [/\barcs?\b/, /\bcorners?\b/, /\bconcentric\b/, /\bquarter circles?\b/],
      bands: [/\bbands?\b/, /\bstripes?\b/, /\bstrips?\b/],
      center: [/\bcent(er|re)\b/, /\bmiddle\b/, /\bradiat\w*\b/, /\bsunburst\b/, /\bburst\b/],
      waves: [/\bwav(e|es|y)\b/, /\bnot straight\b/, /\bcurve[sd]?\b/, /\bcurvy\b/, /\bzigzags?\b/, /\bwiggl\w*\b/, /\bsquiggles?\b/],
      figures: [/\bcircles?\b/, /\btriangles?\b/, /\bfigures?\b/, /\bshapes?\b/, /\btrapezoids?\b/, /\bparallelograms?\b/, /\brectangles?\b/, /\bx marks?\b/, /\bstars?\b/, /\bdots?\b/, /\bhearts?\b/, /\bdiamonds?\b/],
      lines: [/\blines?\b/, /\bgrid\b/, /\bdiagonal\w*\b/, /\bvertical\b/, /\bhorizontal\b/, /\bhatch\w*\b/]
    };
    Object.keys(kw).forEach(function (r) { kw[r].forEach(function (re) { if (has(s, re)) score[r] += 1; }); });
    // Strong signals win outright.
    if (has(s, /\bnot straight\b|\bwav(e|es|y)\b|\bcurvy\b/)) score.waves += 3;
    if (has(s, /\bbands?\b/)) score.bands += 3;
    if (has(s, /\barcs?\b/)) score.arcs += 3;
    if (has(s, /\bfrom the cent(er|re)\b|\bfrom the middle\b/)) score.center += 3;
    if (has(s, /\bconcentric\b|\bnested\b|\brings?\b/)) score.arcs += 4;
    var best = currentRule && score[currentRule] != null ? currentRule : "lines", bs = score[best];
    ["lines", "arcs", "bands", "center", "waves", "figures"].forEach(function (r) { if (score[r] > bs) { best = r; bs = score[r]; } });
    var rule = best, p = defaults(rule);
    var nums = []; s.replace(/\b(\d{1,3})\b/g, function (_, d) { nums.push(Number(d)); return _; });
    Object.keys(NUMWORDS).forEach(function (w) { if (new RegExp("\\b" + w + "\\b").test(s) && w !== "one") nums.push(NUMWORDS[w]); });
    var big = nums.some(function (n) { return n >= 12; }), smallN = nums.some(function (n) { return n >= 2 && n <= 4; });

    if (rule === "lines") {
      if (hit(/\blong\b/)) p.len = "long"; else if (hit(/\bmedium\b|\bmid length\b/)) p.len = "medium"; else if (hit(/\bshort\b|\btiny\b|\bsmall\b/)) p.len = "short";
      if (hit(/\bdense\b|\btight\b|\bsmall squares\b|\bcrowded\b|\bmany\b/)) p.den = "dense";
      else if (hit(/\bloose\b|\bsparse\b|\blarge squares\b|\bbig squares\b|\bfew\b/)) p.den = "loose";
      else if (big) { p.den = "dense"; } else if (smallN && has(s, /\b(squares|columns)\b/)) p.den = "loose";
      var v = hit(/\bvertical(ly)?\b/), h = hit(/\bhorizontal(ly)?\b/), d = hit(/\bdiagonals?\b|\bdiagonally\b/);
      if (hit(/\bfour (ways|directions)\b/)) p.way = "four";
      else if (d && !v && !h) p.way = "diag";
      else if (v && h) p.way = "upright";
      else if (v) p.way = "vert";
      else if (h) p.way = "horiz";
    } else if (rule === "arcs") {
      if (hit(/\bsmall squares\b|\bsmall\b|\bdense\b|\btight\b|\bmany\b/)) p.size = "small";
      else if (hit(/\blarge squares\b|\bbig squares\b|\blarge\b|\bbig\b|\bfew\b/)) p.size = "large";
      var tl = hit(/\btop left\b|\bupper left\b/), tr = hit(/\btop right\b|\bupper right\b/), bl = hit(/\bbottom left\b|\blower left\b/), br = hit(/\bbottom right\b|\blower right\b/);
      if (tl) p.corner = "tl"; else if (tr) p.corner = "tr"; else if (bl) p.corner = "bl"; else if (br) p.corner = "br";
      else if (hit(/\bmiddle\b|\bcent(er|re)\b/)) p.corner = "middle";
      if (hit(/\bdiamonds?\b/)) p.shape = "diamonds";
      else if (hit(/\bsquares? (rings|outlines)\b|\bnested squares\b/)) p.shape = "squares";
      else if (hit(/\bcircles?\b|\bconcentric\b|\brings?\b/) && !hit(/\bquarter\b/)) p.shape = "circles";
      else if (hit(/\bnested squares\b/)) p.shape = "squares";
      if (p.corner === "middle" && p.shape === "arcs") p.shape = "circles";
    } else if (rule === "bands") {
      if (hit(/\bdiagonal(ly)?\b/)) p.bdir = "diag"; else if (hit(/\bdown\b|\bvertical(ly)?\b|\btop to bottom\b/)) p.bdir = "down"; 
      if (hit(/\bsame width\b|\bequal\b|\beven\b/)) p.wide = "same"; else if (hit(/\bnarrow\b|\bthin bands\b/)) p.wide = "narrow"; else if (hit(/\bwide\b/)) p.wide = "wide";
      if (hit(/\bthick\b|\bheavy\b|\bbold\b/)) p.weight = "thick"; else if (hit(/\bthin\b|\bfine\b/)) p.weight = "thin";
      if (hit(/\bsame (way|direction)\b|\bparallel to each other\b/)) p.turn = "same"; else if (hit(/\bzig ?zags?\b/)) p.turn = "zig";
    } else if (rule === "center") {
      if (hit(/\bmany\b|\blots\b|\bdense\b|\bhundreds?\b/) || big) p.count = "many"; else if (hit(/\ba few\b|\bfew\b|\bsparse\b/) && !/\bfew more\b/.test(s)) p.count = "few";
      if (hit(/\btop middle\b|\bfrom the top\b/)) p.origin = "top"; else if (hit(/\bbottom middle\b|\bfrom the bottom\b/)) p.origin = "bottom";
      else if (hit(/\bfrom the left\b/)) p.origin = "left"; else if (hit(/\bfrom the right\b/)) p.origin = "right";
      if (hit(/\bno corners?\b|\bwithout (the )?corners\b|\bleave the corners empty\b/)) p.corners = "none"; else if (hit(/\btwo corners\b/)) p.corners = "two";
    } else if (rule === "waves") {
      if (hit(/\bleft to right\b|\bacross\b|\bhorizontal(ly)?\b/)) p.wdir = "across"; else if (hit(/\btop to bottom\b|\bdown\b|\bvertical(ly)?\b/)) p.wdir = "down";
      if (hit(/\bspaced apart\b|\bfar apart\b|\bwide apart\b|\bloose\b|\bsparse\b/)) p.space = "wide"; else if (hit(/\bclose( together)?\b/)) p.space = "close";
      if (hit(/\bnot at all\b|\bno drift\b|\bwithout drift\w*\b|\bin step\b/)) p.drift = "none"; else if (hit(/\ba lot\b|\bwildly\b|\bstrongly\b/)) p.drift = "lot";
    } else if (rule === "figures") {
      var picks = [];
      if (hit(/\bcircles?\b/)) picks.push("circles");
      if (hit(/\btriangles?\b/)) picks.push("triangles");
      if (hit(/\bsquares?\b|\brectangles?\b/)) picks.push("squares");
      if (hit(/\bx marks?\b|\bxs\b|\b x \b|\bcrosses\b/)) picks.push("xs");
      if (hit(/\bstars?\b/)) picks.push("stars");
      if (hit(/\bdots?\b/)) picks.push("dots");
      if (hit(/\bdiamonds?\b/)) picks.push("diamonds");
      if (hit(/\bhearts?\b/)) picks.push("hearts");
      if (picks.length === 1) p.figs = picks[0];
      else if (picks.length > 1) p.figs = "geometric";
      if (hit(/\bdense\b|\btight\b|\bsmall squares\b|\bmany\b/)) p.fden = "dense"; else if (hit(/\bloose\b|\bsparse\b|\blarge squares\b|\bbig squares\b|\bfew\b/)) p.fden = "loose";
    }
    // Numbers and plain words that were read as counts.
    s.replace(/\b\d{1,3}\b/g, function (d) { used[d] = 1; return d; });
    var unknown = [];
    s.trim().split(" ").forEach(function (w) {
      if (!w || used[w] || STOP.indexOf(w) >= 0 || unknown.indexOf(w) >= 0) return;
      // A word that only names the rule still counts as understood.
      var known = Object.keys(kw).some(function (r) { return kw[r].some(function (re) { return re.test(" " + w + " "); }); });
      if (!known) unknown.push(w);
    });
    // Colors: a named color picks the palette where that color leads, so "blue circles" turns blue.
    var palette = null;
    var cmap = [
      [/\b(navy|midnight|night|ice blue)\b/, "night"],
      [/\b(pink|magenta|fluo\w*|riso)\b/, "riso"],
      [/\b(teal|turquoise|brick|olive|wada)\b/, "wada"],
      [/\b(silver|hanukkah)\b/, "hanukkah"],
      [/\b(blue|blues)\b/, "hanukkah"],
      [/\b(green)\b/, "kwanzaa"],
      [/\b(red|black|kwanzaa)\b/, "kwanzaa"],
      [/\b(ochre|ocher|mustard|gray|grey|wash|ink)\b/, "inkwash"]
    ];
    for (var ci = 0; ci < cmap.length; ci++) { if (hit(cmap[ci][0])) { palette = cmap[ci][1]; break; } }
    // "thick" or "thin" lines: on rules without a line weight, thickness reads as density or length.
    if (rule === "lines") {
      if (hit(/\bthick\b|\bheavy\b|\bbold\b|\bfat\b/)) { p.len = "long"; if (p.den === "plain") p.den = "dense"; }
      else if (hit(/\bthin\b|\bfine\b/)) { if (p.len === "short") p.den = "dense"; }
    } else if (rule === "figures" || rule === "arcs") {
      if (hit(/\bthick\b|\bbig\b|\blarge\b/)) { if (rule === "figures") p.fden = "loose"; else p.size = "large"; }
    }
    if (rule === "waves" && hit(/\bthick\b|\bbold\b/)) p.space = "wide";
    return { rule: rule, params: p, palette: palette, unknown: unknown.slice(0, 6), matchedRule: bs > 0 };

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
    var pal = findPalette(opts.palette);
    return { rule: rule, pal: pal };
  }
  function plan(opts) {
    var x = resolve(opts);
    var r = rng(hash(x.rule.id + ":" + x.pal.id + ":" + String(opts.seed)));
    var params = cleanParams(x.rule.id, opts.params);
    return { rule: x.rule, palette: x.pal, params: params, ops: x.rule.plan(BOX, x.pal, r, params), instruction: instructionText(x.rule.id, params, opts.seed, opts.custom) };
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
  // Shared left edge for every line under the drawing: the outer left edge of the frame stroke
  // (strokeRect is centred on BOX.x with lineWidth 4). Text is placed by its ink, not its origin.
  var LEFT = BOX.x - 2;
  function fillLeft(ctx, text, left, y) {
    var m = ctx.measureText(text);
    var abl = typeof m.actualBoundingBoxLeft === "number" ? m.actualBoundingBoxLeft : 0;
    ctx.fillText(text, left + abl, y);
  }
  function paintText(ctx, p, opts) {
    var pal = p.palette;
    ctx.save();
    ctx.strokeStyle = pal.ink; ctx.lineWidth = 4; ctx.strokeRect(BOX.x, BOX.y, BOX.w, BOX.h);
    ctx.fillStyle = pal.ink; ctx.textBaseline = "alphabetic";
    var to = (opts.to || "").trim(), msg = (opts.msg || "").trim(), ty = 1350;
    if (to) { fitText(ctx, "For " + to, W - 160, 76, 800, "Inter"); fillLeft(ctx, "For " + to, LEFT, ty); ty += 70; }
    else if (opts.previewHints) { ctx.save(); ctx.globalAlpha = 0.45; fitText(ctx, "Add a name", W - 160, 76, 800, "Inter"); fillLeft(ctx, "Add a name", LEFT, ty); ctx.restore(); ty += 70; }
    else { ty -= 20; }
    if (msg) { fitText(ctx, msg, W - 160, 46, 500, "Inter"); fillLeft(ctx, msg, LEFT, ty); }
    ctx.font = "500 24px 'Fira Code'"; ctx.globalAlpha = 0.75;
    var edited = !!opts.custom || !isOriginal(p.rule.id, p.params);
    fillLeft(ctx, ("Rule " + p.rule.no + " \u00B7 " + p.rule.name + (edited ? " \u00B7 edited" : "") + " \u00B7 seed " + opts.seed).toUpperCase(), LEFT, H - 80);
    ctx.restore();
    paintSignature(ctx, pal, opts);
  }
  // Signature: a heart, "from [Name]", "x" and the proof. wordmark, near the bottom right, above the rule/seed line.
  // opts.from: sender name (optional). opts.brand: false (or "0"/"off") hides the wordmark; default on.
  var WM = null, WM_READY = false, wmWaiters = [];
  if (typeof Image !== "undefined") {
    WM = new Image();
    WM.onload = function () { WM_READY = true; var w = wmWaiters; wmWaiters = []; w.forEach(function (f) { f(); }); };
    WM.onerror = function () { WM = null; WM_READY = true; var w = wmWaiters; wmWaiters = []; w.forEach(function (f) { f(); }); };
    WM.src = "assets/wordmark.png";
  }
  function whenWordmark(fn) { if (!WM || WM_READY || (WM.complete && WM.naturalWidth > 0)) fn(); else wmWaiters.push(fn); }
  function heart(ctx, cx, cy, s) {
    var k = s / 32;
    ctx.save(); ctx.translate(cx, cy); ctx.scale(k, k);
    ctx.beginPath();
    ctx.moveTo(0, 11);
    ctx.bezierCurveTo(-3, 8, -15, 0, -15, -8);
    ctx.bezierCurveTo(-15, -13, -11.5, -16, -7.5, -16);
    ctx.bezierCurveTo(-4, -16, -1.5, -14, 0, -11.5);
    ctx.bezierCurveTo(1.5, -14, 4, -16, 7.5, -16);
    ctx.bezierCurveTo(11.5, -16, 15, -13, 15, -8);
    ctx.bezierCurveTo(15, 0, 3, 8, 0, 11);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  function luminance(hex) {
    var h = String(hex).replace("#", ""); if (h.length === 3) h = h.split("").map(function (c) { return c + c; }).join("");
    var v = [0, 2, 4].map(function (i) { var c = parseInt(h.substr(i, 2), 16) / 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); });
    return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
  }
  // Fraction of the wordmark sticker's width that is transparent before the artwork starts.
  var WM_INSET = 1 / 901;
  var SIG_Y = 1504; // baseline of the signature text
  function paintSignature(ctx, pal, opts) {
    var from = String(opts.from || "").trim();
    var brand = !(opts.brand === false || opts.brand === "0" || opts.brand === "off" || opts.brand === 0);
    if (!from && !brand) return;
    var hasWM = brand && !!WM && (WM_READY || WM.complete) && WM.naturalWidth > 0;
    var parts = [];
    parts.push({ t: "heart" });
    if (from) parts.push({ t: "from " + from });
    else if (!hasWM) parts.push({ t: "from Proof" });
    if (hasWM && from) parts.push({ t: "\u00D7", faint: true });
    var size = 36, maxW = W - 160, gap = 16, wmH = 0, wmW = 0;
    function measure() {
      ctx.font = "600 " + size + "px Inter";
      parts.forEach(function (pt) { pt.w = pt.t === "heart" ? size * 0.84 : ctx.measureText(pt.t).width; });
      wmH = hasWM ? size * 1.5 : 0; wmW = hasWM ? wmH * WM.naturalWidth / WM.naturalHeight : 0;
      var total = parts.reduce(function (a, pt) { return a + pt.w; }, 0) + gap * (parts.length - 1);
      if (hasWM) total += wmW + (from ? gap : gap * 0.75);
      return total;
    }
    var total = measure();
    while (total > maxW && size > 22) { size -= 2; gap = Math.max(10, gap - 1); total = measure(); }
    var x = LEFT, mid = SIG_Y - size * 0.33;
    ctx.save();
    ctx.fillStyle = pal.ink; ctx.textBaseline = "alphabetic"; ctx.globalAlpha = 1;
    parts.forEach(function (pt) {
      if (pt.t === "heart") heart(ctx, x + pt.w * (15 / 32), mid + size * 0.02, pt.w);
      else if (pt.faint) { ctx.globalAlpha = 0.65; ctx.fillText(pt.t, x, SIG_Y); }
      else { fillLeft(ctx, pt.t, x, SIG_Y); }
      x += pt.w + gap;
    });
    ctx.globalAlpha = 1;
    if (hasWM) {
      if (!from) x -= gap * 0.25;
      var wy = mid - wmH / 2 + size * 0.03;
      if (luminance(pal.bg) < 0.2) {
        // Dark card: soft light halo so the wordmark's black shadow and outline stay visible.
        ctx.save();
        // Barely-there light edge so the sticker's black outline separates from a dark card.
        ctx.shadowColor = rgba(pal.ink, 0.55); ctx.shadowBlur = 2;
        ctx.drawImage(WM, x - wmW * WM_INSET, wy, wmW, wmH);
        ctx.restore();
      }
      ctx.drawImage(WM, x - wmW * WM_INSET, wy, wmW, wmH);
    }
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

  // ===== On-card editing (Dec 16, 2026): where "For [name]" and the seed sit on the card =====
  var ADD_NAME = "";
  function textSpots(opts) {
    var c = document.createElement("canvas").getContext("2d");
    var x = resolve(opts), pal = x.pal;
    var to = String(opts.to || "").trim(), msg = String(opts.msg || "").trim();
    var label = to ? "For " + to : "Add a name";
    fitText(c, label, W - 160, 76, 800, "Inter");
    var m = c.measureText(label), abl = m.actualBoundingBoxLeft || 0;
    var asc = m.actualBoundingBoxAscent || 56, desc = m.actualBoundingBoxDescent || 6;
    var name = { x: LEFT, y: 1350 - asc, w: m.width + abl, h: asc + desc, size: parseInt(c.font.split(" ")[1], 10) };
    var ty = 1350 + 70;
    var msgBox = null;
    if (msg) { fitText(c, msg, W - 160, 46, 500, "Inter"); var mm = c.measureText(msg); msgBox = { x: LEFT, y: ty - (mm.actualBoundingBoxAscent || 34), w: mm.width, h: (mm.actualBoundingBoxAscent || 34) + (mm.actualBoundingBoxDescent || 10) }; }
    var edited = !!opts.custom || !isOriginal(x.rule.id, cleanParams(x.rule.id, opts.params));
    var full = ("Rule " + x.rule.no + " \u00B7 " + x.rule.name + (edited ? " \u00B7 edited" : "") + " \u00B7 seed " + opts.seed).toUpperCase();
    var seedStr = ("seed " + opts.seed).toUpperCase();
    c.font = "500 24px 'Fira Code'";
    var pre = full.slice(0, full.length - seedStr.length), fm = c.measureText(full), pm = c.measureText(pre), sm = c.measureText(seedStr);
    var fabl = fm.actualBoundingBoxLeft || 0, base = H - 80;
    var fasc = fm.actualBoundingBoxAscent || 18, fdesc = fm.actualBoundingBoxDescent || 6;
    var seed = { x: LEFT + fabl + pm.width, y: base - fasc, w: sm.width, h: fasc + fdesc };
    var line = { x: LEFT, y: base - fasc, w: fm.width + fabl, h: fasc + fdesc };
    return { W: W, H: H, name: name, msg: msgBox, seed: seed, line: line, bg: pal.bg, ink: pal.ink, blankName: !to };
  }
  function rgba(hex, a) {
    var h = String(hex).replace("#", ""); if (h.length === 3) h = h.split("").map(function (q) { return q + q; }).join("");
    return "rgba(" + parseInt(h.substr(0, 2), 16) + "," + parseInt(h.substr(2, 2), 16) + "," + parseInt(h.substr(4, 2), 16) + "," + a + ")";
  }
  function rrect(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  // Preview only: yellow highlight behind "For [name]" and the seed, like the tappable rule words.
  // Never drawn by render(), so saved and shared PNGs stay clean.
  function paintEditMarks(canvas, opts) {
    var ctx = canvas.getContext("2d"), sp = textSpots(opts), dark = luminance(sp.bg) < 0.3;
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    [sp.name, sp.seed].forEach(function (b) {
      var px = 12, py = 8, x = b.x - px, y = b.y - py, w = b.w + px * 2, h = b.h + py * 2;
      ctx.save();
      rrect(ctx, x, y, w, h, 10); ctx.clip();
      ctx.fillStyle = dark ? "rgba(227,232,241,0.20)" : "rgba(227,232,241,0.95)"; ctx.fillRect(x, y, w, h);
      ctx.restore();
      ctx.save(); ctx.strokeStyle = sp.ink; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x + 4, y + h - 2); ctx.lineTo(x + w - 4, y + h - 2); ctx.stroke(); ctx.restore();
    });
    ctx.restore();
    // Redraw the words on top of the highlight.
    var pl = plan(opts);
    ctx.save(); ctx.fillStyle = sp.ink; ctx.textBaseline = "alphabetic";
    var to = String(opts.to || "").trim();
    if (to) { fitText(ctx, "For " + to, W - 160, 76, 800, "Inter"); fillLeft(ctx, "For " + to, LEFT, 1350); }
    else { ctx.globalAlpha = 0.45; fitText(ctx, "Add a name", W - 160, 76, 800, "Inter"); fillLeft(ctx, "Add a name", LEFT, 1350); ctx.globalAlpha = 1; }
    var edited = !!opts.custom || !isOriginal(pl.rule.id, pl.params);
    ctx.font = "500 24px 'Fira Code'"; ctx.globalAlpha = 0.75;
    fillLeft(ctx, ("Rule " + pl.rule.no + " \u00B7 " + pl.rule.name + (edited ? " \u00B7 edited" : "") + " \u00B7 seed " + opts.seed).toUpperCase(), LEFT, H - 80);
    ctx.restore();
    return sp;
  }

  global.RuleCards = { findPalette: findPalette, LEGACY_PALETTES: LEGACY_PALETTES, textSpots: textSpots, paintEditMarks: paintEditMarks, RULES: RULES, PALETTES: PALETTES, TOKENS: TOKENS, TEMPLATES: TEMPLATES, defaults: defaults, cleanParams: cleanParams, isOriginal: isOriginal, instructionParts: instructionParts, instructionText: instructionText, parseRule: parseRule, render: render, animate: animate, plan: plan, paintTextBand: paintTextBand, whenWordmark: whenWordmark, hash: hash, rng: rng };
})(window);
