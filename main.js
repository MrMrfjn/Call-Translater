const path = require("path");
const { app, BrowserWindow, globalShortcut, ipcMain } = require("electron");
require("dotenv").config();

const {
  initStore,
  getSettings,
  updateSettings,
  clearConversation,
} = require("./src/main/store");
const { initLogger } = require("./src/main/logger");
const {
  enqueueInput,
  processNext,
  getQueueState,
  resetPipelineState,
} = require("./src/main/pipeline");
const { startIngestServer, stopIngestServer } = require("./src/main/ingestServer");
const {
  syncWhisperWorker,
  stopWhisperWorker,
  getWhisperWorkerStatus,
} = require("./src/main/whisperWorker");

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 460,
    height: 660,
    minWidth: 420,
    minHeight: 520,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    skipTaskbar: false,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.loadFile(path.join(__dirname, "src", "renderer", "index.html"));
}

function registerShortcuts() {
  globalShortcut.register("CommandOrControl+H", () => {
    if (!mainWindow) return;
    if (mainWindow.isVisible()) mainWindow.hide();
    else mainWindow.show();
  });

  globalShortcut.register("CommandOrControl+Shift+Up", () => {
    if (!mainWindow) return;
    mainWindow.webContents.send("shortcut:mode", "translation");
  });

  globalShortcut.register("CommandOrControl+Shift+Down", () => {
    if (!mainWindow) return;
    mainWindow.webContents.send("shortcut:mode", "hybrid");
  });
}

app.whenReady().then(() => {
  initStore();
  initLogger();
  createWindow();
  registerShortcuts();

  const settings = getSettings();
  applyIngestAndWhisper(settings);
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

app.on("will-quit", () => {
  globalShortcut.unregisterAll();
  stopWhisperWorker();
  stopIngestServer();
});

ipcMain.handle("settings:get", async () => getSettings());

ipcMain.handle("settings:update", async (_, partialSettings) => {
  const next = updateSettings(partialSettings);
  applyIngestAndWhisper(next);
  return next;
});

ipcMain.handle("whisper:status", async () => getWhisperWorkerStatus());

ipcMain.handle("conversation:clear", async () => {
  clearConversation();
  resetPipelineState();
  return { ok: true };
});

ipcMain.handle("pipeline:process", async (_, payload) => {
  const sourceText = payload?.text?.trim();

  if (!sourceText) {
    return {
      status: "error",
      message: "Empty text.",
    };
  }
  return processOneOff(sourceText, "manual");
});

ipcMain.handle("pipeline:state", async () => getQueueState());

ipcMain.handle("pipeline:ingest", async (_, payload) => {
  const sourceText = payload?.text?.trim();
  if (!sourceText) return { status: "error", message: "Empty text." };

  const accepted = enqueueInput(sourceText, payload?.source || "renderer");
  if (!accepted.accepted) {
    return { status: "skipped", reason: accepted.reason };
  }

  processNext(emitResultToRenderer);
  return { status: "queued" };
});

function emitResultToRenderer(payload) {
  if (!mainWindow) return;
  mainWindow.webContents.send("pipeline:result", payload);
}

async function processOneOff(text, source) {
  const accepted = enqueueInput(text, source);
  if (!accepted.accepted) {
    return { status: "skipped", reason: accepted.reason };
  }

  return new Promise((resolve) => {
    const settle = (payload) => resolve(payload);
    processNext(settle);
  });
}

function handleIncomingTranscript(text, source) {
  const accepted = enqueueInput(text, source || "external");
  if (!accepted.accepted) return;
  processNext(emitResultToRenderer);
}

function applyIngestAndWhisper(settings) {
  stopWhisperWorker();
  stopIngestServer();

  if (settings.autoIngestEnabled) {
    startIngestServer({
      port: settings.ingestPort,
      onTranscript: handleIncomingTranscript,
    });
  }

  syncWhisperWorker(settings);
}
