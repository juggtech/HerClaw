import { app, BrowserWindow, ipcMain } from 'electron';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import Database from 'better-sqlite3';

// ESM __dirname polyfill
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

let mainWindow: BrowserWindow | null = null;
let db: Database.Database | null = null;

function initDatabase() {
  const dbPath = join(app.getPath('userData'), 'herclaw.db');
  db = new Database(dbPath);

  // Enable WAL mode for better performance
  db.pragma('journal_mode = WAL');

  // Create tables
  db.exec(`
    CREATE TABLE IF NOT EXISTS conversations (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      conversation_id TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('user', 'assistant', 'system')),
      content TEXT NOT NULL,
      format_type TEXT NOT NULL DEFAULT 'text',
      created_at INTEGER NOT NULL,
      FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_messages_conversation
      ON messages(conversation_id, created_at);
  `);
}

function registerIpcHandlers() {
  if (!db) return;

  // Conversations
  ipcMain.handle('db:createConversation', (_event, title: string) => {
    const id = `conv_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const now = Date.now();
    db!.prepare(
      'INSERT INTO conversations (id, title, created_at, updated_at) VALUES (?, ?, ?, ?)'
    ).run(id, title, now, now);
    return { id, title, createdAt: now, updatedAt: now };
  });

  ipcMain.handle('db:getConversations', () => {
    return db!
      .prepare('SELECT id, title, created_at as createdAt, updated_at as updatedAt FROM conversations ORDER BY updated_at DESC')
      .all();
  });

  ipcMain.handle('db:getConversation', (_event, id: string) => {
    return db!.prepare(
      'SELECT id, title, created_at as createdAt, updated_at as updatedAt FROM conversations WHERE id = ?'
    ).get(id) ?? null;
  });

  ipcMain.handle('db:updateConversationTitle', (_event, id: string, title: string) => {
    db!.prepare('UPDATE conversations SET title = ?, updated_at = ? WHERE id = ?')
      .run(title, Date.now(), id);
  });

  ipcMain.handle('db:deleteConversation', (_event, id: string) => {
    db!.prepare('DELETE FROM messages WHERE conversation_id = ?').run(id);
    db!.prepare('DELETE FROM conversations WHERE id = ?').run(id);
  });

  // Messages
  ipcMain.handle(
    'db:addMessage',
    (_event, conversationId: string, role: string, content: string, formatType: string = 'text') => {
      const id = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const now = Date.now();
      db!.prepare(
        'INSERT INTO messages (id, conversation_id, role, content, format_type, created_at) VALUES (?, ?, ?, ?, ?, ?)'
      ).run(id, conversationId, role, content, formatType, now);
      db!.prepare('UPDATE conversations SET updated_at = ? WHERE id = ?').run(now, conversationId);
      return { id, conversationId, role, content, formatType, createdAt: now };
    }
  );

  ipcMain.handle('db:getMessages', (_event, conversationId: string) => {
    return db!
      .prepare(
        'SELECT id, conversation_id as conversationId, role, content, format_type as formatType, created_at as createdAt FROM messages WHERE conversation_id = ? ORDER BY created_at ASC'
      )
      .all(conversationId);
  });

  ipcMain.handle('db:deleteMessage', (_event, id: string) => {
    db!.prepare('DELETE FROM messages WHERE id = ?').run(id);
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    title: 'HerClaw',
    backgroundColor: '#0a0a0f',
    webPreferences: {
      preload: join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      webgl: true,
    },
  });

  // Load dev server or production build
  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(join(__dirname, '../dist/index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// WebGPU flags — use D3D12 backend on Windows (default), no forced Vulkan
app.commandLine.appendSwitch('enable-features', 'WebGPUDeveloperFeatures');
app.commandLine.appendSwitch('enable-unsafe-webgpu');
app.commandLine.appendSwitch('enable-dawn-features', 'allow_unsafe_apis');

app.whenReady().then(() => {
  initDatabase();
  registerIpcHandlers();
  createWindow();
});

app.on('window-all-closed', () => {
  if (db) db.close();
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (mainWindow === null) {
    createWindow();
  }
});
