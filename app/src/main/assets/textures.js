import * as THREE from "./three/three.module.min.js";

function makeCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

function finalizeTexture(canvas, repeatX = 1, repeatY = 1, isColor = true) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isColor && typeof THREE.SRGBColorSpace !== "undefined") {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

export function makeHelipadDeckTexture() {
  const c = makeCanvas(512, 512);
  const ctx = c.getContext("2d");

  // Dark metallic brushed asphalt base
  const grad = ctx.createRadialGradient(256, 256, 30, 256, 256, 256);
  grad.addColorStop(0, "#1f2e48");
  grad.addColorStop(0.55, "#142033");
  grad.addColorStop(1, "#0b1220");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle brushed metal / panel seams
  ctx.strokeStyle = "rgba(148,163,184,0.14)";
  ctx.lineWidth = 2;
  for (let i = 0; i <= 512; i += 64) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 512); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(512, i); ctx.stroke();
  }

  // Fine surface grain
  for (let i = 0; i < 1800; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const a = 0.03 + Math.random() * 0.06;
    ctx.fillStyle = Math.random() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Outer dashed blue tactical ring
  ctx.strokeStyle = "rgba(56,189,248,0.8)";
  ctx.lineWidth = 6;
  ctx.setLineDash([28, 16]);
  ctx.beginPath();
  ctx.arc(256, 256, 212, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Yellow caution ring
  ctx.strokeStyle = "rgba(250,204,21,0.82)";
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(256, 256, 162, 0, Math.PI * 2);
  ctx.stroke();

  // Crisp glowing inner circle
  ctx.strokeStyle = "rgba(255,255,255,0.45)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(256, 256, 122, 0, Math.PI * 2);
  ctx.stroke();

  // Iconic Helipad "H"
  ctx.fillStyle = "rgba(248,250,252,0.72)";
  ctx.fillRect(198, 178, 24, 156);
  ctx.fillRect(290, 178, 24, 156);
  ctx.fillRect(198, 244, 116, 24);

  // Subtle corner chevrons
  ctx.strokeStyle = "rgba(250,204,21,0.55)";
  ctx.lineWidth = 6;
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.translate(256, 256);
    ctx.rotate((i * Math.PI) / 2 + Math.PI / 4);
    ctx.beginPath();
    ctx.moveTo(185, -14);
    ctx.lineTo(199, 0);
    ctx.lineTo(185, 14);
    ctx.stroke();
    ctx.restore();
  }

  return finalizeTexture(c, 1, 1, true);
}

export function makeConcreteBuildingTexture() {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext("2d");

  // Warm sunlit tactical concrete wall gradient
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, "#cbd5e1");
  grad.addColorStop(0.75, "#94a3b8");
  grad.addColorStop(1, "#526072");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Noise / weathering
  for (let i = 0; i < 900; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    ctx.fillStyle = Math.random() > 0.5 ? "rgba(255,255,255,0.06)" : "rgba(15,23,42,0.08)";
    ctx.fillRect(x, y, 3, 2);
  }

  // Concrete panel seams
  ctx.strokeStyle = "rgba(30,41,59,0.42)";
  ctx.lineWidth = 2;
  for (let y = 0; y <= 256; y += 64) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y); ctx.stroke();
  }
  for (let x = 0; x <= 256; x += 64) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 256); ctx.stroke();
  }

  // Recessed tactical windows row
  for (let x = 22; x < 230; x += 56) {
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(x, 54, 38, 30);
    const wg = ctx.createLinearGradient(x, 54, x + 38, 84);
    wg.addColorStop(0, "#38bdf8");
    wg.addColorStop(0.45, "#0f172a");
    wg.addColorStop(1, "#0284c7");
    ctx.fillStyle = wg;
    ctx.fillRect(x + 3, 57, 32, 24);
    // window frame highlight
    ctx.strokeStyle = "rgba(248,250,252,0.35)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x + 3, 57, 32, 24);
  }

  // Lower yellow-orange hazard accent stripe
  ctx.fillStyle = "#f59e0b";
  ctx.fillRect(0, 206, 256, 14);
  ctx.fillStyle = "#1e293b";
  for (let x = -20; x < 280; x += 28) {
    ctx.beginPath();
    ctx.moveTo(x, 220);
    ctx.lineTo(x + 12, 220);
    ctx.lineTo(x + 22, 206);
    ctx.lineTo(x + 10, 206);
    ctx.closePath();
    ctx.fill();
  }

  // Base grime border
  ctx.fillStyle = "rgba(15,23,42,0.45)";
  ctx.fillRect(0, 232, 256, 24);

  return finalizeTexture(c, 1, 1, true);
}

