const path = require('path');
const fs = require('fs');

function getAppRoot() {
  return path.resolve(__dirname, '..');
}

function getResourcesBase() {
  if (process.resourcesPath && fs.existsSync(path.join(process.resourcesPath, 'ir'))) {
    return process.resourcesPath;
  }
  return null;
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
  // Fallback to system PATH
  return name;
}

function getIrDir() {
  const res = getResourcesBase();
  if (res) {
    const p = path.join(res, 'ir');
    if (fs.existsSync(p)) return p;
  }
  return path.join(getAppRoot(), 'assets', 'ir');
}

function resolveIrFile(irId, customPath, irLibrary) {
  if (customPath && fs.existsSync(customPath)) {
    return customPath;
  }
  const entry = (irLibrary || []).find((x) => x.id === irId);
  const fileName = entry ? entry.file : `${irId}.wav`;
  const full = path.join(getIrDir(), fileName);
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

module.exports = {
  getAppRoot,
  resolveBinary,
  getIrDir,
  resolveIrFile,
  resolveRNNoiseModel
};
