// render.js — draws the yard on canvas: sky, ground, statics, every body, the
// goal markers and the impact dust. Materials are flat colours with a grain
// line or highlight so parts read as wood, metal and rubber at a glance.
'use strict';

function drawSky(ctx, w, h, groundTop, time) {
  var sky = ctx.createLinearGradient(0, 0, 0, groundTop);
  sky.addColorStop(0, '#7fb5e8');
  sky.addColorStop(1, '#cfe8f7');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, groundTop);
  // sun
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath();
  ctx.arc(1120, 90, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffedb0';
  ctx.beginPath();
  ctx.arc(1120, 90, 30, 0, Math.PI * 2);
  ctx.fill();
  // drifting clouds
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  var i, cx;
  for (i = 0; i < 4; i++) {
    cx = ((time * 12 + i * 340) % (w + 240)) - 120;
    drawCloud(ctx, cx, 70 + i * 46);
  }
  // distant hills
  ctx.fillStyle = '#8fb573';
  ctx.beginPath();
  ctx.moveTo(0, groundTop);
  ctx.quadraticCurveTo(220, groundTop - 90, 480, groundTop);
  ctx.quadraticCurveTo(760, groundTop - 120, 1040, groundTop);
  ctx.quadraticCurveTo(1180, groundTop - 60, 1280, groundTop);
  ctx.closePath();
  ctx.fill();
}

function drawCloud(ctx, x, y) {
  ctx.beginPath();
  ctx.arc(x, y, 26, 0, Math.PI * 2);
  ctx.arc(x + 28, y + 6, 22, 0, Math.PI * 2);
  ctx.arc(x + 56, y, 24, 0, Math.PI * 2);
  ctx.arc(x + 28, y - 12, 22, 0, Math.PI * 2);
  ctx.fill();
}

function drawGround(ctx, w, h, groundTop) {
  ctx.fillStyle = '#7a5a36';
  ctx.fillRect(0, groundTop, w, h - groundTop);
  ctx.fillStyle = '#5d9b4a';
  ctx.fillRect(0, groundTop, w, 14);
  ctx.fillStyle = '#4c7f3c';
  ctx.fillRect(0, groundTop + 14, w, 4);
  // pebbles
  ctx.fillStyle = '#6b4a2c';
  var i;
  for (i = 0; i < 40; i++) {
    var x = (i * 173) % w;
    var y = groundTop + 28 + ((i * 47) % 44);
    ctx.fillRect(x, y, 10, 5);
  }
}

function drawStatic(ctx, s, groundTop) {
  // a cliff: stone face with a grassy top
  ctx.fillStyle = '#8d8578';
  ctx.fillRect(s.x, s.y, s.w, s.h);
  ctx.fillStyle = '#6f675c';
  var i;
  for (i = 0; i < s.w / 46; i++) {
    ctx.fillRect(s.x + 8 + i * 46, s.y + 24 + ((i * 31) % 60), 22, 10);
  }
  ctx.fillStyle = '#5d9b4a';
  ctx.fillRect(s.x, s.y, s.w, 12);
  ctx.fillStyle = '#4c7f3c';
  ctx.fillRect(s.x, s.y + 12, s.w, 4);
}

