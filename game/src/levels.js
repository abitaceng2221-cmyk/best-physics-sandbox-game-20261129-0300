// levels.js — the yard's modes and goals. Free play is pure sandbox; the three
// challenges give the player something to build toward, and each one checks
// its own win condition from the world every frame.
'use strict';

var MODES = {
  free: {
    name: 'Free Play',
    goal: 'Build anything. Blocks, beams, balls, wheels and ropes — then smash it.',
    hint: 'Click to place. Drag parts to move them. B drops a bomb.'
  },
  tower: {
    name: 'Tower Challenge',
    goal: 'Build a tower that reaches the red line and holds still for 3 seconds.',
    hint: 'Stack blocks and brace them with beams. Wide base, light top.'
  },
  knockdown: {
    name: 'Knockdown',
    goal: 'Knock the golden star off its perch with the wrecking ball.',
    hint: 'Drag the wrecking ball back, let go, and let it swing.'
  },
  bridge: {
    name: 'Bridge Challenge',
    goal: 'Span the gap so the red ball rolls across to the green flag.',
    hint: 'Lay beams across the gap, then press the ball button to roll one.'
  }
};

function clearMode(world) {
  while (world.bodies.length > 0) removeBody(world, world.bodies[0]);
  world.statics.length = 0;
}

function setupMode(world, mode) {
  clearMode(world);
  var state = { mode: mode, won: false, winTime: 0, holdTime: 0, partsUsed: 0, ballsRolled: 0, starStart: null };
  if (mode === 'tower') {
    // The line sits where an 8-block tower reaches it: a single column
    // stands reliably to 8 high, but 9 topples, so the line has to be
    // winnable by a careful builder, not a fantasy.
    state.lineY = 420;
  } else if (mode === 'knockdown') {
    // one solid column of crates with the star on top, and a long rope
    // hanging from a mast so the wrecking ball can actually reach it: the
    // ball's swing is a circle around its anchor, so the column has to sit
    // where that circle passes, at the height the ball swings through.
    // (Two side-by-side columns with a cap block squeezed the cap upward
    // and the old short rope could never reach the stack at all.)
    var i, x = 480, y = world.groundTop;
    for (i = 0; i < 3; i++) {
      makeBlock(world, x, y - 21 - i * 42, 0);
    }
    // the star sits exactly on the top block's top face: its centre is one
    // block half-height plus its own radius above the top block's centre,
    // so it does not drop onto the column and bounce it apart
    var topY = y - 21 - 2 * 42;
    var star = makeStar(world, x, topY - 21 - 16);
    state.star = star;
    state.starStart = { x: x, y: topY - 21 - 16 };
    var rope = makeRope(world, 300, 250, 420);
    rope.particles[0].x = 300;
    rope.particles[0].y = 250;
    state.wrecker = rope;
  } else if (mode === 'bridge') {
    // two cliffs with a gap between them; two stone piers stand in the gap
    // so a beam only ever has to span a short distance and can rest on two
    // solid supports instead of balancing on another beam's end
    world.statics.push({ x: 0, y: 520, w: 420, h: 200 });
    world.statics.push({ x: 510, y: 520, w: 80, h: 200 });
    world.statics.push({ x: 690, y: 520, w: 80, h: 200 });
    world.statics.push({ x: 860, y: 520, w: 420, h: 200 });
    state.goalZone = { x: 980, y: 440, w: 180, h: 80 };
    state.ballSpawn = { x: 90, y: 470 };
    state.ball = null;
  }
  return state;
}

function spawnBridgeBall(world, state) {
  if (state.ball) removeBody(world, state.ball);
  state.ball = makeBall(world, state.ballSpawn.x, state.ballSpawn.y, 22);
  // roll it to the right: verlet velocity is (x - px), so set px behind it
  var p = state.ball.particles[0];
  p.px = p.x - 9;
  state.ballsRolled++;
  return state.ball;
}

function checkGoal(world, state) {
  if (state.won) return 'won';
  if (state.mode === 'tower') {
    var i, top = Infinity;
    for (i = 0; i < world.bodies.length; i++) {
      var t = bodyTop(world.bodies[i]);
      if (t < top) top = t;
    }
    if (top < state.lineY) {
      // the tower must be nearly still to count
      var still = true, j;
      for (j = 0; j < world.bodies.length; j++) {
        if (bodySpeed(world.bodies[j]) > 1.2) { still = false; break; }
      }
      if (still) {
        state.holdTime += 1 / 60;
        if (state.holdTime >= 3) {
          state.won = true;
          state.score = Math.max(100, 1500 - state.partsUsed * 15);
          return 'won';
        }
        return 'holding';
      }
    }
    state.holdTime = 0;
    return 'building';
  }
  if (state.mode === 'knockdown') {
    var c = bodyCenter(state.star);
    var moved = Math.hypot(c.x - state.starStart.x, c.y - state.starStart.y);
    // 150px, not 110: the star bounces up ~120px while the column settles,
    // and that bounce alone must not count as a knockdown
    if (moved > 150 || c.y > world.groundTop - 30) {
      state.won = true;
      state.score = Math.max(100, 1200 - state.partsUsed * 10);
      return 'won';
    }
    return 'swinging';
  }
  if (state.mode === 'bridge') {
    if (state.ball) {
      var bc = bodyCenter(state.ball);
      var z = state.goalZone;
      if (bc.x > z.x && bc.x < z.x + z.w && bc.y > z.y && bc.y < z.y + z.h + 60) {
        state.won = true;
        state.score = 1000 + Math.max(0, 300 - state.partsUsed * 20);
        return 'won';
      }
      if (bc.y > world.groundTop - 24 && bc.x < 860 && bc.x > 420) {
        // the ball fell into the gap
        state.ball = null;
      }
    }
    return 'building';
  }
  return 'free';
}

function modeBestKey(mode) {
  return 'topple-yard-best-' + mode;
}

function loadBest(mode) {
  try {
    var v = window.localStorage.getItem(modeBestKey(mode));
    return v === null ? 0 : parseInt(v, 10) || 0;
  } catch (e) {
    return 0;
  }
}

function saveBest(mode, score) {
  try {
    var best = loadBest(mode);
    if (score > best) {
      window.localStorage.setItem(modeBestKey(mode), String(score));
      return true;
    }
  } catch (e) {
    // storage unavailable: the score still shows, it just is not kept
  }
  return false;
}
