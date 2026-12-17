const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const { IR_LIBRARY } = require('./audio-presets');
const { resolveIrFile, resolveRNNoiseModel } = require('./ffmpeg-paths');
const {
  probeMedia,
  detectHardwareEncoders,
  detectSilences,
  exportProject,
  exportAudioOnly
} = require('./export-engine');

let mainWindow = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1120,
    minHeight: 720,
    backgroundColor: '#0b0f14',
    title: 'ProCut Studio',
    icon: path.join(__dirname, '..', 'assets', 'icon.ico'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: false // Allow local media playback via file:// inside editor
    }
  });

  mainWindow.setMenuBarVisibility(false);
  mainWindow.loadFile(path.join(__dirname, 'index.html'));
  mainWindow.on('closed', () => {
    mainWindow = null;
  });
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

// Media & Audio Engine
ipcMain.handle('media:probe', (_, filePath) => probeMedia(filePath));

ipcMain.handle('audio:getIrInfo', () => {
  const available = IR_LIBRARY.map((item) => ({
    ...item,
    exists: !!resolveIrFile(item.id, '', IR_LIBRARY)
  }));
  return {
    irLibrary: available,
    hasRNNoise: !!resolveRNNoiseModel()
  };
});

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

ipcMain.handle('project:load', (_, filePath) => {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
});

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
