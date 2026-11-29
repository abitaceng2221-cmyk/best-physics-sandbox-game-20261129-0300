// physics.js — a tiny verlet physics world written for this game: particles,
// sticks and collisions. No engine is vendored; gravity, integration,
// constraints and contacts are all in this file.
'use strict';

function makeWorld(width, height, groundTop) {
  return {
    width: width,
    height: height,
    groundTop: groundTop,
    gravity: 1700,
    damping: 0.998,
    particles: [],
    sticks: [],
    bodies: [],
    statics: [], // axis-aligned blocks that never move: {x, y, w, h}
    impacts: [], // {x, y, power} filled during a step, read by the game
    time: 0
  };
}

function addParticle(world, x, y, radius, invMass) {
  var p = {
    x: x, y: y, px: x, py: y,
    r: radius,
    invMass: (invMass === undefined || invMass === null) ? 1 : invMass,
    pinned: false
  };
  world.particles.push(p);
  return p;
}

function pinParticle(p) {
  p.pinned = true;
  p.invMass = 0;
  return p;
}

function addStick(world, a, b, stiffness) {
  var s = {
    a: a, b: b,
    rest: Math.hypot(a.x - b.x, a.y - b.y),
    stiffness: (stiffness === undefined || stiffness === null) ? 1 : stiffness
  };
  world.sticks.push(s);
  return s;
}

function addBody(world, body) {
  body.asleep = false;
  body.sleepTimer = 0;
  var i;
  for (i = 0; i < body.particles.length; i++) body.particles[i].body = body;
  world.bodies.push(body);
  return body;
}

function wakeBody(body) {
  if (!body) return;
  body.asleep = false;
  body.sleepTimer = 0;
}

function removeBody(world, body) {
  var i;
  for (i = 0; i < body.particles.length; i++) {
    var pi = world.particles.indexOf(body.particles[i]);
    if (pi >= 0) world.particles.splice(pi, 1);
  }
  for (i = 0; i < body.sticks.length; i++) {
    var si = world.sticks.indexOf(body.sticks[i]);
    if (si >= 0) world.sticks.splice(si, 1);
  }
  var bi = world.bodies.indexOf(body);
  if (bi >= 0) world.bodies.splice(bi, 1);
}

function integrate(world, h) {
  var g = world.gravity * h * h;
  var i, p, vx, vy;
  for (i = 0; i < world.particles.length; i++) {
    p = world.particles[i];
    if (p.pinned) continue;
    if (p.body && p.body.asleep) continue;
    vx = (p.x - p.px) * world.damping;
    vy = (p.y - p.py) * world.damping;
    p.px = p.x;
    p.py = p.y;
    p.x += vx;
    p.y += vy + g;
  }
}

function satisfySticks(world) {
  // Gauss-Seidel order bias: the sticks processed first "win" over later
  // ones, and a fixed order turns a symmetric vertical squash into a
  // one-sided shear that slowly walks a stack sideways. Alternating the
  // sweep direction each pass cancels that bias.
  world.stickPass = (world.stickPass || 0) + 1;
  var forward = world.stickPass % 2 === 1;
  var i, s, dx, dy, dist, diff, off, im;
  var n = world.sticks.length;
  for (var k = 0; k < n; k++) {
    i = forward ? k : n - 1 - k;
    s = world.sticks[i];
    if (s.a.body && s.a.body.asleep && s.b.body && s.b.body.asleep) continue;
    dx = s.b.x - s.a.x;
    dy = s.b.y - s.a.y;
    dist = Math.hypot(dx, dy);
    if (dist === 0) continue;
    diff = (dist - s.rest) / dist;
    im = s.a.invMass + s.b.invMass;
    if (im === 0) continue;
    off = diff * s.stiffness / im;
    s.a.x += dx * off * s.a.invMass;
    s.a.y += dy * off * s.a.invMass;
    s.b.x -= dx * off * s.b.invMass;
    s.b.y -= dy * off * s.b.invMass;
  }
}

