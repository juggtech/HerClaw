/** Core data types for the HerClaw application */

export interface User {
  id: string;
  name: string;
  createdAt: number;
}

export interface Conversation {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
}

export interface Message {
  id: string;
  conversationId: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  formatType: 'text' | 'markdown' | 'code' | 'json';
  createdAt: number;
}

export interface ModelInfo {
  id: string;
  name: string;
  size: string;
  quantization: string;
}

export interface ModelLoadProgress {
  stage: 'downloading' | 'loading' | 'ready';
  progress: number; // 0-100
  message: string;
}