export function makeCorrugatedContainerTexture(baseHex = "#d97706", darkHex = "#92400e", label = "SOLARIS") {
  const c = makeCanvas(256, 128);
  const ctx = c.getContext("2d");

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 128);

  // Corrugated vertical steel ribs
  for (let x = 8; x < 248; x += 12) {
    ctx.fillStyle = darkHex;
    ctx.fillRect(x, 12, 4, 104);
    ctx.fillStyle = "rgba(255,255,255,0.2)";
    ctx.fillRect(x + 4, 12, 2, 104);
  }

  // Heavy outer steel frame
  ctx.strokeStyle = "#1e293b";
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 246, 118);

  // Corner lock plates
  ctx.fillStyle = "#334155";
  [[0, 0], [238, 0], [0, 110], [238, 110]].forEach(([x, y]) => {
    ctx.fillRect(x, y, 18, 18);
  });

  // Cargo stencil label
  ctx.fillStyle = "rgba(248,250,252,0.9)";
  ctx.font = "900 22px system-ui, sans-serif";
  ctx.fillText(label, 24, 48);
  ctx.fillStyle = "rgba(248,250,252,0.7)";
  ctx.fillRect(24, 58, 64, 5);
  ctx.fillRect(24, 68, 42, 4);

  return finalizeTexture(c, 1, 1, true);
}

export function makeTerrainDetailTexture() {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext("2d");
  // Neutral mid-light base so vertexColors stay rich and vibrant
  ctx.fillStyle = "#d8d8d8";
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 3600; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const light = Math.random() > 0.45;
    ctx.fillStyle = light ? "rgba(255,255,255,0.24)" : "rgba(0,0,0,0.18)";
    ctx.fillRect(x, y, light ? 2 : 3, light ? 3 : 2);
  }
  return finalizeTexture(c, 22, 22, true);
}

export function makeRoadTexture() {
  const c = makeCanvas(128, 256);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#334155";
  ctx.fillRect(0, 0, 128, 256);

  // Subtle gravel shoulders
  ctx.fillStyle = "#64748b";
  ctx.fillRect(0, 0, 10, 256);
  ctx.fillRect(118, 0, 10, 256);

  // Asphalt grain
  for (let i = 0; i < 1200; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.1)";
    ctx.fillRect(Math.random() * 128, Math.random() * 256, 2, 2);
  }

  // Yellow dashed centerline
  ctx.fillStyle = "#facc15";
  for (let y = 8; y < 256; y += 52) {
    ctx.fillRect(61, y, 6, 30);
  }
  // White edge lines
  ctx.fillStyle = "rgba(248,250,252,0.55)";
  ctx.fillRect(12, 0, 3, 256);
  ctx.fillRect(113, 0, 3, 256);

  return finalizeTexture(c, 1, 6, true);
}