function collideParticles(world) {
  // circle contact between single particles only (balls, wheels, rope links,
  // stars). Quad corners never touch each other this way: two blocks meet
  // face to face through collideQuads below, which is what keeps a stack
  // standing instead of jittering apart.
  var i, j, a, b, dx, dy, dist, min, push, im;
  for (i = 0; i < world.particles.length; i++) {
    a = world.particles[i];
    if (a.quad) continue;
    for (j = i + 1; j < world.particles.length; j++) {
      b = world.particles[j];
      if (b.quad) continue;
      if (a.body && a.body.asleep && b.body && b.body.asleep) continue;
      if (a.body && a.body.asleep) {
        if (Math.hypot(b.x - b.px, b.y - b.py) > 1.5) wakeBody(a.body); else continue;
      }
      if (b.body && b.body.asleep) {
        if (Math.hypot(a.x - a.px, a.y - a.py) > 1.5) wakeBody(b.body); else continue;
      }
      if (a.invMass === 0 && b.invMass === 0) continue;
      dx = b.x - a.x;
      dy = b.y - a.y;
      min = a.r + b.r;
      dist = Math.hypot(dx, dy);
      if (dist === 0 || dist >= min) continue;
      push = (min - dist) / dist;
      im = a.invMass + b.invMass;
      if (im === 0) continue;
      a.x -= dx * push * (a.invMass / im);
      a.y -= dy * push * (a.invMass / im);
      b.x += dx * push * (b.invMass / im);
      b.y += dy * push * (b.invMass / im);
      if (min - dist > 2) {
        world.impacts.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, power: Math.min(1, (min - dist) / 14) });
      }
    }
  }
}

function quadFrame(body) {
  var c = body.particles;
  var cx = (c[0].x + c[3].x + c[4].x + c[7].x) / 4;
  var cy = (c[0].y + c[3].y + c[4].y + c[7].y) / 4;
  var ang = Math.atan2(c[3].y - c[0].y, c[3].x - c[0].x);
  return { cx: cx, cy: cy, cos: Math.cos(ang), sin: Math.sin(ang), hw: body.w / 2, hh: body.h / 2 };
}

function collideParticleQuad(world, p, body, frame, reactions) {
  // A sleeping body is a solid wall: it does not move, but it still pushes
  // other particles out of its faces. (Returning early here used to let
  // awake bodies fall straight through sleeping ones.) A fast hit wakes it.
  var pSpeed = Math.hypot(p.x - p.px, p.y - p.py);
  var bodyAwake = !body.asleep;
  if (body.asleep) {
    if (pSpeed > 1.5) { wakeBody(body); bodyAwake = true; }
  }
  if (p.body && p.body.asleep) {
    // the particle belongs to a sleeping body and cannot be moving on its
    // own; only a fast-moving quad can disturb it
    if (bodySpeed(body) > 1.5) wakeBody(p.body); else return;
  }
  // A quad's own corner particles are points on its faces, not discs: they
  // touch another quad only once their centre crosses its face. Giving them
  // their full radius here would make two flush faces shove each other apart
  // forever. Single particles (balls, wheels, stars) keep their real radius.
  var r = p.quad ? 0 : p.r;
  var dx = p.x - frame.cx, dy = p.y - frame.cy;
  var lx = dx * frame.cos + dy * frame.sin;
  var ly = -dx * frame.sin + dy * frame.cos;
  var qx = Math.max(-frame.hw, Math.min(lx, frame.hw));
  var qy = Math.max(-frame.hh, Math.min(ly, frame.hh));
  var ox = lx - qx, oy = ly - qy;
  var dist = Math.hypot(ox, oy);
  // dist is 0 when the particle is inside the quad (its closest point is
  // itself); outside, contact needs dist below the radius
  var inside = (dist === 0);
  if (!inside && dist >= r) return;
  var pushX, pushY;
  if (!inside) {
    var push = (r - dist) / dist;
    pushX = ox * push;
    pushY = oy * push;
  } else {
    // deep inside the quad: leave along the shallowest axis. A particle
    // sitting exactly on a corner has both penetrations near zero, so the
    // horizontal axis must win clearly; otherwise a resting stack gets
    // shoved sideways corner by corner.
    var px = frame.hw - Math.abs(lx), py = frame.hh - Math.abs(ly);
    if (px < py - 0.5) { pushX = (lx > 0 ? px + r : -(px + r)); pushY = 0; }
    else { pushX = 0; pushY = (ly > 0 ? py + r : -(py + r)); }
  }
  var mag = Math.hypot(pushX, pushY);
  // A deep overlap must resolve gradually, not in one kick: a 6px push in a
  // single substep is a 720 px/s velocity kick in verlet terms, and that is
  // what launches a settling stack apart. Quad faces resolve 2px at a time.
  // Two beams overlapping to form a bridge resolve even more gently
  // (0.5px): they are long and thin, and a hard shove tips them off each
  // other instead of settling them into a shingle.
  var beamBeam = p.body && p.body.kind === 'beam' && body.kind === 'beam';
  var cap = beamBeam ? 0.5 : (p.quad ? 2 : 8);
  if (mag > cap) { pushX *= cap / mag; pushY *= cap / mag; mag = cap; }
  var wx = pushX * frame.cos - pushY * frame.sin;
  var wy = pushX * frame.sin + pushY * frame.cos;
  // share the correction between the particle and the whole quad
  var qInv = 0, i;
  for (i = 0; i < body.particles.length; i++) qInv += body.particles[i].invMass;
  qInv = qInv / body.particles.length;
  var im = p.invMass + qInv;
  if (im === 0) return;
  var wa = p.invMass / im, wb = qInv / im;
  if (!bodyAwake) { wa = 1; wb = 0; }
  p.x += wx * wa;
  p.y += wy * wa;
  // a particle pushed upward is resting on something: that support is what
  // lets its body fall asleep later (a body in mid-air never sleeps)
  if (wy < 0 && p.body) p.body.supported = true;
  // The reaction on the quad is accumulated, not applied per contact: four
  // bottom particles resting on one face would otherwise shove the whole
  // quad down four times over, which hammers a stack apart.
  if (reactions) {
    var acc = reactions.get(body);
    if (!acc) { acc = { x: 0, y: 0, n: 0 }; reactions.set(body, acc); }
    acc.x += -wx * wb;
    acc.y += -wy * wb;
    acc.n++;
  }
  // (No friction here: applying it inside every contact pass ratchets a
  // resting stack sideways. Rolling resistance lives in the statics pass.)
  if (mag > 2) {
    world.impacts.push({ x: p.x, y: p.y, power: Math.min(1, mag / 8) });
  }
}

