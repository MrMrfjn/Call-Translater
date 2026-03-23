const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("appApi", {
  getSettings: () => ipcRenderer.invoke("settings:get"),
  updateSettings: (partialSettings) =>
    ipcRenderer.invoke("settings:update", partialSettings),
  processPipeline: (payload) => ipcRenderer.invoke("pipeline:process", payload),
  ingestPipeline: (payload) => ipcRenderer.invoke("pipeline:ingest", payload),
  getPipelineState: () => ipcRenderer.invoke("pipeline:state"),
  clearConversation: () => ipcRenderer.invoke("conversation:clear"),
  onPipelineResult: (cb) => {
    ipcRenderer.on("pipeline:result", (_, payload) => cb(payload));
  },
  onModeShortcut: (cb) => {
    ipcRenderer.on("shortcut:mode", (_, mode) => cb(mode));
  },
  getWhisperStatus: () => ipcRenderer.invoke("whisper:status"),
});
