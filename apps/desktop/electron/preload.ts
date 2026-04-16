import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('electronAPI', {
  db: {
    createConversation: (title: string) =>
      ipcRenderer.invoke('db:createConversation', title),
    getConversations: () =>
      ipcRenderer.invoke('db:getConversations'),
    getConversation: (id: string) =>
      ipcRenderer.invoke('db:getConversation', id),
    updateConversationTitle: (id: string, title: string) =>
      ipcRenderer.invoke('db:updateConversationTitle', id, title),
    deleteConversation: (id: string) =>
      ipcRenderer.invoke('db:deleteConversation', id),
    addMessage: (conversationId: string, role: string, content: string, formatType?: string) =>
      ipcRenderer.invoke('db:addMessage', conversationId, role, content, formatType),
    getMessages: (conversationId: string) =>
      ipcRenderer.invoke('db:getMessages', conversationId),
    deleteMessage: (id: string) =>
      ipcRenderer.invoke('db:deleteMessage', id),
  },
});
