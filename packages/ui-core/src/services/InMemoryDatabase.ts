import type { Conversation, Message } from '../types';
import type { DatabaseService } from './DatabaseService';

/**
 * In-memory implementation of DatabaseService for development/testing.
 * Persists nothing — data lives only for the session.
 */
export class InMemoryDatabase implements DatabaseService {
  private conversations: Map<string, Conversation> = new Map();
  private messages: Map<string, Message[]> = new Map();
  private counter = 0;

  private genId(): string {
    return `mem_${Date.now()}_${++this.counter}`;
  }

  async initialize(): Promise<void> {
    // nothing to do
  }

  async createConversation(title: string): Promise<Conversation> {
    const conv: Conversation = {
      id: this.genId(),
      title,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    this.conversations.set(conv.id, conv);
    this.messages.set(conv.id, []);
    return conv;
  }

  async getConversations(): Promise<Conversation[]> {
    return Array.from(this.conversations.values()).sort(
      (a, b) => b.updatedAt - a.updatedAt
    );
  }

  async getConversation(id: string): Promise<Conversation | null> {
    return this.conversations.get(id) ?? null;
  }

  async updateConversationTitle(id: string, title: string): Promise<void> {
    const conv = this.conversations.get(id);
    if (conv) {
      conv.title = title;
      conv.updatedAt = Date.now();
    }
  }

  async deleteConversation(id: string): Promise<void> {
    this.conversations.delete(id);
    this.messages.delete(id);
  }

  async addMessage(
    conversationId: string,
    role: Message['role'],
    content: string,
    formatType: Message['formatType'] = 'text'
  ): Promise<Message> {
    const msg: Message = {
      id: this.genId(),
      conversationId,
      role,
      content,
      formatType,
      createdAt: Date.now(),
    };
    const msgs = this.messages.get(conversationId) ?? [];
    msgs.push(msg);
    this.messages.set(conversationId, msgs);

    // Update conversation timestamp
    const conv = this.conversations.get(conversationId);
    if (conv) conv.updatedAt = Date.now();

    return msg;
  }

  async getMessages(conversationId: string): Promise<Message[]> {
    return this.messages.get(conversationId) ?? [];
  }

  async deleteMessage(id: string): Promise<void> {
    for (const [convId, msgs] of this.messages) {
      const idx = msgs.findIndex((m) => m.id === id);
      if (idx !== -1) {
        msgs.splice(idx, 1);
        this.messages.set(convId, msgs);
        break;
      }
    }
  }
}
