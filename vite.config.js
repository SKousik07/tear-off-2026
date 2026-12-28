import { defineConfig } from 'vite';
import fs from 'node:fs';
import path from 'node:path';

// Dev-only: POST /__save?name=x.jpg writes a frame to $SAVE_DIR (used to compare frames with reference/).
const saveFrames = {
  name: 'save-frames',
  apply: 'serve',
  configureServer(server) {
    const dir = process.env.SAVE_DIR;
    if (!dir) return;
    server.middlewares.use('/__save', (req, res) => {
      const name = path.basename(new URL(req.url, 'http://x').searchParams.get('name') || 'frame.jpg');
      const chunks = [];
      req.on('data', c => chunks.push(c));
      req.on('end', () => { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, name), Buffer.concat(chunks)); res.end('ok'); });
    });
  },
};

// base './' so the built site works from any GitHub Pages sub-path
export default defineConfig({ base: './', build: { target: 'es2022' }, server: { port: 5173, host: true }, plugins: [saveFrames] });
