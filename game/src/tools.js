// tools.js — the player's tools: the build toolbar, mouse placement and
// dragging, the bomb, erase and undo. Placement snaps to a light grid so
// structures line up; dragging grabs the nearest particle and pulls it.
'use strict';

var TOOLS = ['block', 'beam', 'ball', 'wheel', 'rope', 'bomb', 'erase'];

function makeTools(world, state, onChange) {
  var tools = {
    current: 'block',
    mouse: { x: 0, y: 0, down: false },
    grab: null, // {particle, body}
    dragOffset: { x: 0, y: 0 },
    undoStack: [],
    // The grid is 7px: a block is 84x42, and 42 is a multiple of 7, so
    // clicks a block-height apart always snap flush (no gap, no overlap),
    // while the grid is still fine enough for precise placement.
    grid: 7
  };

  function snap(v) { return Math.round(v / tools.grid) * tools.grid; }

  function snapshot() {
    tools.undoStack.push(JSON.stringify(serializeWorld(world)));
    if (tools.undoStack.length > 20) tools.undoStack.shift();
  }

  function undo() {
    var s = tools.undoStack.pop();
    if (!s) return false;
    restoreWorld(world, JSON.parse(s));
    onChange('undo');
    return true;
  }

  function place(x, y) {
    var t = tools.current;
    if (t === 'bomb') {
      explode(world, x, y, 190, 26);
      AudioBank.boom();
      onChange('bomb');
      return;
    }
    if (t === 'erase') {
      var b = nearestBody(world, x, y, 70);
      if (b) {
        snapshot();
        removeBody(world, b);
        AudioBank.click();
        onChange('erase');
      }
      return;
    }
    snapshot();
    var body = null;
    if (t === 'block') body = makeBlock(world, snap(x), snap(y), 0);
    else if (t === 'beam') body = makeBeam(world, snap(x), snap(y), 0);
    else if (t === 'ball') body = makeBall(world, x, y, 24);
    else if (t === 'wheel') body = makeWheel(world, x, y);
    else if (t === 'rope') body = makeRope(world, x, y - 60, 130);
    if (body) {
      state.partsUsed++;
      AudioBank.pop();
      onChange('place');
      // No wake here: a block placed gently on a sleeping stack should rest
      // on it, not shake it awake. A sleeping body is a solid wall, so the
      // new part settles on top and falls asleep in turn; waking the stack
      // on every placement is what lets a tall tower's lean grow row by row.
    }
  }

  function grabAt(x, y) {
    var best = null, bestD = 34, i, p, d;
    for (i = 0; i < world.particles.length; i++) {
      p = world.particles[i];
      if (p.pinned) continue;
      d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) { bestD = d; best = p; }
    }
    if (best) {
      tools.grab = { particle: best };
      tools.dragOffset = { x: best.x - x, y: best.y - y };
      if (best.body) wakeBody(best.body);
      return true;
    }
    return false;
  }

  function dragStep() {
    if (!tools.grab) return;
    var p = tools.grab.particle;
    var tx = tools.mouse.x + tools.dragOffset.x;
    var ty = tools.mouse.y + tools.dragOffset.y;
    // pull the particle toward the pointer, keeping its verlet velocity sane
    p.px = p.x;
    p.py = p.y;
    p.x += (tx - p.x) * 0.5;
    p.y += (ty - p.y) * 0.5;
  }

  function releaseGrab() { tools.grab = null; }

  return {
    tools: tools,
    place: place,
    undo: undo,
    snapshot: snapshot,
    grabAt: grabAt,
    dragStep: dragStep,
    releaseGrab: releaseGrab
  };
}

function serializeWorld(world) {
  return {
    bodies: world.bodies.map(function (b) {
      return {
        kind: b.kind, color: b.color, trim: b.trim,
        radius: b.radius || 0, spin: b.spin || 0,
        w: b.w || 0, h: b.h || 0,
        particles: b.particles.map(function (p) {
          return { x: p.x, y: p.y, r: p.r, invMass: p.invMass, pinned: p.pinned, isBall: !!p.isBall };
        }),
        sticks: b.sticks.map(function (s) {
          return { a: b.particles.indexOf(s.a), b: b.particles.indexOf(s.b), stiffness: s.stiffness };
        })
      };
    })
  };
}

function restoreWorld(world, data) {
  while (world.bodies.length > 0) removeBody(world, world.bodies[0]);
  data.bodies.forEach(function (bd) {
    var particles = bd.particles.map(function (pd) {
      var p = addParticle(world, pd.x, pd.y, pd.r, pd.invMass);
      if (pd.pinned) pinParticle(p);
      if (pd.isBall) p.isBall = true;
      return p;
    });
    var sticks = bd.sticks.map(function (sd) {
      return addStick(world, particles[sd.a], particles[sd.b], sd.stiffness);
    });
    var body = {
      kind: bd.kind, color: bd.color, trim: bd.trim,
      particles: particles, sticks: sticks,
      radius: bd.radius || 0, spin: bd.spin || 0,
      w: bd.w || 0, h: bd.h || 0
    };
    if (bd.kind === 'block' || bd.kind === 'beam') {
      particles.forEach(function (p) { p.quad = body; });
    }
    if (bd.kind === 'rope') {
      body.endBall = particles[particles.length - 1];
    }
    addBody(world, body);
  });
}
