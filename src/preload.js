const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('procutAPI', {
  openMediaDialog: () => ipcRenderer.invoke('dialog:openMedia'),
  openImageDialog: () => ipcRenderer.invoke('dialog:openImage'),
  openIrDialog: () => ipcRenderer.invoke('dialog:openIr'),
  openSubtitleDialog: () => ipcRenderer.invoke('dialog:openSubtitle'),
  saveExportDialog: (defaultName, filters) => ipcRenderer.invoke('dialog:saveExport', defaultName, filters),
  saveProjectDialog: (defaultName) => ipcRenderer.invoke('dialog:saveProject', defaultName),
  openProjectDialog: () => ipcRenderer.invoke('dialog:openProject'),
  saveRecordingDialog: (ext) => ipcRenderer.invoke('dialog:saveRecording', ext),

  probeMedia: (filePath) => ipcRenderer.invoke('media:probe', filePath),
  getIrInfo: () => ipcRenderer.invoke('audio:getIrInfo'),
  getAssetLibraries: () => ipcRenderer.invoke('assets:getLibraries'),
  readIrBuffer: (irId, customPath) => ipcRenderer.invoke('audio:readIrBuffer', irId, customPath),
  detectEncoders: () => ipcRenderer.invoke('export:detectEncoders'),
  detectSilences: (filePath, thresholdDb, minDurationSec) =>
    ipcRenderer.invoke('audio:detectSilences', filePath, thresholdDb, minDurationSec),

  generateAutoCaptions: (payload) => ipcRenderer.invoke('captions:generate', payload),
  downloadWhisperModel: (modelSize) => ipcRenderer.invoke('captions:downloadModel', modelSize),
  saveSrtFile: (content, defaultName) => ipcRenderer.invoke('captions:saveSrt', content, defaultName),
  onCaptionProgress: (cb) => {
    const handler = (_, data) => cb(data);
    ipcRenderer.on('captions:progress', handler);
    return () => ipcRenderer.removeListener('captions:progress', handler);
  },

  exportProject: (payload) => ipcRenderer.invoke('export:project', payload),
  exportAudioOnly: (payload) => ipcRenderer.invoke('export:audioOnly', payload),

  saveProjectFile: (filePath, json) => ipcRenderer.invoke('project:save', filePath, json),
  loadProjectFile: (filePath) => ipcRenderer.invoke('project:load', filePath),
  saveBufferFile: (filePath, arrayBuffer) => ipcRenderer.invoke('file:saveBuffer', filePath, arrayBuffer),
  showInFolder: (filePath) => ipcRenderer.invoke('shell:showInFolder', filePath),

  onExportProgress: (cb) => {
    const handler = (_, pct) => cb(pct);
    ipcRenderer.on('export:progress', handler);
    return () => ipcRenderer.removeListener('export:progress', handler);
  }
});