function drawBody(ctx, body) {
  var i, p;
  if (body.kind === 'block' || body.kind === 'beam') {
    // perimeter particles run around the shape; the corners are 0, 3, 4, 7
    var c = [body.particles[0], body.particles[3], body.particles[4], body.particles[7]];
    ctx.beginPath();
    ctx.moveTo(c[0].x, c[0].y);
    for (i = 1; i < c.length; i++) ctx.lineTo(c[i].x, c[i].y);
    ctx.closePath();
    ctx.fillStyle = body.color;
    ctx.fill();
    ctx.strokeStyle = body.trim;
    ctx.lineWidth = 3;
    ctx.stroke();
    // grain line across the middle
    ctx.beginPath();
    ctx.moveTo((c[0].x + c[3].x) / 2, (c[0].y + c[3].y) / 2);
    ctx.lineTo((c[1].x + c[2].x) / 2, (c[1].y + c[2].y) / 2);
    ctx.strokeStyle = body.trim;
    ctx.lineWidth = 2;
    ctx.stroke();
    // corner bolts
    ctx.fillStyle = body.trim;
    for (i = 0; i < c.length; i++) {
      ctx.beginPath();
      ctx.arc(c[i].x, c[i].y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (body.kind === 'ball' || body.kind === 'star') {
    p = body.particles[0];
    if (body.kind === 'star') {
      drawStar(ctx, p.x, p.y, body.radius + 6, body.color, body.trim);
    } else {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = body.color;
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.25)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(p.x - p.r * 0.35, p.y - p.r * 0.35, p.r * 0.35, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fill();
    }
  } else if (body.kind === 'wheel') {
    p = body.particles[0];
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fillStyle = body.color;
    ctx.fill();
    ctx.strokeStyle = body.trim;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r * 0.45, 0, Math.PI * 2);
    ctx.fillStyle = body.trim;
    ctx.fill();
    // spokes
    ctx.strokeStyle = body.trim;
    ctx.lineWidth = 3;
    var a;
    for (a = 0; a < 3; a++) {
      var ang = body.spin + a * Math.PI / 3;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + Math.cos(ang) * p.r * 0.9, p.y + Math.sin(ang) * p.r * 0.9);
      ctx.stroke();
    }
  } else if (body.kind === 'rope') {
    // a mast holds the pin up: a line from the anchor to the top of the yard
    ctx.strokeStyle = '#6b4f2a';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(body.particles[0].x, body.particles[0].y);
    ctx.lineTo(body.particles[0].x, 0);
    ctx.stroke();
    ctx.strokeStyle = body.color;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(body.particles[0].x, body.particles[0].y);
    for (i = 1; i < body.particles.length; i++) {
      ctx.lineTo(body.particles[i].x, body.particles[i].y);
    }
    ctx.stroke();
    var end = body.endBall;
    ctx.beginPath();
    ctx.arc(end.x, end.y, end.r, 0, Math.PI * 2);
    ctx.fillStyle = '#3a3f46';
    ctx.fill();
    ctx.strokeStyle = '#22252a';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(end.x - 6, end.y - 6, 6, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fill();
  }
}

function drawStar(ctx, x, y, r, color, trim) {
  var i, ang;
  ctx.beginPath();
  for (i = 0; i < 10; i++) {
    ang = -Math.PI / 2 + i * Math.PI / 5;
    var rr = i % 2 === 0 ? r : r * 0.45;
    var px = x + Math.cos(ang) * rr;
    var py = y + Math.sin(ang) * rr;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = trim;
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawGoalMarks(ctx, world, state) {
  if (state.mode === 'tower') {
    ctx.save();
    ctx.strokeStyle = '#d23b2e';
    ctx.lineWidth = 3;
    ctx.setLineDash([12, 8]);
    ctx.beginPath();
    ctx.moveTo(60, state.lineY);
    ctx.lineTo(1220, state.lineY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#d23b2e';
    ctx.font = 'bold 18px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('REACH THIS LINE', 70, state.lineY - 10);
    if (state.holdTime > 0 && !state.won) {
      ctx.fillStyle = '#d23b2e';
      ctx.font = 'bold 22px sans-serif';
      ctx.fillText('HOLDING… ' + state.holdTime.toFixed(1) + 's', 560, state.lineY - 40);
    }
    ctx.restore();
  }
  if (state.mode === 'bridge' && state.goalZone) {
    var z = state.goalZone;
    ctx.save();
    ctx.fillStyle = 'rgba(61,163,93,0.25)';
    ctx.fillRect(z.x, z.y, z.w, z.h + 60);
    ctx.strokeStyle = '#3da35d';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    ctx.strokeRect(z.x, z.y, z.w, z.h + 60);
    ctx.setLineDash([]);
    // flag pole and flag
    ctx.strokeStyle = '#2e7d46';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(z.x + z.w / 2, z.y + z.h + 60);
    ctx.lineTo(z.x + z.w / 2, z.y - 10);
    ctx.stroke();
    ctx.fillStyle = '#3da35d';
    ctx.beginPath();
    ctx.moveTo(z.x + z.w / 2, z.y - 10);
    ctx.lineTo(z.x + z.w / 2 + 44, z.y + 4);
    ctx.lineTo(z.x + z.w / 2, z.y + 18);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2e7d46';
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('GOAL', z.x + z.w / 2, z.y + z.h + 84);
    ctx.restore();
  }
  if (state.mode === 'knockdown') {
    ctx.save();
    ctx.fillStyle = '#8a6a3b';
    ctx.fillRect(284, 100, 32, 24);
    ctx.fillStyle = '#5d9b4a';
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('CRANE', 240, 92);
    ctx.restore();
  }
}

function drawDust(ctx, dust) {
  var i, d;
  for (i = 0; i < dust.length; i++) {
    d = dust[i];
    ctx.fillStyle = 'rgba(190,170,140,' + (d.life / d.max * 0.7) + ')';
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r * (d.life / d.max), 0, Math.PI * 2);
    ctx.fill();
  }
}

function renderWorld(ctx, world, state, dust) {
  drawSky(ctx, world.width, world.height, world.groundTop, world.time);
  var i;
  for (i = 0; i < world.statics.length; i++) drawStatic(ctx, world.statics[i], world.groundTop);
  drawGoalMarks(ctx, world, state);
  drawGround(ctx, world.width, world.height, world.groundTop);
  for (i = 0; i < world.bodies.length; i++) drawBody(ctx, world.bodies[i]);
  drawDust(ctx, dust);
}
