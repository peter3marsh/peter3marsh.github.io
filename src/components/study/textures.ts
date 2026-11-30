import * as THREE from 'three';

export function canvasTexture(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) draw(ctx);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

export function makeWood(base: string, grain: string, vertical = false) {
  const tex = canvasTexture(1024, 256, (ctx) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 1024, 256);
    for (let i = 0; i < 90; i++) {
      const y = Math.random() * 256;
      const amp = 2 + Math.random() * 6;
      const freq = 0.004 + Math.random() * 0.01;
      ctx.strokeStyle = grain;
      ctx.globalAlpha = 0.05 + Math.random() * 0.14;
      ctx.lineWidth = 0.6 + Math.random() * 1.6;
      ctx.beginPath();
      for (let x = 0; x <= 1024; x += 8) {
        const yy = y + Math.sin(x * freq + i) * amp;
        if (x === 0) ctx.moveTo(x, yy);
        else ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  if (vertical) {
    tex.center.set(0.5, 0.5);
    tex.rotation = Math.PI / 2;
  }
  return tex;
}

/** Rough-cut stone blocks for the tower wall. */
export function makeStone() {
  const tex = canvasTexture(1024, 1024, (ctx) => {
    ctx.fillStyle = '#2a2a33';
    ctx.fillRect(0, 0, 1024, 1024);
    const rowH = 96;
    for (let row = 0; row < 1024 / rowH; row++) {
      let x = row % 2 ? -70 : 0;
      while (x < 1024) {
        const w = 150 + Math.random() * 110;
        const shade = 52 + Math.random() * 26;
        const warm = Math.random() * 8;
        ctx.fillStyle = `rgb(${shade + warm}, ${shade + warm * 0.6}, ${shade + 8})`;
        const y = row * rowH;
        ctx.beginPath();
        ctx.roundRect(x + 5, y + 5, w - 10, rowH - 10, 10);
        ctx.fill();
        for (let i = 0; i < 40; i++) {
          ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.08)';
          ctx.fillRect(x + 8 + Math.random() * (w - 20), y + 8 + Math.random() * (rowH - 20), 3 + Math.random() * 8, 2 + Math.random() * 4);
        }
        x += w;
      }
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function makeGraphPaper() {
  return canvasTexture(512, 512, (ctx) => {
    ctx.fillStyle = '#d3dfcf';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = '#7fa08a';
    for (let i = 0; i <= 512; i += 16) {
      ctx.globalAlpha = i % 80 === 0 ? 0.55 : 0.25;
      ctx.lineWidth = i % 80 === 0 ? 1.4 : 0.8;
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  });
}

export function makeClothNoise(color: string) {
  const tex = canvasTexture(256, 256, (ctx) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2600; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.07)';
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 1);
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/** Crop a texture to fill a plane of the given aspect (CSS object-fit: cover). */
export function fitCover(texture: THREE.Texture, planeAspect: number, focusX = 0.5, focusY = 0.5) {
  const image = texture.image as { width: number; height: number } | undefined;
  if (!image) return texture;
  const imageAspect = image.width / image.height;
  texture.colorSpace = THREE.SRGBColorSpace;
  if (imageAspect > planeAspect) {
    texture.repeat.set(planeAspect / imageAspect, 1);
    texture.offset.set((1 - texture.repeat.x) * focusX, 0);
  } else {
    texture.repeat.set(1, imageAspect / planeAspect);
    texture.offset.set(0, (1 - texture.repeat.y) * (1 - focusY));
  }
  texture.needsUpdate = true;
  return texture;
}
