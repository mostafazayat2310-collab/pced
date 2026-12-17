const path = require('path');
const fs = require('fs');

function getAppRoot() {
  return path.resolve(__dirname, '..');
}

function resolveResourceDir(subDir) {
  if (process.resourcesPath) {
    const p = path.join(process.resourcesPath, subDir);
    if (fs.existsSync(p)) return p;
  }
  return path.join(getAppRoot(), 'assets', subDir);
}

function resolveBinary(name) {
  const exeName = process.platform === 'win32' ? `${name}.exe` : name;
  const candidates = [];
  if (process.resourcesPath) {
    candidates.push(path.join(process.resourcesPath, 'ffmpeg', exeName));
  }
  candidates.push(path.join(getAppRoot(), 'resources', 'ffmpeg', exeName));
  candidates.push(path.join(getAppRoot(), 'bin', exeName));
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return name;
}

function getIrDir() { return resolveResourceDir('ir'); }
function getSfxDir() { return resolveResourceDir('sfx'); }
function getStickersDir() { return resolveResourceDir('stickers'); }

function resolveIrFile(irId, customPath, irLibrary) {
  if (customPath && fs.existsSync(customPath)) return customPath;
  const entry = (irLibrary || []).find((x) => x.id === irId);
  const fileName = entry ? entry.file : `${irId}.wav`;
  const full = path.join(getIrDir(), fileName);
  return fs.existsSync(full) ? full : null;
}

function resolveSfxFile(sfxId, sfxLibrary) {
  const entry = (sfxLibrary || []).find((x) => x.id === sfxId);
  const fileName = entry ? entry.file : `${sfxId}.wav`;
  const full = path.join(getSfxDir(), fileName);
  return fs.existsSync(full) ? full : null;
}

function resolveStickerFile(stickerId, stickerLibrary) {
  const entry = (stickerLibrary || []).find((x) => x.id === stickerId);
  const fileName = entry ? entry.file : `${stickerId}.png`;
  const full = path.join(getStickersDir(), fileName);
  return fs.existsSync(full) ? full : null;
}

function resolveRNNoiseModel() {
  const candidates = [];
  if (process.resourcesPath) {
    candidates.push(path.join(process.resourcesPath, 'models', 'cb.rnnn'));
    candidates.push(path.join(process.resourcesPath, 'models', 'sh.rnnn'));
  }
  candidates.push(path.join(getAppRoot(), 'resources', 'models', 'cb.rnnn'));
  candidates.push(path.join(getAppRoot(), 'resources', 'models', 'sh.rnnn'));
  for (const c of candidates) {
    if (fs.existsSync(c) && fs.statSync(c).size > 1000) return c;
  }
  return null;
}

function resolveWhisperBin() {
  const names = process.platform === 'win32'
    ? ['whisper-cli.exe', 'main.exe']
    : ['whisper-cli', 'whisper'];
  const dirs = [];
  if (process.resourcesPath) dirs.push(path.join(process.resourcesPath, 'whisper'));
  dirs.push(path.join(getAppRoot(), 'resources', 'whisper'));
  for (const d of dirs) {
    for (const n of names) {
      const full = path.join(d, n);
      if (fs.existsSync(full)) return full;
    }
  }
  return null;
}

module.exports = {
  getAppRoot,
  resolveBinary,
  getIrDir,
  getSfxDir,
  getStickersDir,
  resolveIrFile,
  resolveSfxFile,
  resolveStickerFile,
  resolveRNNoiseModel,
  resolveWhisperBin
};
