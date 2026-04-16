import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Chat,
  Sidebar,
  ModelLoader,
  SettingsPanel,
  InMemoryDatabase,
  WebLLMService,
  BrowserVoiceService,
} from '@herclaw/ui-core';
import type {
  Conversation,
  DatabaseService,
  LLMService,
  VoiceService,
  ModelLoadProgress,
} from '@herclaw/ui-core';
import { ElectronDatabase } from './db/ElectronDatabase';

// Use Electron IPC database if available, otherwise fall back to in-memory
const db: DatabaseService = window.electronAPI?.db
  ? new ElectronDatabase()
  : new InMemoryDatabase();

const voiceService: VoiceService = new BrowserVoiceService();

const App: React.FC = () => {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [modelProgress, setModelProgress] = useState<ModelLoadProgress | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [isLoadingModel, setIsLoadingModel] = useState(false);
  const [currentModelId, setCurrentModelId] = useState<string | null>(null);
  const [currentEngine, setCurrentEngine] = useState<'webllm' | 'ollama'>('webllm');
  const [ecoMode, setEcoMode] = useState(false);

  const llmRef = useRef<LLMService | null>(null);
  const [llmReady, setLlmReady] = useState(false);

  const activeConversation =
    conversations.find((c) => c.id === activeConversationId) ?? null;

  // Load conversations on mount
  useEffect(() => {
    db.initialize().then(() => {
      db.getConversations().then(setConversations);
    });
  }, []);

  const refreshConversations = useCallback(async () => {
    const convs = await db.getConversations();
    setConversations(convs);
  }, []);

  const handleNewConversation = useCallback(() => {
    setActiveConversationId(null);
  }, []);

  const handleSelectConversation = useCallback((id: string) => {
    setActiveConversationId(id);
  }, []);

  const handleDeleteConversation = useCallback(
    async (id: string) => {
      await db.deleteConversation(id);
      if (activeConversationId === id) {
        setActiveConversationId(null);
      }
      refreshConversations();
    },
    [activeConversationId, refreshConversations]
  );

  const handleConversationCreated = useCallback(
    (conv: Conversation) => {
      setActiveConversationId(conv.id);
      refreshConversations();
    },
    [refreshConversations]
  );

  const handleLoadModel = useCallback(async (modelId: string, engine: 'webllm' | 'ollama' = 'webllm') => {
    setIsLoadingModel(true);
    setSettingsOpen(false);

    try {
      // Unload previous model if any
      if (llmRef.current) {
        await llmRef.current.unload();
      }

      let service: LLMService;
      if (engine === 'webllm') {
        const { WebLLMService } = await import('@herclaw/ui-core');
        service = new WebLLMService();
      } else {
        const { OllamaService } = await import('@herclaw/ui-core');
        service = new OllamaService();
      }

      await service.initialize(modelId, (progress) => {
        setModelProgress(progress);
      });

      llmRef.current = service;
      setCurrentModelId(modelId);
      setCurrentEngine(engine);
      setLlmReady(true);
      setModelProgress(null);
    } catch (err) {
      console.error('Failed to load model:', err);
      setModelProgress({
        stage: 'loading',
        progress: 0,
        message: `Error: ${(err as Error).message}`,
      });
      // Clear error after 5 seconds
      setTimeout(() => setModelProgress(null), 5000);
    } finally {
      setIsLoadingModel(false);
    }
  }, []);

  return (
    <div className="app-layout">
      <Sidebar
        conversations={conversations}
        activeConversationId={activeConversationId}
        onSelectConversation={handleSelectConversation}
        onNewConversation={handleNewConversation}
        onDeleteConversation={handleDeleteConversation}
        onOpenSettings={() => setSettingsOpen(true)}
        isCollapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((p) => !p)}
        modelName={llmRef.current?.getModelInfo()?.name}
        modelLoaded={llmReady}
      />

      <main className="main-area">
        <ModelLoader progress={modelProgress} />
        <Chat
          conversation={activeConversation}
          db={db}
          llm={llmReady ? llmRef.current : null}
          voice={voiceService}
          ttsEnabled={!ecoMode}
          onConversationCreated={handleConversationCreated}
        />
      </main>

      <SettingsPanel
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onLoadModel={handleLoadModel}
        isLoadingModel={isLoadingModel}
        currentModelId={currentModelId}
        currentEngine={currentEngine}
        ecoMode={ecoMode}
        onToggleEcoMode={setEcoMode}
      />
    </div>
  );
};

export default App;
