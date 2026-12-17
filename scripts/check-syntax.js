const { execFileSync } = require('child_process');
const path = require('path');
const fs = require('fs');

const root = path.resolve(__dirname, '..');
const files = [
  'src/main.js',
  'src/preload.js',
  'src/ffmpeg-paths.js',
  'src/audio-presets.js',
  'src/export-engine.js',
  'src/audio-engine.js',
  'src/renderer.js'
];

let failed = false;
for (const rel of files) {
  const full = path.join(root, rel);
  if (!fs.existsSync(full)) {
    console.error(`MISSING: ${rel}`);
    failed = true;
    continue;
  }
  try {
    execFileSync(process.execPath, ['--check', full], { stdio: 'pipe' });
    console.log(`OK: ${rel}`);
  } catch (err) {
    console.error(`SYNTAX ERROR in ${rel}:\n${err.stderr?.toString() || err.message}`);
    failed = true;
  }
}

const irDir = path.join(root, 'assets', 'ir');
const irFiles = fs.existsSync(irDir) ? fs.readdirSync(irDir).filter((f) => f.endsWith('.wav')) : [];
console.log(`Bundled IR WAV files: ${irFiles.length}`);
if (irFiles.length < 4) {
  console.error('Expected at least 4 bundled IR wav files in assets/ir');
  failed = true;
}

if (failed) process.exit(1);
console.log('All syntax and asset checks passed.');