function collideQuads(world) {
  var quads = [];
  var i, j;
  for (i = 0; i < world.bodies.length; i++) {
    if (world.bodies[i].kind === 'block' || world.bodies[i].kind === 'beam') {
      quads.push(world.bodies[i]);
    }
  }
  var frames = quads.map(quadFrame);
  var reactions = new Map();
  // every quad particle against every other quad's solid face
  for (i = 0; i < quads.length; i++) {
    for (j = 0; j < quads.length; j++) {
      if (i === j) continue;
      var k;
      for (k = 0; k < quads[i].particles.length; k++) {
        collideParticleQuad(world, quads[i].particles[k], quads[j], frames[j], reactions);
      }
    }
  }
  // apply each quad's averaged reaction once, after all contacts were seen
  reactions.forEach(function (acc, body) {
    var mx = acc.x / acc.n, my = acc.y / acc.n;
    var q;
    for (q = 0; q < body.particles.length; q++) {
      body.particles[q].x += mx;
      body.particles[q].y += my;
    }
  });
  reactions.clear();
  // every single particle against every quad's solid face
  for (i = 0; i < world.particles.length; i++) {
    var p = world.particles[i];
    if (p.quad) continue;
    for (j = 0; j < quads.length; j++) {
      collideParticleQuad(world, p, quads[j], frames[j], reactions);
    }
  }
  reactions.forEach(function (acc, body) {
    var mx = acc.x / acc.n, my = acc.y / acc.n;
    var q;
    for (q = 0; q < body.particles.length; q++) {
      body.particles[q].x += mx;
      body.particles[q].y += my;
    }
  });
}

