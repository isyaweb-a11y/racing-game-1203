// Cars drawn as vector shapes, told apart by silhouette: a winged GT, a
// finned speedster and a boxy rally car, each in its driver's colours
// with a racing number, brake lights and a soft shadow.

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawWheel(ctx, x, y, steer) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(steer * 0.42);
  ctx.fillStyle = "#15161a";
  roundedRect(ctx, -8, -4.5, 16, 9, 3);
  ctx.fill();
  ctx.fillStyle = "#c9ccd4";
  ctx.beginPath();
  ctx.arc(0, 0, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// One car, nose pointing +x in local space. braking lights the tail.
export function drawCar(ctx, car, braking = false) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.heading);

  // Shadow.
  ctx.fillStyle = "rgba(25,16,8,0.34)";
  ctx.beginPath();
  ctx.ellipse(4, 7, 27, 15, 0, 0, Math.PI * 2);
  ctx.fill();

  drawWheel(ctx, 15, -13, car.steerVis);
  drawWheel(ctx, 15, 13, car.steerVis);
  drawWheel(ctx, -16, -13, 0);
  drawWheel(ctx, -16, 13, 0);

  // Body shell per silhouette.
  ctx.fillStyle = car.body;
  ctx.strokeStyle = "rgba(0,0,0,0.35)";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  if (car.shape === "fin") {
    // Long nose, narrow tail, centre fin.
    ctx.moveTo(28, 0);
    ctx.quadraticCurveTo(24, -10, 8, -11);
    ctx.lineTo(-14, -9);
    ctx.quadraticCurveTo(-25, -7, -25, 0);
    ctx.quadraticCurveTo(-25, 7, -14, 9);
    ctx.lineTo(8, 11);
    ctx.quadraticCurveTo(24, 10, 28, 0);
  } else if (car.shape === "box") {
    // Upright rally hatch: short nose, square tail.
    ctx.moveTo(23, -8);
    ctx.quadraticCurveTo(26, 0, 23, 8);
    ctx.lineTo(6, 13);
    ctx.lineTo(-22, 13);
    ctx.quadraticCurveTo(-26, 0, -22, -13);
    ctx.lineTo(6, -13);
    ctx.closePath();
  } else {
    // Winged GT: wide haunches, tapered nose.
    ctx.moveTo(27, 0);
    ctx.quadraticCurveTo(25, -9, 12, -11);
    ctx.lineTo(-8, -14);
    ctx.quadraticCurveTo(-24, -14, -24, -6);
    ctx.lineTo(-24, 6);
    ctx.quadraticCurveTo(-24, 14, -8, 14);
    ctx.lineTo(12, 11);
    ctx.quadraticCurveTo(25, 9, 27, 0);
  }
  ctx.fill();
  ctx.stroke();

  // Racing stripe and nose band.
  ctx.fillStyle = car.trim;
  ctx.fillRect(-22, -3.2, 46, 6.4);
  ctx.globalAlpha = 0.9;
  ctx.fillRect(17, -9, 5, 18);
  ctx.globalAlpha = 1;

  // Cockpit glass.
  ctx.fillStyle = "#1c2733";
  ctx.beginPath();
  if (car.shape === "box") ctx.ellipse(-2, 0, 12, 8.5, 0, 0, Math.PI * 2);
  else ctx.ellipse(0, 0, 11, 7.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(160,220,255,0.55)";
  ctx.beginPath();
  ctx.ellipse(3.5, -2.5, 5.5, 3, -0.4, 0, Math.PI * 2);
  ctx.fill();
  // Helmet.
  ctx.fillStyle = car.trim;
  ctx.beginPath();
  ctx.arc(-3, 0, 4.2, 0, Math.PI * 2);
  ctx.fill();

  // Rear wing / fin / roof spoiler: the silhouette signature.
  ctx.fillStyle = "#22242b";
  if (car.shape === "wing") {
    ctx.fillRect(-27, -16, 7, 32);
    ctx.fillStyle = car.trim;
    ctx.fillRect(-27, -16, 7, 4);
    ctx.fillRect(-27, 12, 7, 4);
  } else if (car.shape === "fin") {
    ctx.beginPath();
    ctx.moveTo(-24, 0);
    ctx.lineTo(-8, -2.6);
    ctx.lineTo(-8, 2.6);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(-26, -11, 5, 22);
  } else {
    ctx.fillRect(-25, -13, 6, 26);
    ctx.fillStyle = car.trim;
    ctx.fillRect(-25, -3, 6, 6);
  }

  // Number roundel on the nose.
  ctx.fillStyle = "#f8f5ec";
  ctx.beginPath();
  ctx.arc(13, 0, 6.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#1d1f26";
  ctx.font = "bold 9px Trebuchet MS, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(String(car.number), 13, 0.5);

  // Headlights and brake lights.
  ctx.fillStyle = "#ffe9a8";
  ctx.beginPath();
  ctx.arc(24, -7, 2.4, 0, Math.PI * 2);
  ctx.arc(24, 7, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = braking ? "#ff2d2d" : "#8c2f2f";
  if (braking) {
    ctx.shadowColor = "#ff2d2d";
    ctx.shadowBlur = 12;
  }
  ctx.fillRect(-25.5, -9, 3, 5);
  ctx.fillRect(-25.5, 4, 3, 5);
  ctx.shadowBlur = 0;

  ctx.restore();

  // Player marker: a bobbing chevron so you never lose your car.
  if (car.isPlayer) {
    const bob = Math.sin(performance.now() / 240) * 3;
    ctx.save();
    ctx.translate(car.x, car.y - 40 + bob);
    ctx.fillStyle = "#ffb75c";
    ctx.strokeStyle = "rgba(60,30,0,0.6)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, 9);
    ctx.lineTo(-9, -5);
    ctx.lineTo(9, -5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

// A car portrait for the garage cards: same drawing, parked.
export function drawCarPortrait(ctx, model, x, y, scale) {
  const ghost = {
    x: 0, y: 0, heading: 0, steerVis: 0, isPlayer: false,
    body: model.body, trim: model.trim, shape: model.shape, number: 1,
  };
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  drawCar(ctx, ghost, false);
  ctx.restore();
}
