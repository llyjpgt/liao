import { useMemo, useState } from 'react';
import { Conversation } from '../types';
import { usePresence } from '../contexts/PresenceContext';
import { formatChatTime } from '../lib/time';
import { Avatar } from './Avatar';
import { Plus, Search, MessageSquare } from 'lucide-react';

interface ChatListProps {
  conversations: Conversation[];
  loading: boolean;
  onSelectConversation: (convId: string) => void;
  onOpenCreateGroup: () => void;
}

export function ChatList({
  conversations,
  loading,
  onSelectConversation,
  onOpenCreateGroup,
}: ChatListProps) {
  const { isOnline } = usePresence();
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter((c) => {
      const title =
        c.type === 'direct'
          ? c.other_member?.profile?.display_name || ''
          : c.name || '';
      const uname = c.type === 'direct' ? c.other_member?.profile?.username || '' : '';
      return (
        title.toLowerCase().includes(q) ||
        uname.toLowerCase().includes(q) ||
        (c.last_message_text || '').toLowerCase().includes(q)
      );
    });
  }, [conversations, query]);

  return (
    <div className="flex h-full flex-col bg-[#0a0a0a]">
      {/* Header */}
      <header className="flex items-end justify-between border-b border-[#212327] px-5 pb-4 pt-5 safe-top">
        <div>
          <p className="font-mono-eyebrow text-[11px] text-[#7d8187]">MESSAGES</p>
          <h1 className="mt-1 text-[28px] leading-[32px] tracking-[-0.6px] text-white">
            消息
          </h1>
        </div>
        <button
          type="button"
          onClick={onOpenCreateGroup}
          className="btn-pill-outline btn-pill-sm"
        >
          <Plus className="h-4 w-4" strokeWidth={1.5} />
          <span>建群</span>
        </button>
      </header>

      {/* Search */}
      <div className="border-b border-[#212327] px-5 py-3">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7d8187]"
            strokeWidth={1.5}
          />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索会话或消息..."
            className="xai-input py-2.5 pl-10 text-[14px]"
          />
        </div>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto pb-24">
        {loading ? (
          <div className="flex h-48 items-center justify-center">
            <span className="font-mono-eyebrow text-[12px] text-[#7d8187]">LOADING...</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-20 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full border border-[#212327] bg-[#191919] text-[#7d8187]">
              <MessageSquare className="h-5 w-5" strokeWidth={1.5} />
            </div>
            <p className="mt-4 text-[15px] text-[#dadbdf]">
              {query ? '没有匹配的会话' : '暂无会话'}
            </p>
            <p className="mt-1 text-[13px] text-[#7d8187]">
              {query ? '换个关键词试试' : '去「好友」页搜索用户名添加好友，或点击右上角建群'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#212327]">
            {filtered.map((conv) => {
              const isDirect = conv.type === 'direct';
              const otherProfile = conv.other_member?.profile;
              const title = isDirect
                ? otherProfile?.display_name || '未知用户'
                : conv.name || '未命名群聊';
              const online = isDirect ? isOnline(otherProfile?.id) : undefined;
              const onlineGroupCount = !isDirect
                ? conv.members.filter((m) => isOnline(m.user_id)).length
                : 0;

              return (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => onSelectConversation(conv.id)}
                  className="flex w-full items-center gap-3.5 px-5 py-4 text-left transition-colors active:bg-[#1a1c20]"
                >
                  <Avatar
                    src={isDirect ? otherProfile?.avatar_url : conv.avatar_url}
                    name={title}
                    size="lg"
                    online={online}
                    isGroup={!isDirect}
                  />

                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="truncate text-[16px] text-white">{title}</span>
                        {!isDirect && (
                          <span className="font-mono-meta shrink-0 rounded-full border border-[#212327] px-1.5 py-0.5 text-[10px] text-[#7d8187]">
                            {conv.members.length}人{onlineGroupCount > 0 ? ` · ${onlineGroupCount}在线` : ''}
                          </span>
                        )}
                      </div>
                      <span className="font-mono-meta shrink-0 text-[11px] text-[#7d8187]">
                        {formatChatTime(conv.last_message_at || conv.updated_at)}
                      </span>
                    </div>

                    <div className="mt-1 flex items-center justify-between gap-3">
                      <p className="truncate text-[13px] text-[#7d8187]">
                        {conv.last_message_text || '开始对话...'}
                      </p>
                      {conv.unread_count > 0 && (
                        <span className="font-mono-meta flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-[#ff7a17] px-1.5 text-[11px] text-[#0a0a0a]">
                          {conv.unread_count > 99 ? '99+' : conv.unread_count}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
