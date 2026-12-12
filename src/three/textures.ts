import * as THREE from "three";

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}
function finish(c: HTMLCanvasElement, repeat = true, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
  }
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
// small deterministic rng so the textures are stable between reloads
function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function concreteTexture(size = 512, base = [214, 210, 200]) {
  const c = canvas(size, size);
  const g = c.getContext("2d")!;
  g.fillStyle = `rgb(${base[0]},${base[1]},${base[2]})`;
  g.fillRect(0, 0, size, size);
  const r = rng(7);
  const img = g.getImageData(0, 0, size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (r() - 0.5) * 22;
    img.data[i] += n;
    img.data[i + 1] += n;
    img.data[i + 2] += n;
  }
  g.putImageData(img, 0, 0);
  // soft blotches
  for (let i = 0; i < 60; i++) {
    const x = r() * size,
      y = r() * size,
      rad = 20 + r() * 90;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    const dark = r() > 0.5;
    gr.addColorStop(0, dark ? "rgba(70,66,60,0.07)" : "rgba(255,252,244,0.08)");
    gr.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = gr;
    g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  return finish(c);
}

/** Cast-in-place concrete wall: formwork panel seams and tie holes. */
export function formworkTexture(w = 1024, h = 512) {
  const c = canvas(w, h);
  const g = c.getContext("2d")!;
  const base = concreteTexture(512, [200, 196, 186]).image as HTMLCanvasElement;
  g.drawImage(base, 0, 0, w, h);
  g.strokeStyle = "rgba(60,56,50,0.35)";
  g.lineWidth = 2;
  const cw = w / 4,
    ch = h / 2;
  for (let x = 0; x <= w; x += cw) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x, h);
    g.stroke();
  }
  for (let y = 0; y <= h; y += ch) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(w, y);
    g.stroke();
  }
  g.fillStyle = "rgba(50,46,42,0.55)";
  for (let x = cw / 4; x < w; x += cw / 2)
    for (let y = ch / 4; y < h; y += ch / 2) {
      g.beginPath();
      g.arc(x, y, 4, 0, Math.PI * 2);
      g.fill();
    }
  return finish(c);
}

export function asphaltTexture(size = 512) {
  const c = canvas(size, size);
  const g = c.getContext("2d")!;
  g.fillStyle = "#2b2b2c";
  g.fillRect(0, 0, size, size);
  const r = rng(11);
  const img = g.getImageData(0, 0, size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (r() - 0.5) * 34;
    img.data[i] += n;
    img.data[i + 1] += n;
    img.data[i + 2] += n;
  }
  g.putImageData(img, 0, 0);
  return finish(c);
}

export function marbleTexture(size = 512) {
  const c = canvas(size, size);
  const g = c.getContext("2d")!;
  g.fillStyle = "#e8e5df";
  g.fillRect(0, 0, size, size);
  const r = rng(23);
  g.lineCap = "round";
  for (let i = 0; i < 26; i++) {
    g.strokeStyle = `rgba(120,118,112,${0.05 + r() * 0.12})`;
    g.lineWidth = 0.6 + r() * 2;
    g.beginPath();
    let x = r() * size,
      y = 0;
    g.moveTo(x, y);
    while (y < size) {
      x += (r() - 0.5) * 60;
      y += 20 + r() * 40;
      g.lineTo(x, y);
    }
    g.stroke();
  }
  // tile joints
  g.strokeStyle = "rgba(90,88,84,0.25)";
  g.lineWidth = 2;
  g.strokeRect(0, 0, size, size);
  return finish(c);
}

/** Window-grid facade texture for surrounding buildings (colour + emissive). */
export function windowTextures(cols = 8, rows = 16) {
  const w = 256,
    h = 512;
  const col = canvas(w, h);
  const em = canvas(w, h);
  const a = col.getContext("2d")!;
  const b = em.getContext("2d")!;
  a.fillStyle = "#9aa1aa";
  a.fillRect(0, 0, w, h);
  b.fillStyle = "#000";
  b.fillRect(0, 0, w, h);
  const r = rng(5);
  const cw = w / cols,
    ch = h / rows;
  for (let i = 0; i < cols; i++)
    for (let j = 0; j < rows; j++) {
      a.fillStyle = "#3d5870";
      a.fillRect(i * cw + 3, j * ch + 3, cw - 6, ch - 6);
      if (r() > 0.7) {
        b.fillStyle = r() > 0.5 ? "#ffd9a0" : "#fff0d0";
        b.fillRect(i * cw + 3, j * ch + 3, cw - 6, ch - 6);
      }
    }
  const map = finish(col);
  const emissive = finish(em);
  map.repeat.set(1, 1);
  return { map, emissive };
}

/** Trailer side decal: orange I-beam symbol + white wordmark, transparent background. */
export function truckDecalTexture(font: string) {
  const w = 2048,
    h = 512;
  const c = canvas(w, h);
  const g = c.getContext("2d")!;
  g.clearRect(0, 0, w, h);
  // orange I symbol
  const x0 = 120,
    y0 = 70,
    ih = 372,
    iw = 250;
  g.fillStyle = "#FF6A00";
  g.fillRect(x0, y0, iw, 70);
  g.fillRect(x0, y0 + ih - 70, iw, 70);
  g.fillRect(x0 + (iw - 74) / 2, y0, 74, ih);
  // wordmark
  g.fillStyle = "#FFFFFF";
  g.textBaseline = "alphabetic";
  g.font = `800 330px ${font}`;
  g.fillText("VIGA", 470, 340);
  g.font = `700 92px ${font}`;
  g.letterSpacing = "18px";
  g.fillText("CONSTRUCTION GROUP", 476, 450);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export function glowTexture() {
  const c = canvas(64, 64);
  const g = c.getContext("2d")!;
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, "rgba(255,255,255,1)");
  gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  return finish(c, false);
}

export function cssFont(varName: string, fallback: string) {
  if (typeof window === "undefined") return fallback;
  const v = getComputedStyle(document.body).getPropertyValue(varName).trim();
  return v || fallback;
}
