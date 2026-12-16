import React, { useState } from 'react';
import { Conversation, ConversationMember, Profile } from '../types';
import { useAuth } from '../contexts/AuthContext';
import { usePresence } from '../contexts/PresenceContext';
import { useToast } from '../contexts/ToastContext';
import { supabase } from '../lib/supabase';
import { Avatar } from './Avatar';
import { Check, Crown, LogOut, Trash2, UserMinus, UserPlus, X } from 'lucide-react';

interface GroupSettingsSheetProps {
  conversation: Conversation;
  members: ConversationMember[];
  friends: Profile[];
  onClose: () => void;
  onUpdated: () => Promise<void>;
  onLeftOrDissolved: () => Promise<void>;
}

export function GroupSettingsSheet({
  conversation,
  members,
  friends,
  onClose,
  onUpdated,
  onLeftOrDissolved,
}: GroupSettingsSheetProps) {
  const { user } = useAuth();
  const { isOnline } = usePresence();
  const { pushToast } = useToast();

  const [groupName, setGroupName] = useState(conversation.name || '');
  const [savingName, setSavingName] = useState(false);
  const [inviting, setInviting] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [selectedInviteIds, setSelectedInviteIds] = useState<Set<string>>(new Set());
  const [busyId, setBusyId] = useState<string | null>(null);

  const meMember = members.find((m) => m.user_id === user?.id);
  const isOwner = meMember?.role === 'owner';
  const memberIds = new Set(members.map((m) => m.user_id));
  const invitableFriends = friends.filter((f) => !memberIds.has(f.id));

  const handleRename = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = groupName.trim();
    if (!clean || clean === conversation.name) return;
    setSavingName(true);
    try {
      const { error } = await supabase.rpc('rename_group', {
        p_conv_id: conversation.id,
        p_name: clean,
      });
      if (error) throw new Error(error.message);
      pushToast({ title: '群名称已更新' });
      await onUpdated();
    } catch (err) {
      pushToast({
        title: '修改失败',
        body: err instanceof Error ? err.message : undefined,
        tone: 'error',
      });
    } finally {
      setSavingName(false);
    }
  };

  const handleInvite = async () => {
    if (selectedInviteIds.size === 0) return;
    setInviting(true);
    try {
      const { error } = await supabase.rpc('invite_group_members', {
        p_conv_id: conversation.id,
        p_member_ids: Array.from(selectedInviteIds),
      });
      if (error) throw new Error(error.message);
      setSelectedInviteIds(new Set());
      setInviteOpen(false);
      pushToast({ title: '已邀请好友加入群聊' });
      await onUpdated();
    } catch (err) {
      pushToast({
        title: '邀请失败',
        body: err instanceof Error ? err.message : undefined,
        tone: 'error',
      });
    } finally {
      setInviting(false);
    }
  };

  const handleKick = async (target: ConversationMember) => {
    if (!window.confirm(`确定将 ${target.profile?.display_name || '该成员'} 移出群聊吗？`)) {
      return;
    }
    setBusyId(target.user_id);
    try {
      const { error } = await supabase.rpc('kick_group_member', {
        p_conv_id: conversation.id,
        p_target_user_id: target.user_id,
      });
      if (error) throw new Error(error.message);
      pushToast({ title: '已移出该成员' });
      await onUpdated();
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

  const handleLeaveOrDissolve = async () => {
    const confirmText = isOwner
      ? '你是群主，解散群聊将永久删除所有聊天记录，确定继续吗？'
      : '确定退出该群聊吗？';
    if (!window.confirm(confirmText)) return;

    setBusyId('leave');
    try {
      const { error } = await supabase.rpc('leave_or_dissolve_group', {
        p_conv_id: conversation.id,
      });
      if (error) throw new Error(error.message);
      pushToast({ title: isOwner ? '群聊已解散' : '已退出群聊' });
      await onLeftOrDissolved();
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
    <div
      onClick={onClose}
      className="fixed inset-0 z-[75] flex items-end justify-center bg-black/75 sm:items-center sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[85dvh] w-full max-w-md flex-col rounded-t-[12px] border border-[#212327] bg-[#0a0a0a] px-5 pb-6 pt-5 safe-bottom sm:rounded-[8px]"
      >
        <div className="flex items-center justify-between border-b border-[#212327] pb-4">
          <div>
            <p className="font-mono-eyebrow text-[11px] text-[#7d8187]">GROUP SETTINGS</p>
            <h2 className="mt-0.5 text-[20px] text-white">群聊管理</h2>
          </div>
          <button type="button" onClick={onClose} className="btn-pill-outline h-9 w-9 p-0">
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>

        <div className="mt-5 flex-1 space-y-6 overflow-y-auto">
          {/* Rename */}
          <form onSubmit={handleRename} className="space-y-2">
            <label className="font-mono-eyebrow block text-[11px] text-[#7d8187]">
              GROUP NAME
            </label>
            <div className="flex gap-2">
              <input
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                maxLength={60}
                className="xai-input flex-1 py-2.5 text-[14px]"
              />
              <button
                type="submit"
                disabled={savingName || !groupName.trim() || groupName.trim() === conversation.name}
                className="btn-pill-outline btn-pill-sm shrink-0"
              >
                {savingName ? '...' : '修改'}
              </button>
            </div>
          </form>

          {/* Invite section */}
          <div>
            <div className="mb-2.5 flex items-center justify-between">
              <p className="font-mono-eyebrow text-[11px] text-[#7d8187]">
                MEMBERS ({members.length})
              </p>
              <button
                type="button"
                onClick={() => setInviteOpen((v) => !v)}
                className="btn-pill-outline btn-pill-sm"
              >
                <UserPlus className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>{inviteOpen ? '收起' : '邀请好友'}</span>
              </button>
            </div>

            {inviteOpen && (
              <div className="xai-card mb-4 p-3.5">
                {invitableFriends.length === 0 ? (
                  <p className="py-2 text-center text-[13px] text-[#7d8187]">
                    所有好友都已在群里
                  </p>
                ) : (
                  <>
                    <div className="max-h-40 divide-y divide-[#212327] overflow-y-auto">
                      {invitableFriends.map((f) => {
                        const checked = selectedInviteIds.has(f.id);
                        return (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => {
                              setSelectedInviteIds((prev) => {
                                const next = new Set(prev);
                                if (next.has(f.id)) next.delete(f.id);
                                else next.add(f.id);
                                return next;
                              });
                            }}
                            className="flex w-full items-center justify-between py-2.5 text-left"
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              <Avatar src={f.avatar_url} name={f.display_name} size="sm" />
                              <span className="truncate text-[14px] text-white">
                                {f.display_name}
                              </span>
                            </div>
                            <div
                              className={`flex h-5 w-5 items-center justify-center rounded-full border ${
                                checked
                                  ? 'border-white bg-white text-[#0a0a0a]'
                                  : 'border-[#363a3f]'
                              }`}
                            >
                              {checked && <Check className="h-3.5 w-3.5" strokeWidth={2} />}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                    <button
                      type="button"
                      disabled={selectedInviteIds.size === 0 || inviting}
                      onClick={() => void handleInvite()}
                      className="btn-pill-primary mt-3 w-full"
                    >
                      {inviting ? '邀请中...' : `确认邀请 (${selectedInviteIds.size})`}
                    </button>
                  </>
                )}
              </div>
            )}

            {/* Members list */}
            <div className="divide-y divide-[#212327] rounded-[8px] border border-[#212327] bg-[#191919]">
              {members.map((m) => {
                const online = isOnline(m.user_id);
                const isMemberOwner = m.role === 'owner';
                return (
                  <div key={m.user_id} className="flex items-center justify-between gap-3 px-4 py-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <Avatar
                        src={m.profile?.avatar_url}
                        name={m.profile?.display_name}
                        size="sm"
                        online={online}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-[14px] text-white">
                            {m.profile?.display_name || '成员'}
                          </span>
                          {isMemberOwner && (
                            <span className="font-mono-meta inline-flex items-center gap-1 rounded-full border border-[#ff7a17]/40 px-1.5 py-0.5 text-[10px] text-[#ffc285]">
                              <Crown className="h-2.5 w-2.5" strokeWidth={1.5} />
                              群主
                            </span>
                          )}
                        </div>
                        <p className="font-mono-meta truncate text-[11px] text-[#7d8187]">
                          @{m.profile?.username}
                        </p>
                      </div>
                    </div>

                    {isOwner && m.user_id !== user?.id && (
                      <button
                        type="button"
                        aria-label="移出群聊"
                        disabled={busyId === m.user_id}
                        onClick={() => void handleKick(m)}
                        className="btn-pill-outline h-8 w-8 shrink-0 p-0 text-[#7d8187] hover:text-[#ff7a17]"
                      >
                        <UserMinus className="h-3.5 w-3.5" strokeWidth={1.5} />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Leave / Dissolve */}
          <button
            type="button"
            disabled={busyId === 'leave'}
            onClick={() => void handleLeaveOrDissolve()}
            className="btn-pill-outline w-full border-[#ff7a17]/50 text-[#ffc285]"
          >
            {isOwner ? (
              <>
                <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                <span>解散群聊</span>
              </>
            ) : (
              <>
                <LogOut className="h-4 w-4" strokeWidth={1.5} />
                <span>退出群聊</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
