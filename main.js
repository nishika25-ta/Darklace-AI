const path = require('path');
const { app, BrowserWindow, screen } = require('electron');

const WINDOW_WIDTH = 420;
const WINDOW_HEIGHT = 640;
const EDGE_MARGIN = 20;

function createWindow() {
    const { width } = screen.getPrimaryDisplay().workAreaSize;

    const win = new BrowserWindow({
        width: WINDOW_WIDTH,
        height: WINDOW_HEIGHT,
        minWidth: 360,
        minHeight: 480,
        x: width - WINDOW_WIDTH - EDGE_MARGIN, // right side of the screen
        y: 100,
        transparent: true, // the page draws its own rounded panel
        frame: false,      // no OS title bar; drag by the top bar
        alwaysOnTop: true, // floats over the meeting window
        hasShadow: false,
        webPreferences: {
            // the chat page needs no Node access, so keep the renderer sandboxed
            nodeIntegration: false,
            contextIsolation: true,
            sandbox: true,
        },
    });

    // Make the window click-through so you can still click buttons behind it:
    // win.setIgnoreMouseEvents(true, { forward: true });

    win.loadFile(path.join(__dirname, 'frontend', 'index.html'));
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
});
