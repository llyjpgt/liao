import React, { useEffect, useRef, useState } from 'react';
import { Conversation, ConversationMember, Message, Profile } from '../types';
import { useAuth } from '../contexts/AuthContext';
import { usePresence } from '../contexts/PresenceContext';
import { useToast } from '../contexts/ToastContext';
import { useMessages } from '../hooks/useMessages';
import { formatFileSize, getSignedMediaUrl } from '../lib/media';
import { formatLastSeen, formatMessageTime } from '../lib/time';
import { Avatar } from './Avatar';
import { GroupSettingsSheet } from './GroupSettingsSheet';
import {
  ArrowLeft,
  Check,
  CheckCheck,
  Download,
  FileText,
  Image as ImageIcon,
  Paperclip,
  Send,
  Settings2,
  X,
} from 'lucide-react';

interface ChatRoomProps {
  conversation: Conversation;
  friends: Profile[];
  onBack: () => void;
  onConversationChanged: () => Promise<void>;
}

function SignedImage({
  filePath,
  alt,
  onPreview,
}: {
  filePath: string;
  alt: string;
  onPreview: (url: string) => void;
}) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    getSignedMediaUrl(filePath)
      .then((u) => {
        if (active) setUrl(u);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [filePath]);

  if (failed) {
    return (
      <div className="flex h-36 w-48 items-center justify-center rounded-[6px] border border-[#212327] bg-[#0a0a0a] font-mono-eyebrow text-[11px] text-[#7d8187]">
        IMAGE UNAVAILABLE
      </div>
    );
  }

  if (!url) {
    return (
      <div className="flex h-36 w-48 items-center justify-center rounded-[6px] border border-[#212327] bg-[#0a0a0a] font-mono-eyebrow text-[11px] text-[#7d8187]">
        LOADING...
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => onPreview(url)}
      className="block overflow-hidden rounded-[6px] border border-[#212327]"
    >
      <img
        src={url}
        alt={alt}
        loading="lazy"
        className="max-h-64 max-w-[230px] object-cover"
      />
    </button>
  );
}

