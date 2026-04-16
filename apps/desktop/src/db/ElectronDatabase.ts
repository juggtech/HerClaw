import type { DatabaseService, Conversation, Message } from '@herclaw/ui-core';

/** Electron API exposed by preload.ts via contextBridge */
interface ElectronDBAPI {
  createConversation(title: string): Promise<Conversation>;
  getConversations(): Promise<Conversation[]>;
  getConversation(id: string): Promise<Conversation | null>;
  updateConversationTitle(id: string, title: string): Promise<void>;
  deleteConversation(id: string): Promise<void>;
  addMessage(conversationId: string, role: string, content: string, formatType?: string): Promise<Message>;
  getMessages(conversationId: string): Promise<Message[]>;
  deleteMessage(id: string): Promise<void>;
}

declare global {
  interface Window {
    electronAPI?: { db: ElectronDBAPI };
  }
}

/**
 * Desktop implementation of DatabaseService using Electron IPC + better-sqlite3.
 */
export class ElectronDatabase implements DatabaseService {
  private get api(): ElectronDBAPI {
    if (!window.electronAPI?.db) {
      throw new Error('Electron database API not available. Are you running inside Electron?');
    }
    return window.electronAPI.db;
  }

  async initialize(): Promise<void> {
    // Database is initialized in the main process
  }

  async createConversation(title: string): Promise<Conversation> {
    return this.api.createConversation(title);
  }

  async getConversations(): Promise<Conversation[]> {
    return this.api.getConversations();
  }

  async getConversation(id: string): Promise<Conversation | null> {
    return this.api.getConversation(id);
  }

  async updateConversationTitle(id: string, title: string): Promise<void> {
    return this.api.updateConversationTitle(id, title);
  }

  async deleteConversation(id: string): Promise<void> {
    return this.api.deleteConversation(id);
  }

  async addMessage(
    conversationId: string,
    role: Message['role'],
    content: string,
    formatType?: Message['formatType']
  ): Promise<Message> {
    return this.api.addMessage(conversationId, role, content, formatType);
  }

  async getMessages(conversationId: string): Promise<Message[]> {
    return this.api.getMessages(conversationId);
  }

  async deleteMessage(id: string): Promise<void> {
    return this.api.deleteMessage(id);
  }
}
