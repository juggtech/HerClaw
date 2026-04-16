import React from 'react';
import {
  Plus,
  MessageSquare,
  Trash2,
  Settings,
  Cpu,
  ChevronLeft,
} from 'lucide-react';
import { clsx } from 'clsx';
import type { Conversation } from '../types';

interface SidebarProps {
  conversations: Conversation[];
  activeConversationId: string | null;
  onSelectConversation: (id: string) => void;
  onNewConversation: () => void;
  onDeleteConversation: (id: string) => void;
  onOpenSettings?: () => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  modelName?: string;
  modelLoaded?: boolean;
}

export const Sidebar: React.FC<SidebarProps> = ({
  conversations,
  activeConversationId,
  onSelectConversation,
  onNewConversation,
  onDeleteConversation,
  onOpenSettings,
  isCollapsed,
  onToggleCollapse,
  modelName,
  modelLoaded = false,
}) => {
  return (
    <aside className={clsx('sidebar', { 'sidebar-collapsed': isCollapsed })}>
      <div className="sidebar-header">
        {!isCollapsed && (
          <div className="sidebar-brand">
            <span className="brand-icon">🐾</span>
            <span className="brand-name">HerClaw</span>
          </div>
        )}
        <button
          className="sidebar-toggle"
          onClick={onToggleCollapse}
          title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          <ChevronLeft
            size={18}
            className={clsx('toggle-icon', { rotated: isCollapsed })}
          />
        </button>
      </div>

      <button className="new-chat-btn" onClick={onNewConversation}>
        <Plus size={18} />
        {!isCollapsed && <span>New Chat</span>}
      </button>

      <div className="conversation-list">
        {conversations.map((conv) => (
          <div
            key={conv.id}
            className={clsx('conversation-item', {
              active: conv.id === activeConversationId,
            })}
            onClick={() => onSelectConversation(conv.id)}
          >
            <MessageSquare size={16} />
            {!isCollapsed && (
              <>
                <span className="conversation-title">{conv.title}</span>
                <button
                  className="delete-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteConversation(conv.id);
                  }}
                  title="Delete conversation"
                >
                  <Trash2 size={14} />
                </button>
              </>
            )}
          </div>
        ))}
      </div>

      <div className="sidebar-footer">
        {!isCollapsed && (
          <div className="model-status">
            <Cpu size={14} />
            <span className={clsx('status-dot', { loaded: modelLoaded })} />
            <span className="model-name">
              {modelLoaded ? modelName || 'Model Ready' : 'No Model Loaded'}
            </span>
          </div>
        )}
        {onOpenSettings && (
          <button className="settings-btn" onClick={onOpenSettings}>
            <Settings size={18} />
            {!isCollapsed && <span>Settings</span>}
          </button>
        )}
      </div>
    </aside>
  );
};
