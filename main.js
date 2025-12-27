const { app, BrowserWindow, screen } = require('electron');

function createWindow() {
    const { width, height } = screen.getPrimaryDisplay().workAreaSize;

    const win = new BrowserWindow({
        width: 400,
        height: 600,
        x: width - 420, // Position on the right side
        y: 100,
        transparent: true, // Key for "Cluely" look
        frame: false,      // No window border
        alwaysOnTop: true, // Floats over Zoom
        hasShadow: false,
        webPreferences: {
            // WARNING: These settings pose security risks in production
            // Consider using contextBridge and preload scripts for better security
            // For this POC/overlay use case, simplicity is prioritized
            nodeIntegration: true,
            contextIsolation: false,
        },
    });

    // Make window click-through so you can still click Zoom buttons behind it
    // Toggle this with a hotkey in real app if you need to interact
    // win.setIgnoreMouseEvents(true, { forward: true });

    win.loadURL('http://localhost:3000'); // Load React App
}

app.whenReady().then(createWindow);