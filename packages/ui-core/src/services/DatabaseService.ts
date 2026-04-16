import type { Conversation, Message } from '../types';

/**
 * Abstract database service interface.
 * Desktop (Electron) and Mobile (Capacitor) provide their own implementations.
 */
export interface DatabaseService {
  // Initialization
  initialize(): Promise<void>;

  // Conversations
  createConversation(title: string): Promise<Conversation>;
  getConversations(): Promise<Conversation[]>;
  getConversation(id: string): Promise<Conversation | null>;
  updateConversationTitle(id: string, title: string): Promise<void>;
  deleteConversation(id: string): Promise<void>;

  // Messages
  addMessage(
    conversationId: string,
    role: Message['role'],
    content: string,
    formatType?: Message['formatType']
  ): Promise<Message>;
  getMessages(conversationId: string): Promise<Message[]>;
  deleteMessage(id: string): Promise<void>;
}
