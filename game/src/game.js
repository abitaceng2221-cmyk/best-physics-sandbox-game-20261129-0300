// game.js — Topple Yard: the main loop, the mode buttons, the HUD and the
// win screen. It wires the physics world, the tools, the levels and the
// renderer together, and exposes a small debug hook the maker uses to set up
// screenshot scenes.
'use strict';

(function () {
  var W = 1280, H = 800, GROUND = 720;
  var canvas = document.getElementById('yard');
  var ctx = canvas.getContext('2d');
  var world = makeWorld(W, H, GROUND);
  var state = setupMode(world, 'free');
  var dust = [];
  var paused = false;
  var best = 0;
  var score = 0;

  var toolKit = makeTools(world, state, function (what) {
    updateHud();
  });

  var el = {
    score: document.getElementById('score'),
    best: document.getElementById('best'),
    parts: document.getElementById('parts'),
    goal: document.getElementById('goal'),
    hint: document.getElementById('hint'),
    modeName: document.getElementById('mode-name'),
    overlay: document.getElementById('overlay'),
    overlayTitle: document.getElementById('overlay-title'),
    overlayText: document.getElementById('overlay-text'),
    overlayScore: document.getElementById('overlay-score'),
    overlayBtn: document.getElementById('overlay-btn')
  };

  function updateHud() {
    el.score.textContent = 'Score ' + score;
    el.best.textContent = 'Best ' + best;
    el.parts.textContent = 'Parts ' + world.bodies.length;
    el.goal.textContent = MODES[state.mode].goal;
    el.hint.textContent = MODES[state.mode].hint;
    el.modeName.textContent = MODES[state.mode].name;
  }

  function setMode(mode) {
    state = setupMode(world, mode);
    toolKit = makeTools(world, state, function () { updateHud(); });
    dust.length = 0;
    paused = false;
    score = 0;
    best = loadBest(mode);
    hideOverlay();
    document.querySelectorAll('#modes button').forEach(function (b) {
      b.classList.toggle('active', b.dataset.mode === mode);
    });
    updateHud();
  }

  function showWin() {
    var isBest = saveBest(state.mode, state.score);
    score = state.score;
    best = loadBest(state.mode);
    el.overlayTitle.textContent = 'Challenge complete!';
    el.overlayText.textContent = MODES[state.mode].name + ' finished with ' + state.partsUsed + ' parts placed.' + (isBest ? ' New best score!' : '');
    el.overlayScore.textContent = 'Score ' + state.score + '  ·  Best ' + best;
    el.overlay.classList.remove('hidden');
    AudioBank.win();
    updateHud();
  }

  function hideOverlay() { el.overlay.classList.add('hidden'); }

  function setTool(name) {
    toolKit.tools.current = name;
    document.querySelectorAll('#toolbar button[data-tool]').forEach(function (b) {
      b.classList.toggle('active', b.dataset.tool === name);
    });
  }

  // --- toolbar buttons ------------------------------------------------------
  document.querySelectorAll('#toolbar button[data-tool]').forEach(function (b) {
    b.addEventListener('click', function () {
      AudioBank.ensure();
      setTool(b.dataset.tool);
    });
  });
  document.querySelectorAll('#modes button').forEach(function (b) {
    b.addEventListener('click', function () {
      AudioBank.ensure();
      setMode(b.dataset.mode);
    });
  });
  document.getElementById('btn-undo').addEventListener('click', function () {
    if (toolKit.undo()) updateHud();
  });
  document.getElementById('btn-clear').addEventListener('click', function () {
    toolKit.snapshot();
    setMode(state.mode);
  });
  document.getElementById('btn-pause').addEventListener('click', function () {
    paused = !paused;
    this.textContent = paused ? 'Resume' : 'Pause';
  });
  document.getElementById('btn-ball').addEventListener('click', function () {
    if (state.mode === 'bridge') {
      spawnBridgeBall(world, state);
      AudioBank.pop();
      updateHud();
    }
  });
  document.getElementById('btn-sound').addEventListener('click', function () {
    AudioBank.enabled = !AudioBank.enabled;
    this.textContent = AudioBank.enabled ? 'Sound on' : 'Sound off';
  });
  el.overlayBtn.addEventListener('click', function () {
    setMode(state.mode);
  });

  // --- canvas input ---------------------------------------------------------
  function canvasPos(e) {
    var r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * (W / r.width), y: (e.clientY - r.top) * (H / r.height) };
  }
  canvas.addEventListener('pointerdown', function (e) {
    AudioBank.ensure();
    var pos = canvasPos(e);
    toolKit.tools.mouse.x = pos.x;
    toolKit.tools.mouse.y = pos.y;
    toolKit.tools.mouse.down = true;
    var t = toolKit.tools.current;
    if (t === 'bomb' || t === 'erase') {
      toolKit.place(pos.x, pos.y);
    } else if (!toolKit.grabAt(pos.x, pos.y)) {
      toolKit.place(pos.x, pos.y);
    }
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', function (e) {
    var pos = canvasPos(e);
    toolKit.tools.mouse.x = pos.x;
    toolKit.tools.mouse.y = pos.y;
  });
  canvas.addEventListener('pointerup', function () {
    toolKit.tools.mouse.down = false;
    toolKit.releaseGrab();
  });
  canvas.addEventListener('pointerleave', function () {
    toolKit.releaseGrab();
  });

  document.addEventListener('keydown', function (e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    var k = e.key.toLowerCase();
    var def = PART_DEFS;
    var found = null;
    Object.keys(def).forEach(function (name) {
      if (def[name].key && def[name].key.toLowerCase() === k) found = name;
    });
    if (found) { setTool(found); return; }
    if (k === 'u') { if (toolKit.undo()) updateHud(); }
    if (k === 'c') { toolKit.snapshot(); setMode(state.mode); }
    if (k === ' ') { paused = !paused; e.preventDefault(); }
  });

  // --- main loop ------------------------------------------------------------
  var last = performance.now();
  var acc = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!paused) {
      acc += dt;
      var step = 1 / 60;
      while (acc >= step) {
        stepWorld(world, step);
        toolKit.dragStep();
        acc -= step;
      }
      // dust and sounds from impacts
      var i, imp;
      for (i = 0; i < world.impacts.length; i++) {
        imp = world.impacts[i];
        if (imp.power > 0.35) {
          dust.push({ x: imp.x, y: imp.y, r: 6 + imp.power * 10, life: 0.5, max: 0.5 });
          if (imp.power > 0.6) AudioBank.thud(imp.power);
        }
      }
      for (i = dust.length - 1; i >= 0; i--) {
        dust[i].life -= dt;
        dust[i].y -= 12 * dt;
        if (dust[i].life <= 0) dust.splice(i, 1);
      }
      // wheels spin with their motion
      for (i = 0; i < world.bodies.length; i++) {
        var b = world.bodies[i];
        if (b.kind === 'wheel') {
          var p = b.particles[0];
          b.spin += (p.x - p.px) / b.radius;
        }
      }
      var result = checkGoal(world, state);
      if (result === 'won') showWin();
    }
    renderWorld(ctx, world, state, dust);
  }

  // --- debug hook for scripted play-testing and screenshots -----------------
  window.__yard = {
    world: world,
    setMode: setMode,
    setTool: setTool,
    state: function () { return state; },
    place: function (tool, x, y) { setTool(tool); toolKit.place(x, y); },
    step: function (n) {
      var i;
      for (i = 0; i < n; i++) stepWorld(world, 1 / 60);
      renderWorld(ctx, world, state, dust);
    },
    bomb: function (x, y) { explode(world, x, y, 190, 26); },
    bodies: function () { return world.bodies.length; }
  };

  best = loadBest('free');
  setTool('block');
  updateHud();
  requestAnimationFrame(frame);
})();
