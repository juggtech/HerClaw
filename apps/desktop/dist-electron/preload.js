import { contextBridge, ipcRenderer } from "electron";
contextBridge.exposeInMainWorld("electronAPI", {
  db: {
    createConversation: (title) => ipcRenderer.invoke("db:createConversation", title),
    getConversations: () => ipcRenderer.invoke("db:getConversations"),
    getConversation: (id) => ipcRenderer.invoke("db:getConversation", id),
    updateConversationTitle: (id, title) => ipcRenderer.invoke("db:updateConversationTitle", id, title),
    deleteConversation: (id) => ipcRenderer.invoke("db:deleteConversation", id),
    addMessage: (conversationId, role, content, formatType) => ipcRenderer.invoke("db:addMessage", conversationId, role, content, formatType),
    getMessages: (conversationId) => ipcRenderer.invoke("db:getMessages", conversationId),
    deleteMessage: (id) => ipcRenderer.invoke("db:deleteMessage", id)
  }
});
