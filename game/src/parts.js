// parts.js — the buildable parts of the yard: blocks, beams, balls, wheels and
// ropes. Each part is a body of verlet particles held together by sticks, so
// it bends a little, stacks, topples and breaks apart under force.
'use strict';

var PART_DEFS = {
  block: { name: 'Block', key: '1', w: 84, h: 42 },
  beam: { name: 'Beam', key: '2', w: 150, h: 20 },
  ball: { name: 'Ball', key: '3', r: 24 },
  wheel: { name: 'Wheel', key: '4', r: 26 },
  rope: { name: 'Rope', key: '5', len: 130 },
  bomb: { name: 'Bomb', key: 'B' },
  erase: { name: 'Erase', key: 'E' }
};

function quadBody(world, cx, cy, w, h, angle, kind, color, trim) {
  var hw = w / 2, hh = h / 2;
  var cos = Math.cos(angle), sin = Math.sin(angle);
  var inv = 1 / (w * h) * 4200;
  // perimeter particles: corners plus two midpoints on each long edge, so a
  // ball can roll along the top face instead of falling between corners
  var offsets = [
    [-hw, -hh], [-hw / 3, -hh], [hw / 3, -hh], [hw, -hh],
    [hw, hh], [hw / 3, hh], [-hw / 3, hh], [-hw, hh]
  ];
  var particles = offsets.map(function (o) {
    return addParticle(world,
      cx + o[0] * cos - o[1] * sin,
      cy + o[0] * sin + o[1] * cos, 4, inv);
  });
  var body = {
    kind: kind, color: color, trim: trim, w: w, h: h,
    particles: particles,
    sticks: [], angle: angle
  };
  var i;
  for (i = 0; i < particles.length; i++) {
    body.sticks.push(addStick(world, particles[i], particles[(i + 1) % particles.length]));
  }
  body.sticks.push(addStick(world, particles[0], particles[4]));
  body.sticks.push(addStick(world, particles[2], particles[6]));
  body.sticks.push(addStick(world, particles[1], particles[5]));
  body.sticks.push(addStick(world, particles[3], particles[7]));
  body.sticks.push(addStick(world, particles[0], particles[2]));
  body.sticks.push(addStick(world, particles[4], particles[6]));
  particles.forEach(function (p) { p.friction = 0.02; p.quad = body; });
  addBody(world, body);
  return body;
}

function makeBlock(world, x, y, angle) {
  var mats = [
    { color: '#b07a45', trim: '#8a5c2e' },
    { color: '#c98f4e', trim: '#96683a' },
    { color: '#a06a38', trim: '#7d5228' }
  ];
  var m = mats[Math.floor(Math.random() * mats.length)];
  return quadBody(world, x, y, 84, 42, angle || 0, 'block', m.color, m.trim);
}

function makeBeam(world, x, y, angle) {
  return quadBody(world, x, y, 150, 20, angle || 0, 'beam', '#7d8a99', '#5b6773');
}

function makeBall(world, x, y, radius) {
  var r = radius || 24;
  var colors = ['#d94f3d', '#3d7dd9', '#3da35d', '#e0a32e'];
  var p = addParticle(world, x, y, r, 1 / (r * r) * 5200);
  p.friction = 0.003;
  var body = {
    kind: 'ball', color: colors[Math.floor(Math.random() * colors.length)],
    trim: '#ffffff', particles: [p], sticks: [], radius: r, spin: 0
  };
  addBody(world, body);
  return body;
}

function makeWheel(world, x, y) {
  var p = addParticle(world, x, y, 26, 1 / (26 * 26) * 5200);
  p.friction = 0.003;
  var body = {
    kind: 'wheel', color: '#2e2a26', trim: '#c8c2b8',
    particles: [p], sticks: [], radius: 26, spin: Math.random() * Math.PI
  };
  addBody(world, body);
  return body;
}

function makeRope(world, ax, ay, length) {
  var step = 14;
  var n = Math.max(3, Math.round(length / step));
  var particles = [];
  var sticks = [];
  var i, p, prev;
  for (i = 0; i <= n; i++) {
    p = addParticle(world, ax, ay + i * step, 4, 0.6);
    if (i === 0) pinParticle(p);
    particles.push(p);
    if (prev) sticks.push(addStick(world, prev, p, 0.95));
    prev = p;
  }
  // the end ball is heavy on purpose: a wrecking ball should smash crates
  var end = addParticle(world, ax, ay + (n + 1) * step, 20, 0.4);
  end.isBall = true;
  sticks.push(addStick(world, particles[particles.length - 1], end, 0.95));
  particles.push(end);
  var body = {
    kind: 'rope', color: '#8a6a3b', trim: '#6b4f2a',
    particles: particles, sticks: sticks, endBall: end
  };
  addBody(world, body);
  return body;
}

function makeStar(world, x, y) {
  var p = addParticle(world, x, y, 16, 1 / (16 * 16) * 5200);
  var body = {
    kind: 'star', color: '#f2c230', trim: '#b8860b',
    particles: [p], sticks: [], radius: 16, spin: 0
  };
  addBody(world, body);
  return body;
}

function bodyCenter(body) {
  var x = 0, y = 0, i;
  for (i = 0; i < body.particles.length; i++) {
    x += body.particles[i].x;
    y += body.particles[i].y;
  }
  return { x: x / body.particles.length, y: y / body.particles.length };
}

function bodyTop(body) {
  var top = Infinity, i;
  for (i = 0; i < body.particles.length; i++) {
    if (body.particles[i].y < top) top = body.particles[i].y;
  }
  return top;
}

function nearestBody(world, x, y, maxDist) {
  var best = null, bestD = maxDist, i, c, d;
  for (i = 0; i < world.bodies.length; i++) {
    c = bodyCenter(world.bodies[i]);
    d = Math.hypot(c.x - x, c.y - y);
    if (d < bestD) { bestD = d; best = world.bodies[i]; }
  }
  return best;
}
