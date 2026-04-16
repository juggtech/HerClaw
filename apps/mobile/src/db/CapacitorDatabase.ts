import type { DatabaseService, Conversation, Message } from '@herclaw/ui-core';

/**
 * Mobile implementation of DatabaseService using @capacitor-community/sqlite.
 * Runs natively on Android/iOS via the Capacitor SQLite plugin.
 */
export class CapacitorDatabase implements DatabaseService {
  private sqlite: any = null;
  private db: any = null;
  private dbName = 'herclaw';
  private counter = 0;

  private genId(prefix: string): string {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  }

  async initialize(): Promise<void> {
    const { CapacitorSQLite, SQLiteConnection } = await import(
      '@capacitor-community/sqlite'
    );

    this.sqlite = new SQLiteConnection(CapacitorSQLite);

    // Check connection consistency
    const retCC = await this.sqlite.checkConnectionsConsistency();
    const isConn = (await this.sqlite.isConnection(this.dbName, false)).result;

    if (retCC.result && isConn) {
      this.db = await this.sqlite.retrieveConnection(this.dbName, false);
    } else {
      this.db = await this.sqlite.createConnection(
        this.dbName,
        false,
        'no-encryption',
        1,
        false
      );
    }

    await this.db.open();

    // Create tables
    await this.db.execute(`
      CREATE TABLE IF NOT EXISTS conversations (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS messages (
        id TEXT PRIMARY KEY,
        conversation_id TEXT NOT NULL,
        role TEXT NOT NULL,
        content TEXT NOT NULL,
        format_type TEXT NOT NULL DEFAULT 'text',
        created_at INTEGER NOT NULL,
        FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_messages_conversation
        ON messages(conversation_id, created_at);
    `);
  }

  async createConversation(title: string): Promise<Conversation> {
    const id = this.genId('conv');
    const now = Date.now();
    await this.db.run(
      'INSERT INTO conversations (id, title, created_at, updated_at) VALUES (?, ?, ?, ?)',
      [id, title, now, now]
    );
    return { id, title, createdAt: now, updatedAt: now };
  }

  async getConversations(): Promise<Conversation[]> {
    const result = await this.db.query(
      'SELECT id, title, created_at as createdAt, updated_at as updatedAt FROM conversations ORDER BY updated_at DESC'
    );
    return result.values ?? [];
  }

  async getConversation(id: string): Promise<Conversation | null> {
    const result = await this.db.query(
      'SELECT id, title, created_at as createdAt, updated_at as updatedAt FROM conversations WHERE id = ?',
      [id]
    );
    return result.values?.[0] ?? null;
  }

  async updateConversationTitle(id: string, title: string): Promise<void> {
    await this.db.run(
      'UPDATE conversations SET title = ?, updated_at = ? WHERE id = ?',
      [title, Date.now(), id]
    );
  }

  async deleteConversation(id: string): Promise<void> {
    await this.db.run('DELETE FROM messages WHERE conversation_id = ?', [id]);
    await this.db.run('DELETE FROM conversations WHERE id = ?', [id]);
  }

  async addMessage(
    conversationId: string,
    role: Message['role'],
    content: string,
    formatType: Message['formatType'] = 'text'
  ): Promise<Message> {
    const id = this.genId('msg');
    const now = Date.now();
    await this.db.run(
      'INSERT INTO messages (id, conversation_id, role, content, format_type, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      [id, conversationId, role, content, formatType, now]
    );
    await this.db.run(
      'UPDATE conversations SET updated_at = ? WHERE id = ?',
      [now, conversationId]
    );
    return { id, conversationId, role, content, formatType, createdAt: now };
  }

  async getMessages(conversationId: string): Promise<Message[]> {
    const result = await this.db.query(
      'SELECT id, conversation_id as conversationId, role, content, format_type as formatType, created_at as createdAt FROM messages WHERE conversation_id = ? ORDER BY created_at ASC',
      [conversationId]
    );
    return result.values ?? [];
  }

  async deleteMessage(id: string): Promise<void> {
    await this.db.run('DELETE FROM messages WHERE id = ?', [id]);
  }
}