export function makeOceanWaveTexture() {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#0b7285";
  ctx.fillRect(0, 0, 256, 256);

  // Caustic wave crests
  for (let i = 0; i < 95; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 10 + Math.random() * 26;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, "rgba(186,230,253,0.34)");
    g.addColorStop(0.55, "rgba(14,165,233,0.12)");
    g.addColorStop(1, "rgba(14,165,233,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.4, r * 0.55, (Math.random() - 0.5) * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  return finalizeTexture(c, 16, 16, true);
}

export function makeGlowSpriteTexture(innerRgba = "rgba(255,230,150,1)", midRgba = "rgba(255,140,40,0.45)") {
  const c = makeCanvas(128, 128);
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
  g.addColorStop(0, innerRgba);
  g.addColorStop(0.35, midRgba);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

export function makeWoodBarkTexture() {
  const c = makeCanvas(64, 128);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#5c4033";
  ctx.fillRect(0, 0, 64, 128);
  for (let x = 0; x < 64; x += 6) {
    ctx.fillStyle = x % 12 === 0 ? "#432d22" : "#704f3d";
    ctx.fillRect(x, 0, 3, 128);
  }
  for (let y = 0; y < 128; y += 16) {
    ctx.fillStyle = "rgba(0,0,0,0.18)";
    ctx.fillRect(0, y, 64, 2);
  }
  return finalizeTexture(c, 1, 2, true);
}

export function makeGlooWallTexture() {
  const w = 512;
  const h = 256;
  const c = makeCanvas(w, h);
  const ctx = c.getContext("2d");

  // Base vertical glacial gradient (deep icy cyan base -> frosty white-cyan crest)
  const bg = ctx.createLinearGradient(0, h, 0, 0);
  bg.addColorStop(0, "#0c4a6e");
  bg.addColorStop(0.22, "#0284c7");
  bg.addColorStop(0.55, "#38bdf8");
  bg.addColorStop(0.84, "#bae6fd");
  bg.addColorStop(1, "#f0f9ff");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Diagonal frosted glass refraction streaks
  ctx.save();
  for (let i = -2; i < 10; i++) {
    const sx = i * 74;
    const g = ctx.createLinearGradient(sx, 0, sx + 90, h);
    g.addColorStop(0, "rgba(255,255,255,0.0)");
    g.addColorStop(0.45, "rgba(255,255,255,0.22)");
    g.addColorStop(0.55, "rgba(224,242,254,0.34)");
    g.addColorStop(1, "rgba(255,255,255,0.0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx + 38, 0);
    ctx.lineTo(sx - 56, h);
    ctx.lineTo(sx - 94, h);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Hexagonal cryo-armor mesh pattern
  const r = 24;
  const dx = r * 1.732;
  const dy = r * 1.5;
  ctx.strokeStyle = "rgba(224, 247, 255, 0.52)";
  ctx.lineWidth = 2;
  for (let row = -1; row < h / dy + 2; row++) {
    for (let col = -1; col < w / dx + 2; col++) {
      const cx = col * dx + (row % 2 === 0 ? 0 : dx * 0.5);
      const cy = row * dy;
      ctx.beginPath();
      for (let s = 0; s < 6; s++) {
        const ang = (Math.PI / 3) * s + Math.PI / 6;
        const px = cx + Math.cos(ang) * (r - 2);
        const py = cy + Math.sin(ang) * (r - 2);
        if (s === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      if ((row * 7 + col * 13) % 5 === 0) {
        ctx.fillStyle = "rgba(255, 255, 255, 0.24)";
        ctx.fill();
      } else if ((row * 3 + col * 11) % 7 === 0) {
        ctx.fillStyle = "rgba(12, 74, 110, 0.22)";
        ctx.fill();
      }
      ctx.stroke();
    }
  }

  // Luminous frost fracture veins across the shield face
  ctx.strokeStyle = "rgba(240, 249, 255, 0.85)";
  ctx.lineWidth = 2.4;
  for (let v = 0; v < 7; v++) {
    let vx = 40 + v * 68 + (v % 2) * 14;
    let vy = h;
    ctx.beginPath();
    ctx.moveTo(vx, vy);
    for (let step = 0; step < 5; step++) {
      vx += ((v * 31 + step * 17) % 2 === 0 ? 1 : -1) * (10 + (step * 5) % 14);
      vy -= 36 + ((v + step) % 3) * 12;
      ctx.lineTo(vx, Math.max(8, vy));
    }
    ctx.stroke();
  }

  // Reinforced bright icy-white top & bottom rim glow
  const topRim = ctx.createLinearGradient(0, 0, 0, 28);
  topRim.addColorStop(0, "rgba(255,255,255,0.92)");
  topRim.addColorStop(0.5, "rgba(125,211,252,0.55)");
  topRim.addColorStop(1, "rgba(125,211,252,0)");
  ctx.fillStyle = topRim;
  ctx.fillRect(0, 0, w, 28);

  const botRim = ctx.createLinearGradient(0, h, 0, h - 26);
  botRim.addColorStop(0, "rgba(7,89,133,0.9)");
  botRim.addColorStop(1, "rgba(7,89,133,0)");
  ctx.fillStyle = botRim;
  ctx.fillRect(0, h - 26, w, 26);

  return finalizeTexture(c, 1, 1, true);
}

export function makeStuccoVillaTexture() {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext("2d");
  // Warm sunlit Mediterranean cream stucco gradient
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, "#fdf6e7");
  grad.addColorStop(0.65, "#efe1c6");
  grad.addColorStop(1, "#cbb38a");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle plaster grain
  for (let i = 0; i < 1600; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? "rgba(255,255,255,0.16)" : "rgba(120,80,35,0.08)";
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }

  // Terracotta cornice & horizontal belt trim
  ctx.fillStyle = "#b45309";
  ctx.fillRect(0, 0, 256, 12);
  ctx.fillRect(0, 124, 256, 8);
  ctx.fillStyle = "#7c5c3e";
  ctx.fillRect(0, 232, 256, 24);

  // Recessed dark glass windows with bright cream frames & shutters
  [[24, 34], [108, 34], [192, 34], [24, 152], [192, 152]].forEach(([x, y]) => {
    ctx.fillStyle = "#7c2d12"; // wooden shutters
    ctx.fillRect(x - 10, y - 2, 10, 56);
    ctx.fillRect(x + 40, y - 2, 10, 56);
    ctx.fillStyle = "#fef3c7"; // window casing
    ctx.fillRect(x, y - 2, 40, 56);
    const wg = ctx.createLinearGradient(x, y, x + 34, y + 48);
    wg.addColorStop(0, "#38bdf8");
    wg.addColorStop(0.35, "#0f172a");
    wg.addColorStop(1, "#1e3a5f");
    ctx.fillStyle = wg;
    ctx.fillRect(x + 4, y + 3, 32, 46);
    ctx.strokeStyle = "#f8fafc";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 20, y + 3); ctx.lineTo(x + 20, y + 49);
    ctx.moveTo(x + 4, y + 26); ctx.lineTo(x + 36, y + 26);
    ctx.stroke();
  });

  // Arched wooden front door center bottom
  ctx.fillStyle = "#5c341d";
  ctx.fillRect(104, 154, 48, 86);
  ctx.fillStyle = "#3b1f10";
  ctx.fillRect(110, 160, 16, 74);
  ctx.fillRect(130, 160, 16, 74);
  ctx.fillStyle = "#facc15";
  ctx.fillRect(142, 198, 5, 5);

  return finalizeTexture(c, 1, 1, true);
}

export function makeTerracottaRoofTexture() {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#9a3412";
  ctx.fillRect(0, 0, 256, 256);

  for (let row = 0; row < 16; row++) {
    const y = row * 16;
    for (let col = 0; col < 16; col++) {
      const x = col * 16;
      const g = ctx.createLinearGradient(x, y, x + 16, y);
      const bright = (row + col) % 3 === 0 ? "#ea580c" : "#c2410c";
      g.addColorStop(0, "#7c2d12");
      g.addColorStop(0.5, bright);
      g.addColorStop(1, "#7c2d12");
      ctx.fillStyle = g;
      ctx.fillRect(x, y, 16, 15);
    }
    ctx.fillStyle = "rgba(0,0,0,0.28)";
    ctx.fillRect(0, y + 14, 256, 2);
  }
  return finalizeTexture(c, 2, 2, true);
}

export function makeIndustrialWarehouseTexture(wallHex = "#475569", stripeHex = "#f59e0b", doorHex = "#1e293b") {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext("2d");
  ctx.fillStyle = wallHex;
  ctx.fillRect(0, 0, 256, 256);

  // Corrugated steel vertical ribs
  for (let x = 0; x < 256; x += 12) {
    ctx.fillStyle = "rgba(0,0,0,0.16)";
    ctx.fillRect(x, 0, 3, 256);
    ctx.fillStyle = "rgba(255,255,255,0.08)";
    ctx.fillRect(x + 3, 0, 2, 256);
  }

  // Painted industrial accent band
  ctx.fillStyle = stripeHex;
  ctx.fillRect(0, 62, 256, 18);
  ctx.fillStyle = "rgba(255,255,255,0.35)";
  ctx.fillRect(0, 80, 256, 4);

  // Clerestory high factory windows
  for (let x = 18; x < 238; x += 48) {
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(x, 22, 34, 24);
    ctx.fillStyle = "#38bdf8";
    ctx.fillRect(x + 3, 25, 28, 18);
    ctx.fillStyle = "rgba(255,255,255,0.28)";
    ctx.fillRect(x + 3, 25, 28, 5);
  }

  // Heavy corrugated rolling bay door
  ctx.fillStyle = doorHex;
  ctx.fillRect(72, 114, 112, 142);
  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 4;
  ctx.strokeRect(72, 114, 112, 142);
  for (let y = 128; y < 252; y += 14) {
    ctx.fillStyle = "rgba(255,255,255,0.09)";
    ctx.fillRect(76, y, 104, 3);
  }
  // Caution bollards painted beside bay
  ctx.fillStyle = "#facc15";
  ctx.fillRect(58, 220, 8, 36);
  ctx.fillRect(190, 220, 8, 36);

  return finalizeTexture(c, 1, 1, true);
}

export function makeFortressBrickTexture() {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#a89f91";
  ctx.fillRect(0, 0, 256, 256);

  for (let row = 0; row < 12; row++) {
    const y = row * 22;
    const off = (row % 2) * 24;
    for (let col = -1; col < 6; col++) {
      const x = col * 48 + off;
      const shade = 148 + ((row * 17 + col * 31) % 34);
      ctx.fillStyle = `rgb(${shade}, ${shade - 8}, ${shade - 22})`;
      ctx.fillRect(x + 2, y + 2, 44, 18);
    }
  }
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.09)";
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 2);
  }
  return finalizeTexture(c, 2, 1, true);
}

export function makeWoodPlankTexture() {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#7c5333";
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 8; i++) {
    const y = i * 32;
    const tones = ["#8f623d", "#7a5130", "#9c6d46", "#835836"];
    ctx.fillStyle = tones[i % tones.length];
    ctx.fillRect(0, y, 256, 30);
    ctx.fillStyle = "rgba(0,0,0,0.34)";
    ctx.fillRect(0, y + 30, 256, 2);
    // Plank grain lines
    for (let g = 0; g < 6; g++) {
      ctx.fillStyle = "rgba(50,28,12,0.16)";
      ctx.fillRect(0, y + 4 + g * 4, 256, 1);
    }
    // Iron nail dots
    ctx.fillStyle = "#292524";
    [14, 128, 242].forEach((nx) => {
      ctx.fillRect(nx, y + 7, 3, 3);
      ctx.fillRect(nx, y + 20, 3, 3);
    });
  }
  return finalizeTexture(c, 3, 3, true);
}

export function makeRacingCurbTexture() {
  const c = makeCanvas(128, 32);
  const ctx = c.getContext("2d");
  for (let x = 0; x < 128; x += 32) {
    ctx.fillStyle = (x / 32) % 2 === 0 ? "#dc2626" : "#f8fafc";
    ctx.fillRect(x, 0, 32, 32);
  }
  return finalizeTexture(c, 6, 1, true);
}