export function ChatRoom({
  conversation,
  friends,
  onBack,
  onConversationChanged,
}: ChatRoomProps) {
  const { user } = useAuth();
  const { isOnline } = usePresence();
  const { pushToast } = useToast();
  const {
    messages,
    members,
    loading,
    sending,
    sendTextMessage,
    sendMediaMessage,
    getReadersForMessage,
    refresh,
  } = useMessages(conversation.id);

  const [input, setInput] = useState('');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [readersModalMsg, setReadersModalMsg] = useState<{
    msg: Message;
    readers: ConversationMember[];
  } | null>(null);
  const [showGroupSettings, setShowGroupSettings] = useState(false);

  const listRef = useRef<HTMLDivElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isDirect = conversation.type === 'direct';
  const otherMember = isDirect
    ? members.find((m) => m.user_id !== user?.id) || conversation.other_member
    : undefined;
  const otherProfile = otherMember?.profile;
  const title = isDirect
    ? otherProfile?.display_name || '私聊'
    : conversation.name || '群聊';
  const onlineDirect = isDirect ? isOnline(otherProfile?.id) : undefined;
  const onlineGroupCount = !isDirect
    ? members.filter((m) => isOnline(m.user_id)).length
    : 0;

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [messages.length]);

  const handleSendText = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || sending) return;
    const text = input;
    setInput('');
    try {
      await sendTextMessage(text);
    } catch (err) {
      setInput(text);
      pushToast({
        title: '发送失败',
        body: err instanceof Error ? err.message : undefined,
        tone: 'error',
      });
    }
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      await sendMediaMessage(file);
    } catch (err) {
      pushToast({
        title: '文件发送失败',
        body: err instanceof Error ? err.message : undefined,
        tone: 'error',
      });
    }
  };

  const handleDownloadFile = async (msg: Message) => {
    if (!msg.file_path) return;
    try {
      const url = await getSignedMediaUrl(msg.file_path);
      const a = document.createElement('a');
      a.href = url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.download = msg.file_name || 'download';
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (err) {
      pushToast({
        title: '下载失败',
        body: err instanceof Error ? err.message : undefined,
        tone: 'error',
      });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#0a0a0a]">
      {/* Header */}
      <header className="flex items-center justify-between gap-3 border-b border-[#212327] bg-[#0a0a0a] px-3 py-3 safe-top">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <button
            type="button"
            aria-label="返回"
            onClick={onBack}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-transparent text-white active:bg-[#1a1c20]"
          >
            <ArrowLeft className="h-5 w-5" strokeWidth={1.5} />
          </button>

          <Avatar
            src={isDirect ? otherProfile?.avatar_url : conversation.avatar_url}
            name={title}
            size="sm"
            online={onlineDirect}
            isGroup={!isDirect}
          />

          <div className="min-w-0 flex-1">
            <h2 className="truncate text-[16px] leading-[22px] text-white">{title}</h2>
            <p className="font-mono-meta truncate text-[11px] text-[#7d8187]">
              {isDirect ? (
                onlineDirect ? (
                  <span className="text-[#ff7a17]">ONLINE</span>
                ) : (
                  formatLastSeen(otherProfile?.last_seen_at)
                )
              ) : (
                `${members.length} MEMBERS · ${onlineGroupCount} ONLINE`
              )}
            </p>
          </div>
        </div>

        {!isDirect && (
          <button
            type="button"
            aria-label="群设置"
            onClick={() => setShowGroupSettings(true)}
            className="btn-pill-outline h-10 w-10 shrink-0 p-0"
          >
            <Settings2 className="h-4 w-4" strokeWidth={1.5} />
          </button>
        )}
      </header>

      {/* Messages */}
      <div ref={listRef} className="flex-1 space-y-4 overflow-y-auto px-4 py-5">
        {loading ? (
          <div className="flex h-full items-center justify-center">
            <span className="font-mono-eyebrow text-[12px] text-[#7d8187]">LOADING...</span>
          </div>
        ) : messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <p className="font-mono-eyebrow text-[11px] text-[#7d8187]">NO MESSAGES YET</p>
            <p className="mt-2 text-[14px] text-[#7d8187]">发送第一条消息开始对话</p>
          </div>
        ) : (
          messages.map((msg) => {
            if (msg.type === 'system') {
              return (
                <div key={msg.id} className="flex justify-center py-1">
                  <span className="font-mono-meta rounded-full border border-[#212327] bg-[#191919] px-3 py-1 text-[11px] text-[#7d8187]">
                    {msg.content}
                  </span>
                </div>
              );
            }

            const isMe = msg.sender_id === user?.id;
            const readers = isMe ? getReadersForMessage(msg) : [];

            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
              >
                {!isDirect && !isMe && (
                  <span className="font-mono-meta mb-1 ml-1 text-[11px] text-[#7d8187]">
                    {msg.sender?.display_name || '成员'}
                  </span>
                )}

                <div
                  className={`max-w-[82%] rounded-[8px] border px-3.5 py-2.5 ${
                    isMe
                      ? 'border-white/25 bg-[#1a1c20] text-white'
                      : 'border-[#212327] bg-[#191919] text-[#dadbdf]'
                  }`}
                >
                  {msg.type === 'text' && (
                    <p className="whitespace-pre-wrap break-words text-[15px] leading-[22px]">
                      {msg.content}
                    </p>
                  )}

                  {msg.type === 'image' && msg.file_path && (
                    <SignedImage
                      filePath={msg.file_path}
                      alt={msg.file_name || 'image'}
                      onPreview={setPreviewUrl}
                    />
                  )}

                  {msg.type === 'file' && (
                    <button
                      type="button"
                      onClick={() => void handleDownloadFile(msg)}
                      className="flex w-full min-w-[200px] items-center gap-3 text-left"
                    >
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[6px] border border-[#212327] bg-[#0a0a0a] text-[#a0c3ec]">
                        <FileText className="h-5 w-5" strokeWidth={1.5} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[14px] text-white">
                          {msg.file_name || '未命名文件'}
                        </p>
                        <p className="font-mono-meta text-[11px] text-[#7d8187]">
                          {formatFileSize(msg.file_size)}
                        </p>
                      </div>
                      <Download className="h-4 w-4 shrink-0 text-[#7d8187]" strokeWidth={1.5} />
                    </button>
                  )}
                </div>

                {/* Timestamp + Read receipt */}
                <div className="font-mono-meta mt-1 flex items-center gap-2 px-1 text-[10px] text-[#7d8187]">
                  <span>{formatMessageTime(msg.created_at)}</span>
                  {isMe && isDirect && (
                    <span
                      className={`inline-flex items-center gap-0.5 ${
                        readers.length > 0 ? 'text-[#a0c3ec]' : 'text-[#7d8187]'
                      }`}
                    >
                      {readers.length > 0 ? (
                        <>
                          <CheckCheck className="h-3 w-3" strokeWidth={1.5} />
                          <span>已读</span>
                        </>
                      ) : (
                        <>
                          <Check className="h-3 w-3" strokeWidth={1.5} />
                          <span>未读</span>
                        </>
                      )}
                    </span>
                  )}

                  {isMe && !isDirect && (
                    <button
                      type="button"
                      onClick={() => setReadersModalMsg({ msg, readers })}
                      className={`inline-flex items-center gap-0.5 ${
                        readers.length > 0 ? 'text-[#a0c3ec]' : 'text-[#7d8187]'
                      }`}
                    >
                      {readers.length > 0 ? `${readers.length}人已读` : '未读'}
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Composer */}
      <div className="border-t border-[#212327] bg-[#0a0a0a] px-3 py-3 safe-bottom">
        <form onSubmit={handleSendText} className="flex items-center gap-2">
          <input
            ref={imageInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleFileSelected}
          />
          <input
            ref={fileInputRef}
            type="file"
            className="hidden"
            onChange={handleFileSelected}
          />

          <button
            type="button"
            aria-label="发送图片"
            disabled={sending}
            onClick={() => imageInputRef.current?.click()}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#212327] text-[#dadbdf] active:bg-[#1a1c20] disabled:opacity-40"
          >
            <ImageIcon className="h-5 w-5" strokeWidth={1.5} />
          </button>

          <button
            type="button"
            aria-label="发送文件"
            disabled={sending}
            onClick={() => fileInputRef.current?.click()}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#212327] text-[#dadbdf] active:bg-[#1a1c20] disabled:opacity-40"
          >
            <Paperclip className="h-5 w-5" strokeWidth={1.5} />
          </button>

          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={sending ? '上传中...' : '输入消息...'}
            disabled={sending}
            className="xai-input min-h-[44px] flex-1 py-2.5 text-[15px]"
          />

          <button
            type="submit"
            aria-label="发送"
            disabled={!input.trim() || sending}
            className="btn-pill-primary h-11 w-11 shrink-0 p-0"
          >
            <Send className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </form>
      </div>

      {/* Fullscreen Image Lightbox */}
      {previewUrl && (
        <div
          onClick={() => setPreviewUrl(null)}
          className="fixed inset-0 z-[80] flex items-center justify-center bg-[#0a0a0a]/95 p-4"
        >
          <button
            type="button"
            aria-label="关闭预览"
            onClick={() => setPreviewUrl(null)}
            className="btn-pill-outline absolute right-4 top-4 h-11 w-11 p-0 safe-top"
          >
            <X className="h-5 w-5" strokeWidth={1.5} />
          </button>
          <img
            src={previewUrl}
            alt="预览"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[85vh] max-w-full rounded-[8px] border border-[#212327] object-contain"
          />
        </div>
      )}

      {/* Group Readers Sheet */}
      {readersModalMsg && (
        <div
          onClick={() => setReadersModalMsg(null)}
          className="fixed inset-0 z-[70] flex items-end justify-center bg-black/70"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-t-[12px] border-t border-[#212327] bg-[#0a0a0a] px-5 pb-8 pt-5 safe-bottom"
          >
            <div className="flex items-center justify-between border-b border-[#212327] pb-3">
              <div>
                <p className="font-mono-eyebrow text-[11px] text-[#7d8187]">READ RECEIPTS</p>
                <h3 className="mt-0.5 text-[18px] text-white">
                  已读成员 ({readersModalMsg.readers.length}/{Math.max(0, members.length - 1)})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setReadersModalMsg(null)}
                className="btn-pill-outline h-9 w-9 p-0"
              >
                <X className="h-4 w-4" strokeWidth={1.5} />
              </button>
            </div>

            {readersModalMsg.readers.length === 0 ? (
              <p className="py-8 text-center text-[14px] text-[#7d8187]">暂无人已读</p>
            ) : (
              <div className="mt-3 max-h-64 divide-y divide-[#212327] overflow-y-auto">
                {readersModalMsg.readers.map((m) => (
                  <div key={m.user_id} className="flex items-center gap-3 py-3">
                    <Avatar
                      src={m.profile?.avatar_url}
                      name={m.profile?.display_name}
                      size="sm"
                      online={isOnline(m.user_id)}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14px] text-white">
                        {m.profile?.display_name || '成员'}
                      </p>
                      <p className="font-mono-meta text-[11px] text-[#7d8187]">
                        @{m.profile?.username}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Group Settings Sheet */}
      {showGroupSettings && !isDirect && (
        <GroupSettingsSheet
          conversation={conversation}
          members={members}
          friends={friends}
          onClose={() => setShowGroupSettings(false)}
          onUpdated={async () => {
            await refresh();
            await onConversationChanged();
          }}
          onLeftOrDissolved={async () => {
            setShowGroupSettings(false);
            await onConversationChanged();
            onBack();
          }}
        />
      )}
    </div>
  );
}
