import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Send, Mic, MicOff, Square, Loader2, Volume2, VolumeX } from 'lucide-react';
import { clsx } from 'clsx';
import { MessageBubble } from './MessageBubble';
import type { Message, Conversation } from '../types';
import type { DatabaseService } from '../services/DatabaseService';
import type { LLMService } from '../services/LLMService';
import type { VoiceService } from '../services/VoiceService';

interface ChatProps {
  conversation: Conversation | null;
  db: DatabaseService;
  llm?: LLMService | null;
  voice?: VoiceService | null;
  ttsEnabled?: boolean;
  onConversationCreated?: (conv: Conversation) => void;
}

export const Chat: React.FC<ChatProps> = ({
  conversation,
  db,
  llm,
  voice,
  ttsEnabled = false,
  onConversationCreated,
}) => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [streamingContent, setStreamingContent] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Load messages when conversation changes
  useEffect(() => {
    let mounted = true;
    if (conversation) {
      db.getMessages(conversation.id).then((msgs) => {
        if (mounted) setMessages(msgs);
      });
    } else {
      setMessages([]);
    }
    return () => {
      mounted = false;
    };
  }, [conversation?.id, db]); // Use conversation.id instead of entire object

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingContent]);

  // Auto-resize textarea
  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(e.target.value);
    const el = e.target;
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 200) + 'px';
  };

  const handleSend = useCallback(async () => {
    const trimmed = input.trim();
    if (!trimmed || isGenerating) return;

    let activeConversation = conversation;

    // Create a new conversation if needed
    if (!activeConversation) {
      const title =
        trimmed.length > 40 ? trimmed.substring(0, 40) + '...' : trimmed;
      activeConversation = await db.createConversation(title);
      onConversationCreated?.(activeConversation);
    }

    // Add user message
    const userMsg = await db.addMessage(
      activeConversation.id,
      'user',
      trimmed
    );
    setMessages((prev) => [...prev, userMsg]);
    setInput('');

    // Reset textarea height
    if (inputRef.current) {
      inputRef.current.style.height = 'auto';
    }

    // Generate AI response
    if (llm?.isLoaded()) {
      setIsGenerating(true);
      setStreamingContent('');
      abortRef.current = new AbortController();

      try {
        const chatHistory = [...messages, userMsg].map((m) => ({
          role: m.role,
          content: m.content,
        }));

        const fullResponse = await llm.generate(
          chatHistory,
          (chunk) => {
            setStreamingContent((prev) => prev + chunk);
          },
          abortRef.current.signal
        );

        const assistantMsg = await db.addMessage(
          activeConversation.id,
          'assistant',
          fullResponse,
          'markdown'
        );
        setMessages((prev) => [...prev, assistantMsg]);

        // TTS: speak the response
        if (ttsEnabled && voice?.isTTSSupported()) {
          voice.speak(fullResponse);
        }
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          const errorMsg = await db.addMessage(
            activeConversation.id,
            'assistant',
            'Sorry, I encountered an error generating a response. Please try again.'
          );
          setMessages((prev) => [...prev, errorMsg]);
        }
      } finally {
        setIsGenerating(false);
        setStreamingContent('');
        abortRef.current = null;
      }
    } else {
      // No model loaded — echo message for dev/testing
      const echoMsg = await db.addMessage(
        activeConversation.id,
        'assistant',
        `*No model loaded.* Load a model to get AI responses.\n\nYou said: "${trimmed}"`
      );
      setMessages((prev) => [...prev, echoMsg]);
    }
  }, [input, isGenerating, conversation, db, llm, voice, ttsEnabled, messages, onConversationCreated]);

  const handleStop = () => {
    abortRef.current?.abort();
    voice?.stopSpeaking();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleMicToggle = useCallback(async () => {
    if (!voice?.isSTTSupported()) return;

    if (isRecording) {
      // Stop recording and transcribe
      setIsRecording(false);
      setIsTranscribing(true);
      try {
        const text = await voice.stopRecording();
        if (text) {
          setInput((prev) => (prev ? prev + ' ' + text : text));
          // Focus input after transcription
          inputRef.current?.focus();
        }
      } finally {
        setIsTranscribing(false);
      }
    } else {
      // Start recording
      try {
        await voice.startRecording();
        setIsRecording(true);
      } catch (err) {
        console.error('Failed to start recording:', err);
      }
    }
  }, [voice, isRecording]);

  const micSupported = voice?.isSTTSupported() ?? false;

  return (
    <div className="chat-container">
      <div className="chat-messages">
        {messages.length === 0 && !isGenerating && (
          <div className="chat-empty">
            <div className="empty-icon">🐾</div>
            <h2>Welcome to HerClaw</h2>
            <p>Your private, local AI assistant. Start a conversation below.</p>
            {micSupported && (
              <p className="empty-hint">
                💡 Click the microphone to use voice input
              </p>
            )}
          </div>
        )}

        {messages.map((msg) => (
          <MessageBubble key={msg.id} message={msg} />
        ))}

        {isGenerating && streamingContent && (
          <MessageBubble
            message={{
              id: 'streaming',
              conversationId: '',
              role: 'assistant',
              content: streamingContent,
              formatType: 'markdown',
              createdAt: Date.now(),
            }}
            isStreaming
          />
        )}

        <div ref={messagesEndRef} />
      </div>

      <div className="chat-input-area">
        <div className={clsx('input-wrapper', { recording: isRecording })}>
          <textarea
            ref={inputRef}
            className="chat-input"
            placeholder={
              isTranscribing
                ? 'Transcribing...'
                : isRecording
                  ? 'Listening... click mic to stop'
                  : 'Type a message... (Shift+Enter for new line)'
            }
            value={input}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            rows={1}
            disabled={isGenerating || isTranscribing}
          />

          <div className="input-actions">
            <button
              className={clsx('mic-btn', {
                'mic-recording': isRecording,
                'mic-transcribing': isTranscribing,
              })}
              onClick={handleMicToggle}
              disabled={!micSupported || isGenerating || isTranscribing}
              title={
                isRecording
                  ? 'Stop recording'
                  : isTranscribing
                    ? 'Transcribing...'
                    : 'Voice input'
              }
            >
              {isTranscribing ? (
                <Loader2 size={18} className="spin" />
              ) : isRecording ? (
                <MicOff size={18} />
              ) : (
                <Mic size={18} />
              )}
            </button>

            {isGenerating ? (
              <button className="stop-btn" onClick={handleStop} title="Stop generating">
                <Square size={18} />
              </button>
            ) : (
              <button
                className="send-btn"
                onClick={handleSend}
                disabled={!input.trim()}
                title="Send message"
              >
                {input.trim() ? <Send size={18} /> : <Loader2 size={18} className="idle-icon" />}
              </button>
            )}
          </div>
        </div>

        <div className="input-footer">
          <span className="footer-text">
            HerClaw runs 100% locally — your data never leaves this device.
          </span>
        </div>
      </div>
    </div>
  );
};
