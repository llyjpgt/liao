import React, { useState } from 'react';
import { FriendRequest, Profile } from '../types';
import { usePresence } from '../contexts/PresenceContext';
import { useToast } from '../contexts/ToastContext';
import { formatLastSeen } from '../lib/time';
import { Avatar } from './Avatar';
import { Check, MessageSquare, Search, UserMinus, UserPlus, X } from 'lucide-react';

interface ContactsViewProps {
  friends: Profile[];
  incomingRequests: FriendRequest[];
  outgoingRequests: FriendRequest[];
  loading: boolean;
  onSearchUsers: (keyword: string) => Promise<Profile[]>;
  onSendRequest: (receiverId: string) => Promise<void>;
  onAcceptRequest: (requestId: string) => Promise<void>;
  onRejectRequest: (requestId: string) => Promise<void>;
  onRemoveFriend: (friendId: string) => Promise<void>;
  onStartDirectChat: (friendId: string) => Promise<void>;
}

export function ContactsView({
  friends,
  incomingRequests,
  outgoingRequests,
  loading,
  onSearchUsers,
  onSendRequest,
  onAcceptRequest,
  onRejectRequest,
  onRemoveFriend,
  onStartDirectChat,
}: ContactsViewProps) {
  const { isOnline } = usePresence();
  const { pushToast } = useToast();
  const [keyword, setKeyword] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<Profile[] | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const friendIds = new Set(friends.map((f) => f.id));
  const outgoingIds = new Set(outgoingRequests.map((r) => r.receiver_id));
  const incomingBySender = new Map(incomingRequests.map((r) => [r.sender_id, r]));

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!keyword.trim()) {
      setSearchResults(null);
      return;
    }
    setSearching(true);
    try {
      const results = await onSearchUsers(keyword);
      setSearchResults(results);
    } catch (err) {
      pushToast({
        title: '搜索失败',
        body: err instanceof Error ? err.message : undefined,
        tone: 'error',
      });
    } finally {
      setSearching(false);
    }
  };

  const runAction = async (id: string, fn: () => Promise<void>, successTitle?: string) => {
    setBusyId(id);
    try {
      await fn();
      if (successTitle) pushToast({ title: successTitle });
    } catch (err) {
      pushToast({
        title: '操作失败',
        body: err instanceof Error ? err.message : undefined,
        tone: 'error',
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="flex h-full flex-col bg-[#0a0a0a]">
      <header className="border-b border-[#212327] px-5 pb-4 pt-5 safe-top">
        <p className="font-mono-eyebrow text-[11px] text-[#7d8187]">CONTACTS</p>
        <h1 className="mt-1 text-[28px] leading-[32px] tracking-[-0.6px] text-white">
          好友
        </h1>
      </header>

      {/* Search bar to add friends */}
      <form onSubmit={handleSearch} className="flex items-center gap-2 border-b border-[#212327] px-5 py-3">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7d8187]"
            strokeWidth={1.5}
          />
          <input
            value={keyword}
            onChange={(e) => {
              setKeyword(e.target.value);
              if (!e.target.value.trim()) setSearchResults(null);
            }}
            placeholder="搜索 @用户名 或昵称添加好友"
            className="xai-input py-2.5 pl-10 text-[14px]"
          />
        </div>
        <button type="submit" disabled={searching} className="btn-pill-outline btn-pill-sm shrink-0">
          {searching ? '...' : '搜索'}
        </button>
      </form>

      <div className="flex-1 overflow-y-auto pb-24">
        {/* Search Results */}
        {searchResults !== null && (
          <section className="border-b border-[#212327] px-5 py-4">
            <div className="mb-3 flex items-center justify-between">
              <p className="font-mono-eyebrow text-[11px] text-[#a0c3ec]">
                SEARCH RESULTS ({searchResults.length})
              </p>
              <button
                type="button"
                onClick={() => {
                  setKeyword('');
                  setSearchResults(null);
                }}
                className="font-mono-eyebrow text-[11px] text-[#7d8187] hover:text-white"
              >
                清除
              </button>
            </div>

            {searchResults.length === 0 ? (
              <p className="py-4 text-[13px] text-[#7d8187]">未找到匹配的用户。</p>
            ) : (
              <div className="space-y-2.5">
                {searchResults.map((u) => {
                  const isFriend = friendIds.has(u.id);
                  const isPendingOut = outgoingIds.has(u.id);
                  const pendingIn = incomingBySender.get(u.id);

                  return (
                    <div
                      key={u.id}
                      className="xai-card flex items-center justify-between gap-3 px-4 py-3"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <Avatar src={u.avatar_url} name={u.display_name} size="md" online={isOnline(u.id)} />
                        <div className="min-w-0">
                          <p className="truncate text-[15px] text-white">{u.display_name}</p>
                          <p className="font-mono-meta truncate text-[12px] text-[#7d8187]">
                            @{u.username}
                          </p>
                        </div>
                      </div>

                      {isFriend ? (
                        <button
                          type="button"
                          disabled={busyId === u.id}
                          onClick={() => runAction(u.id, () => onStartDirectChat(u.id))}
                          className="btn-pill-outline btn-pill-sm shrink-0"
                        >
                          私聊
                        </button>
                      ) : pendingIn ? (
                        <button
                          type="button"
                          disabled={busyId === pendingIn.id}
                          onClick={() =>
                            runAction(pendingIn.id, () => onAcceptRequest(pendingIn.id), '已同意好友申请')
                          }
                          className="btn-pill-primary btn-pill-sm shrink-0"
                        >
                          同意
                        </button>
                      ) : isPendingOut ? (
                        <span className="font-mono-eyebrow text-[11px] text-[#7d8187]">已申请</span>
                      ) : (
                        <button
                          type="button"
                          disabled={busyId === u.id}
                          onClick={() =>
                            runAction(u.id, () => onSendRequest(u.id), `已向 @${u.username} 发送申请`)
                          }
                          className="btn-pill-outline btn-pill-sm shrink-0"
                        >
                          <UserPlus className="h-3.5 w-3.5" strokeWidth={1.5} />
                          <span>添加</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* Incoming Friend Requests */}
        {incomingRequests.length > 0 && (
          <section className="border-b border-[#212327] px-5 py-4">
            <p className="font-mono-eyebrow mb-3 text-[11px] text-[#ff7a17]">
              PENDING REQUESTS ({incomingRequests.length})
            </p>
            <div className="space-y-2.5">
              {incomingRequests.map((req) => (
                <div
                  key={req.id}
                  className="xai-card flex items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar
                      src={req.sender?.avatar_url}
                      name={req.sender?.display_name}
                      size="md"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-[15px] text-white">
                        {req.sender?.display_name || '新用户'}
                      </p>
                      <p className="font-mono-meta truncate text-[12px] text-[#7d8187]">
                        @{req.sender?.username}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      aria-label="拒绝"
                      disabled={busyId === req.id}
                      onClick={() => runAction(req.id, () => onRejectRequest(req.id), '已拒绝申请')}
                      className="btn-pill-outline h-9 w-9 p-0"
                    >
                      <X className="h-4 w-4" strokeWidth={1.5} />
                    </button>
                    <button
                      type="button"
                      aria-label="同意"
                      disabled={busyId === req.id}
                      onClick={() => runAction(req.id, () => onAcceptRequest(req.id), '已成为好友')}
                      className="btn-pill-primary h-9 px-3.5"
                    >
                      <Check className="h-4 w-4" strokeWidth={1.5} />
                      <span>同意</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Friends List */}
        <section className="px-5 py-4">
          <p className="font-mono-eyebrow mb-3 text-[11px] text-[#7d8187]">
            FRIENDS ({friends.length})
          </p>

          {loading ? (
            <div className="py-12 text-center font-mono-eyebrow text-[12px] text-[#7d8187]">
              LOADING...
            </div>
          ) : friends.length === 0 ? (
            <div className="xai-card px-5 py-10 text-center">
              <p className="text-[14px] text-[#dadbdf]">还没有好友</p>
              <p className="mt-1 text-[13px] text-[#7d8187]">
                在上方输入对方的 @用户名 发起好友申请
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#212327] rounded-[8px] border border-[#212327] bg-[#191919]">
              {friends.map((friend) => {
                const online = isOnline(friend.id);
                return (
                  <div
                    key={friend.id}
                    className="flex items-center justify-between gap-3 px-4 py-3.5"
                  >
                    <button
                      type="button"
                      onClick={() => runAction(friend.id, () => onStartDirectChat(friend.id))}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left"
                    >
                      <Avatar
                        src={friend.avatar_url}
                        name={friend.display_name}
                        size="md"
                        online={online}
                      />
                      <div className="min-w-0">
                        <p className="truncate text-[15px] text-white">{friend.display_name}</p>
                        <p className="font-mono-meta truncate text-[11px] text-[#7d8187]">
                          {online ? (
                            <span className="text-[#ff7a17]">ONLINE</span>
                          ) : (
                            formatLastSeen(friend.last_seen_at)
                          )}{' '}
                          · @{friend.username}
                        </p>
                      </div>
                    </button>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        aria-label="发起私聊"
                        disabled={busyId === friend.id}
                        onClick={() => runAction(friend.id, () => onStartDirectChat(friend.id))}
                        className="btn-pill-outline h-9 w-9 p-0"
                      >
                        <MessageSquare className="h-4 w-4" strokeWidth={1.5} />
                      </button>
                      <button
                        type="button"
                        aria-label="删除好友"
                        disabled={busyId === friend.id}
                        onClick={() => {
                          if (window.confirm(`确定删除好友 ${friend.display_name} 吗？`)) {
                            void runAction(friend.id, () => onRemoveFriend(friend.id), '已删除好友');
                          }
                        }}
                        className="btn-pill-outline h-9 w-9 p-0 text-[#7d8187] hover:text-[#ff7a17]"
                      >
                        <UserMinus className="h-4 w-4" strokeWidth={1.5} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
