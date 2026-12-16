import React, { useState } from 'react';
import { Profile } from '../types';
import { useToast } from '../contexts/ToastContext';
import { Avatar } from './Avatar';
import { Check, X } from 'lucide-react';

interface GroupCreateModalProps {
  friends: Profile[];
  onClose: () => void;
  onCreate: (name: string, memberIds: string[]) => Promise<void>;
}

export function GroupCreateModal({ friends, onClose, onCreate }: GroupCreateModalProps) {
  const { pushToast } = useToast();
  const [name, setName] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [creating, setCreating] = useState(false);

  const toggle = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setCreating(true);
    try {
      await onCreate(name.trim(), Array.from(selected));
      onClose();
    } catch (err) {
      pushToast({
        title: '建群失败',
        body: err instanceof Error ? err.message : undefined,
        tone: 'error',
      });
    } finally {
      setCreating(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[70] flex items-end justify-center bg-black/75 sm:items-center sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-t-[12px] border border-[#212327] bg-[#0a0a0a] px-5 pb-6 pt-5 safe-bottom sm:rounded-[8px]"
      >
        <div className="flex items-center justify-between border-b border-[#212327] pb-4">
          <div>
            <p className="font-mono-eyebrow text-[11px] text-[#7d8187]">NEW GROUP</p>
            <h2 className="mt-0.5 text-[20px] text-white">创建群聊</h2>
          </div>
          <button type="button" onClick={onClose} className="btn-pill-outline h-9 w-9 p-0">
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          <div>
            <label className="font-mono-eyebrow mb-2 block text-[11px] text-[#7d8187]">
              GROUP NAME
            </label>
            <input
              required
              maxLength={60}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="输入群聊名称"
              className="xai-input"
            />
          </div>

          <div>
            <p className="font-mono-eyebrow mb-2 text-[11px] text-[#7d8187]">
              SELECT FRIENDS ({selected.size})
            </p>
            {friends.length === 0 ? (
              <p className="xai-card px-4 py-6 text-center text-[13px] text-[#7d8187]">
                暂无好友可邀请，仍可先建群稍后再拉人
              </p>
            ) : (
              <div className="max-h-56 divide-y divide-[#212327] overflow-y-auto rounded-[8px] border border-[#212327] bg-[#191919]">
                {friends.map((friend) => {
                  const checked = selected.has(friend.id);
                  return (
                    <button
                      key={friend.id}
                      type="button"
                      onClick={() => toggle(friend.id)}
                      className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left active:bg-[#1a1c20]"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <Avatar src={friend.avatar_url} name={friend.display_name} size="sm" />
                        <div className="min-w-0">
                          <p className="truncate text-[14px] text-white">{friend.display_name}</p>
                          <p className="font-mono-meta truncate text-[11px] text-[#7d8187]">
                            @{friend.username}
                          </p>
                        </div>
                      </div>
                      <div
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                          checked
                            ? 'border-white bg-white text-[#0a0a0a]'
                            : 'border-[#363a3f] bg-transparent'
                        }`}
                      >
                        {checked && <Check className="h-3.5 w-3.5" strokeWidth={2} />}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={!name.trim() || creating}
            className="btn-pill-primary w-full"
          >
            {creating ? '创建中...' : `创建群聊 (${selected.size + 1}人)`}
          </button>
        </form>
      </div>
    </div>
  );
}
