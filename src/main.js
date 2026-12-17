const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const https = require('https');
const { IR_LIBRARY, SFX_LIBRARY, STICKER_LIBRARY } = require('./audio-presets');
const {
  resolveIrFile,
  resolveSfxFile,
  resolveStickerFile,
  resolveRNNoiseModel,
  resolveWhisperBin
} = require('./ffmpeg-paths');
const {
  probeMedia,
  detectHardwareEncoders,
  detectSilences,
  exportProject,
  exportAudioOnly,
  generateAutoCaptions
} = require('./export-engine');

let mainWindow = null;

function getWhisperModelsDir() {
  const d = path.join(app.getPath('userData'), 'whisper-models');
  fs.mkdirSync(d, { recursive: true });
  return d;
}

function findInstalledWhisperModel() {
  const d = getWhisperModelsDir();
  for (const name of ['ggml-small.bin', 'ggml-base.bin', 'ggml-tiny.bin']) {
    const full = path.join(d, name);
    if (fs.existsSync(full) && fs.statSync(full).size > 10_000_000) return full;
  }
  return null;
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1120,
    minHeight: 720,
    backgroundColor: '#0b0f14',
    title: 'ProCut Studio v3.0',
    icon: path.join(__dirname, '..', 'assets', 'icon.ico'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: false
    }
  });

  mainWindow.setMenuBarVisibility(false);
  mainWindow.loadFile(path.join(__dirname, 'index.html'));
  mainWindow.on('closed', () => { mainWindow = null; });
}

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// Dialogs
ipcMain.handle('dialog:openMedia', async () => {
  const res = await dialog.showOpenDialog(mainWindow, {
    title: 'استيراد فيديو أو صوت',
    properties: ['openFile', 'multiSelections'],
    filters: [
      { name: 'ملفات الميديا', extensions: ['mp4', 'mkv', 'mov', 'avi', 'webm', 'wav', 'mp3', 'm4a', 'aac', 'flac', 'ogg'] },
      { name: 'فيديو', extensions: ['mp4', 'mkv', 'mov', 'avi', 'webm'] },
      { name: 'صوت', extensions: ['wav', 'mp3', 'm4a', 'aac', 'flac', 'ogg'] }
    ]
  });
  return res.canceled ? [] : res.filePaths;
});

ipcMain.handle('dialog:openImage', async () => {
  const res = await dialog.showOpenDialog(mainWindow, {
    title: 'إضافة صورة أو شعار (Overlay)',
    properties: ['openFile'],
    filters: [{ name: 'صور', extensions: ['png', 'jpg', 'jpeg', 'webp', 'bmp'] }]
  });
  return res.canceled ? null : res.filePaths[0];
});

ipcMain.handle('dialog:openIr', async () => {
  const res = await dialog.showOpenDialog(mainWindow, {
    title: 'استيراد ملف Impulse Response (ريفيرب مخصص)',
    properties: ['openFile'],
    filters: [{ name: 'ملف WAV', extensions: ['wav'] }]
  });
  return res.canceled ? null : res.filePaths[0];
});

ipcMain.handle('dialog:openSubtitle', async () => {
  const res = await dialog.showOpenDialog(mainWindow, {
    title: 'اختيار ملف ترجمة SRT / ASS',
    properties: ['openFile'],
    filters: [{ name: 'ترجمة', extensions: ['srt', 'ass', 'ssa', 'vtt'] }]
  });
  return res.canceled ? null : res.filePaths[0];
});

ipcMain.handle('dialog:saveExport', async (_, defaultName, filters) => {
  const res = await dialog.showSaveDialog(mainWindow, {
    title: 'حفظ ملف التصدير',
    defaultPath: defaultName || 'ProCut-Export.mp4',
    filters: filters || [
      { name: 'فيديو MP4', extensions: ['mp4'] },
      { name: 'فيديو MKV', extensions: ['mkv'] },
      { name: 'فيديو MOV', extensions: ['mov'] }
    ]
  });
  return res.canceled ? null : res.filePath;
});

ipcMain.handle('dialog:saveProject', async (_, defaultName) => {
  const res = await dialog.showSaveDialog(mainWindow, {
    title: 'حفظ مشروع ProCut Studio',
    defaultPath: defaultName || 'project.procut',
    filters: [{ name: 'مشروع ProCut', extensions: ['procut'] }]
  });
  return res.canceled ? null : res.filePath;
});

ipcMain.handle('dialog:openProject', async () => {
  const res = await dialog.showOpenDialog(mainWindow, {
    title: 'فتح مشروع ProCut Studio',
    properties: ['openFile'],
    filters: [{ name: 'مشروع ProCut', extensions: ['procut'] }]
  });
  return res.canceled ? null : res.filePaths[0];
});

ipcMain.handle('dialog:saveRecording', async (_, ext) => {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const res = await dialog.showSaveDialog(mainWindow, {
    title: 'حفظ التسجيل',
    defaultPath: `ProCut-Recording-${stamp}.${ext || 'webm'}`,
    filters: [{ name: 'تسجيل', extensions: [ext || 'webm', 'wav', 'mp4'] }]
  });
  return res.canceled ? null : res.filePath;
});

