import { createServer } from 'node:http';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const assetDir = path.join(root, 'assets');
const resultDir = path.join(root, 'results');
const nodeModules = path.resolve(root, '..', 'node_modules');
const labels = ['Desk', 'Selected work', 'How I work', 'Experience', 'Off the clock', 'Coffee'];

await mkdir(assetDir, { recursive: true });
await mkdir(resultDir, { recursive: true });

const send = (res, status, body, type = 'text/plain; charset=utf-8') => {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(body);
};

const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1');

  if (req.method === 'GET' && url.pathname === '/') {
    send(res, 200, await readFile(path.join(root, 'index.html')), 'text/html; charset=utf-8');
    return;
  }

  if (req.method === 'GET' && ['/furniture.js', '/furniture-pilot.js'].includes(url.pathname)) {
    send(res, 200, await readFile(path.join(root, path.basename(url.pathname))), 'text/javascript; charset=utf-8');
    return;
  }

  if (req.method === 'GET' && url.pathname === '/__labels') {
    send(res, 200, JSON.stringify(labels), 'application/json; charset=utf-8');
    return;
  }

  if (req.method === 'GET' && url.pathname === '/__asset-info') {
    const files = await Promise.all(labels.map(async (_, i) => {
      const file = path.join(assetDir, `floor-${i + 1}.png`);
      try {
        return { name: path.basename(file), bytes: (await stat(file)).size };
      } catch (error) {
        if (error.code === 'ENOENT') return null;
        throw error;
      }
    }));
    send(res, 200, JSON.stringify(files), 'application/json; charset=utf-8');
    return;
  }

  if (req.method === 'GET' && url.pathname === '/__furniture-info') {
    try {
      const file = path.join(assetDir, 'first-floor-furniture.glb');
      send(res, 200, JSON.stringify({ bytes: (await stat(file)).size }), 'application/json; charset=utf-8');
    } catch (error) {
      if (error.code === 'ENOENT') send(res, 200, 'null', 'application/json; charset=utf-8');
      else throw error;
    }
    return;
  }

  if (req.method === 'GET' && url.pathname === '/__image-info') {
    try {
      const file = path.join(assetDir, 'first-floor-furniture.png');
      send(res, 200, JSON.stringify({ bytes: (await stat(file)).size }), 'application/json; charset=utf-8');
    } catch (error) {
      if (error.code === 'ENOENT') send(res, 200, 'null', 'application/json; charset=utf-8');
      else throw error;
    }
    return;
  }

  if (req.method === 'GET' && url.pathname === '/__svg-info') {
    try {
      const file = path.join(assetDir, 'first-floor-furniture.svg');
      send(res, 200, JSON.stringify({ bytes: (await stat(file)).size }), 'application/json; charset=utf-8');
    } catch (error) {
      if (error.code === 'ENOENT') send(res, 200, 'null', 'application/json; charset=utf-8');
      else throw error;
    }
    return;
  }

  if (req.method === 'GET' && url.pathname.startsWith('/vendor/')) {
    const relative = decodeURIComponent(url.pathname.slice('/vendor/'.length));
    const file = path.resolve(nodeModules, relative);
    if (!file.startsWith(`${nodeModules}${path.sep}`) || !file.endsWith('.js')) {
      send(res, 404, 'Not found');
      return;
    }
    try {
      send(res, 200, await readFile(file), 'text/javascript; charset=utf-8');
    } catch (error) {
      if (error.code === 'ENOENT') send(res, 404, 'Vendor module not found');
      else throw error;
    }
    return;
  }

  if (req.method === 'GET' && /^\/assets\/floor-[1-6]\.png$/.test(url.pathname)) {
    const file = path.join(assetDir, path.basename(url.pathname));
    try {
      send(res, 200, await readFile(file), 'image/png');
    } catch (error) {
      if (error.code === 'ENOENT') send(res, 404, 'Prebuilt image not found');
      else throw error;
    }
    return;
  }

  if (req.method === 'GET' && url.pathname === '/assets/first-floor-furniture.glb') {
    try {
      send(res, 200, await readFile(path.join(assetDir, 'first-floor-furniture.glb')), 'model/gltf-binary');
    } catch (error) {
      if (error.code === 'ENOENT') send(res, 404, 'Prebuilt furniture model not found');
      else throw error;
    }
    return;
  }

  if (req.method === 'GET' && url.pathname === '/assets/first-floor-furniture.png') {
    try {
      send(res, 200, await readFile(path.join(assetDir, 'first-floor-furniture.png')), 'image/png');
    } catch (error) {
      if (error.code === 'ENOENT') send(res, 404, 'Pre-rendered furniture image not found');
      else throw error;
    }
    return;
  }

  if (req.method === 'GET' && url.pathname === '/assets/first-floor-furniture.svg') {
    try {
      send(res, 200, await readFile(path.join(assetDir, 'first-floor-furniture.svg')), 'image/svg+xml; charset=utf-8');
    } catch (error) {
      if (error.code === 'ENOENT') send(res, 404, 'Pre-rendered furniture SVG not found');
      else throw error;
    }
    return;
  }

  if (req.method === 'POST' && url.pathname === '/__build-assets') {
    const chunks = [];
    let bytes = 0;
    for await (const chunk of req) {
      bytes += chunk.length;
      if (bytes > 200_000) {
        send(res, 413, 'Asset payload too large');
        return;
      }
      chunks.push(chunk);
    }

    const payload = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (!Array.isArray(payload) || payload.length !== labels.length) {
      send(res, 400, 'Expected exactly six floor images');
      return;
    }

    for (let i = 0; i < payload.length; i++) {
      const image = payload[i];
      if (image.name !== labels[i] || typeof image.data !== 'string' || !/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(image.data)) {
        send(res, 400, `Invalid image at index ${i}`);
        return;
      }
      const buffer = Buffer.from(image.data.slice('data:image/png;base64,'.length), 'base64');
      if (buffer.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') {
        send(res, 400, `Invalid PNG at index ${i}`);
        return;
      }
      await writeFile(path.join(assetDir, `floor-${i + 1}.png`), buffer);
    }
    send(res, 201, 'Prebuilt floor images saved');
    return;
  }

  if (req.method === 'POST' && url.pathname === '/__build-furniture') {
    const chunks = [];
    let bytes = 0;
    for await (const chunk of req) {
      bytes += chunk.length;
      if (bytes > 10_000_000) {
        send(res, 413, 'Furniture asset too large');
        return;
      }
      chunks.push(chunk);
    }
    const buffer = Buffer.concat(chunks);
    if (buffer.subarray(0, 4).toString('ascii') !== 'glTF') {
      send(res, 400, 'Expected a binary glTF asset');
      return;
    }
    await writeFile(path.join(assetDir, 'first-floor-furniture.glb'), buffer);
    send(res, 201, 'Prebuilt furniture model saved');
    return;
  }

  if (req.method === 'POST' && url.pathname === '/__build-image') {
    const chunks = [];
    let bytes = 0;
    for await (const chunk of req) {
      bytes += chunk.length;
      if (bytes > 2_000_000) {
        send(res, 413, 'Rendered image too large');
        return;
      }
      chunks.push(chunk);
    }
    const { data } = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (typeof data !== 'string' || !/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(data)) {
      send(res, 400, 'Expected a PNG data URL');
      return;
    }
    const buffer = Buffer.from(data.slice('data:image/png;base64,'.length), 'base64');
    if (buffer.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') {
      send(res, 400, 'Invalid PNG image');
      return;
    }
    await writeFile(path.join(assetDir, 'first-floor-furniture.png'), buffer);
    send(res, 201, 'Pre-rendered furniture image saved');
    return;
  }

  if (req.method === 'POST' && url.pathname === '/__build-svg') {
    const chunks = [];
    let bytes = 0;
    for await (const chunk of req) {
      bytes += chunk.length;
      if (bytes > 10_000_000) {
        send(res, 413, 'Rendered SVG too large');
        return;
      }
      chunks.push(chunk);
    }
    const svg = Buffer.concat(chunks).toString('utf8');
    if (!/^\s*<svg[\s>]/i.test(svg) || /<script\b|<foreignObject\b/i.test(svg) || /\b(?:href|src)\s*=\s*["'](?!#)/i.test(svg)) {
      send(res, 400, 'Expected a self-contained SVG image');
      return;
    }
    await writeFile(path.join(assetDir, 'first-floor-furniture.svg'), svg);
    send(res, 201, 'Pre-rendered furniture SVG saved');
    return;
  }

  if (req.method === 'POST' && url.pathname === '/__results') {
    const chunks = [];
    let bytes = 0;
    for await (const chunk of req) {
      bytes += chunk.length;
      if (bytes > 100_000) {
        send(res, 413, 'Result payload too large');
        return;
      }
      chunks.push(chunk);
    }
    const results = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    await writeFile(path.join(resultDir, 'benchmark.json'), `${JSON.stringify(results, null, 2)}\n`);
    send(res, 201, 'Benchmark results saved');
    return;
  }

  send(res, 404, 'Not found');
});

server.listen(4173, '127.0.0.1', () => {
  console.log('Asset pilot ready at http://127.0.0.1:4173');
  console.log('Stop with Ctrl+C when finished.');
});