function collideRect(world, p, rx, ry, rw, rh) {
  var cx = Math.max(rx, Math.min(p.x, rx + rw));
  var cy = Math.max(ry, Math.min(p.y, ry + rh));
  var dx = p.x - cx;
  var dy = p.y - cy;
  var dist = Math.hypot(dx, dy);
  if (dist >= p.r) return;
  if (dist === 0) {
    // particle is inside the rect: push it out along the shallowest side
    var left = p.x - rx;
    var right = rx + rw - p.x;
    var top = p.y - ry;
    var bottom = ry + rh - p.y;
    var m = Math.min(left, right, top, bottom);
    if (m === top) { p.y = ry - p.r; }
    else if (m === bottom) { p.y = ry + rh + p.r; }
    else if (m === left) { p.x = rx - p.r; }
    else { p.x = rx + rw + p.r; }
    return;
  }
  var push = (p.r - dist) / dist;
  p.x += dx * push;
  p.y += dy * push;
  // ground friction: bleed off sideways speed while resting on a surface.
  // balls and wheels roll, so they carry far less friction than blocks.
  if (dy < -dist * 0.7) {
    var fr = (p.friction === undefined || p.friction === null) ? 0.02 : p.friction;
    p.px += (p.x - p.px) * fr;
    if (p.body) p.body.supported = true;
  }
}

function collideStatics(world) {
  var i, p, s;
  for (i = 0; i < world.particles.length; i++) {
    p = world.particles[i];
    if (p.pinned) continue;
    if (p.body && p.body.asleep) continue;
    if (p.y + p.r > world.groundTop) {
      if (p.y - p.py > 6) {
        world.impacts.push({ x: p.x, y: world.groundTop, power: Math.min(1, (p.y - p.py) / 24) });
      }
      p.y = world.groundTop - p.r;
      if (p.body) p.body.supported = true;
    }
    if (p.x - p.r < 0) p.x = p.r;
    if (p.x + p.r > world.width) p.x = world.width - p.r;
    if (p.y - p.r < 0) p.y = p.r;
    for (s = 0; s < world.statics.length; s++) {
      collideRect(world, p, world.statics[s].x, world.statics[s].y, world.statics[s].w, world.statics[s].h);
    }
  }
}

function explode(world, cx, cy, radius, power) {
  var i, p, dx, dy, dist, f;
  for (i = 0; i < world.bodies.length; i++) {
    var b = world.bodies[i];
    var c = bodyCenter(b);
    if (Math.hypot(c.x - cx, c.y - cy) < radius * 1.5) wakeBody(b);
  }
  for (i = 0; i < world.particles.length; i++) {
    p = world.particles[i];
    if (p.pinned) continue;
    dx = p.x - cx;
    dy = p.y - cy;
    dist = Math.hypot(dx, dy);
    if (dist > radius || dist === 0) continue;
    f = (1 - dist / radius) * power;
    p.px -= (dx / dist) * f;
    p.py -= (dy / dist) * f - f * 0.35;
  }
  world.impacts.push({ x: cx, y: cy, power: 1 });
}

function stepWorld(world, dt) {
  // Four small substeps with two stick passes each: a small gravity step
  // keeps penetrations tiny, and few stick passes keep the solver from
  // over-correcting the shape and pumping energy into a resting stack.
  var sub = 4;
  var h = dt / sub;
  var s, i;
  world.impacts.length = 0;
  for (i = 0; i < world.bodies.length; i++) world.bodies[i].supported = false;
  for (s = 0; s < sub; s++) {
    integrate(world, h);
    for (i = 0; i < 2; i++) satisfySticks(world);
    collideParticles(world);
    collideQuads(world);
    collideStatics(world);
  }
  // put bodies to sleep once they have sat still: a sleeping stack cannot
  // drift or tip, and it wakes the moment something fast touches it
  for (i = 0; i < world.bodies.length; i++) {
    var b = world.bodies[i];
    if (b.asleep) continue;
    // A resting stack wobbles at ~0.2-0.3 px/step while its contacts settle,
    // so the threshold has to sit above that wobble but below any real
    // motion; 12 frames of that is enough to call it at rest and freeze
    // the stack before the slow lean can grow.
    if (bodySpeed(b) < 0.6 && b.supported) {
      b.sleepTimer++;
      if (b.sleepTimer > 12) {
        b.asleep = true;
        var k;
        for (k = 0; k < b.particles.length; k++) {
          b.particles[k].px = b.particles[k].x;
          b.particles[k].py = b.particles[k].y;
        }
      }
    } else {
      b.sleepTimer = 0;
    }
  }
  world.time += dt;
}

function bodySpeed(body) {
  var top = 0, i, p, v;
  for (i = 0; i < body.particles.length; i++) {
    p = body.particles[i];
    v = Math.hypot(p.x - p.px, p.y - p.py);
    if (v > top) top = v;
  }
  return top;
}