// Media & Libraries
ipcMain.handle('media:probe', (_, filePath) => probeMedia(filePath));

ipcMain.handle('audio:getIrInfo', () => ({
  irLibrary: IR_LIBRARY.map((item) => ({ ...item, exists: !!resolveIrFile(item.id, '', IR_LIBRARY) })),
  hasRNNoise: !!resolveRNNoiseModel()
}));

ipcMain.handle('assets:getLibraries', () => ({
  irLibrary: IR_LIBRARY.map((item) => ({ ...item, path: resolveIrFile(item.id, '', IR_LIBRARY) })),
  sfxLibrary: SFX_LIBRARY.map((item) => ({ ...item, path: resolveSfxFile(item.id, SFX_LIBRARY) })).filter((x) => x.path),
  stickerLibrary: STICKER_LIBRARY.map((item) => ({ ...item, path: resolveStickerFile(item.id, STICKER_LIBRARY) })).filter((x) => x.path),
  hasRNNoise: !!resolveRNNoiseModel(),
  hasWhisper: !!resolveWhisperBin(),
  whisperModelPath: findInstalledWhisperModel()
}));

ipcMain.handle('audio:readIrBuffer', (_, irId, customPath) => {
  const p = resolveIrFile(irId, customPath, IR_LIBRARY);
  if (!p || !fs.existsSync(p)) return null;
  const buf = fs.readFileSync(p);
  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
});

ipcMain.handle('export:detectEncoders', () => detectHardwareEncoders());

ipcMain.handle('audio:detectSilences', (_, filePath, thresholdDb, minDurationSec) =>
  detectSilences(filePath, thresholdDb, minDurationSec)
);

// Auto-Captions (Whisper.cpp + editable SRT)
function downloadFileWithRedirects(url, dest, onProgress) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        return resolve(downloadFileWithRedirects(res.headers.location, dest, onProgress));
      }
      if (res.statusCode !== 200) {
        res.resume();
        return reject(new Error(`HTTP ${res.statusCode}`));
      }
      const total = Number(res.headers['content-length'] || 0);
      let got = 0;
      const ws = fs.createWriteStream(dest);
      res.on('data', (chunk) => {
        got += chunk.length;
        if (onProgress && total > 0) onProgress(Math.round((got / total) * 100));
      });
      res.pipe(ws);
      ws.on('finish', () => ws.close(() => resolve(dest)));
      ws.on('error', reject);
    });
    req.on('error', reject);
  });
}

ipcMain.handle('captions:downloadModel', async (event, modelSize = 'base') => {
  const fname = modelSize === 'small' ? 'ggml-small.bin' : 'ggml-base.bin';
  const dest = path.join(getWhisperModelsDir(), fname);
  if (fs.existsSync(dest) && fs.statSync(dest).size > 10_000_000) return dest;
  const url = `https://huggingface.co/ggerganov/whisper.cpp/resolve/main/${fname}`;
  await downloadFileWithRedirects(url, dest, (pct) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      event.sender.send('captions:progress', { stage: 'download', pct });
    }
  });
  return dest;
});

ipcMain.handle('captions:generate', async (_, payload) => {
  const modelPath = payload.modelPath || findInstalledWhisperModel();
  return generateAutoCaptions({
    inputPath: payload.inputPath,
    modelPath,
    language: payload.language || 'ar',
    outputDir: app.getPath('temp')
  });
});

ipcMain.handle('captions:saveSrt', (_, content, defaultName) => {
  const out = path.join(app.getPath('temp'), defaultName || `ProCut-Captions-${Date.now()}.srt`);
  fs.writeFileSync(out, content || '', 'utf8');
  return out;
});

// Exports
ipcMain.handle('export:project', (event, payload) =>
  exportProject({
    ...payload,
    onProgress: (pct) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        event.sender.send('export:progress', pct);
      }
    }
  })
);

ipcMain.handle('export:audioOnly', (event, payload) =>
  exportAudioOnly({
    ...payload,
    onProgress: (pct) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        event.sender.send('export:progress', pct);
      }
    }
  })
);

// Files
ipcMain.handle('project:save', (_, filePath, json) => {
  fs.writeFileSync(filePath, typeof json === 'string' ? json : JSON.stringify(json, null, 2), 'utf8');
  return true;
});

ipcMain.handle('project:load', (_, filePath) => JSON.parse(fs.readFileSync(filePath, 'utf8')));

ipcMain.handle('file:saveBuffer', (_, filePath, arrayBuffer) => {
  fs.writeFileSync(filePath, Buffer.from(arrayBuffer));
  return filePath;
});

ipcMain.handle('shell:showInFolder', (_, filePath) => {
  if (filePath && fs.existsSync(filePath)) {
    shell.showItemInFolder(filePath);
    return true;
  }
  return false;
});
