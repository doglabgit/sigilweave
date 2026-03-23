import { app, BrowserWindow, ipcMain, dialog } from 'electron';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

// Get the current directory (ES module equivalent of __dirname)
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true
    }
  });

  const indexHtml = path.join(__dirname, 'renderer', 'index.html');
  mainWindow.loadFile(indexHtml);

  // Open DevTools to see console errors (disable for production)
  // mainWindow.webContents.openDevTools();
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// IPC: Open file dialog
ipcMain.handle('open-file-dialog', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Select Audio File',
    defaultPath: app.getPath('home'),
    filters: [
      { name: 'Audio Files', extensions: ['wav', 'mp3', 'm4a', 'flac', 'aac'] },
      { name: 'All Files', extensions: ['*'] }
    ],
    properties: ['openFile']
  });

  if (result.canceled) {
    return null;
  }

  const filePath = result.filePaths[0];
  try {
    const data = fs.readFileSync(filePath);
    const base64 = data.toString('base64');
    return { path: filePath, name: path.basename(filePath), data: base64 };
  } catch (err) {
    console.error('Failed to read file:', err);
    throw err;
  }
});

// IPC: Save file dialog
ipcMain.handle('save-file-dialog', async (event, { defaultName }) => {
  const result = await dialog.showSaveDialog(mainWindow, {
    title: 'Save Modulated Audio',
    defaultPath: path.join(app.getPath('home'), defaultName || 'sigil-weaved.wav'),
    filters: [
      { name: 'WAV Audio', extensions: ['wav'] }
    ],
    properties: ['createDirectory', 'showOverwriteConfirmation']
  });

  if (result.canceled) {
    return { cancelled: true };
  }

  return { filePath: result.filePath };
});

// IPC: Write file
ipcMain.handle('write-file', async (event, { path: filePath, data }) => {
  try {
    if (Buffer.isBuffer(data)) {
      fs.writeFileSync(filePath, data);
    } else if (data instanceof Uint8Array) {
      fs.writeFileSync(filePath, Buffer.from(data));
    } else {
      throw new Error('Invalid data type');
    }
    return { success: true };
  } catch (err) {
    console.error('Write file error:', err);
    return { success: false, error: err.message };
  }
});
