import React, { useRef, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { uploadAvatar } from '../lib/media';
import { isSoundEnabled, setSoundEnabled } from '../lib/sound';
import { Avatar } from './Avatar';
import { Camera, Check, Copy, LogOut, Volume2, VolumeX } from 'lucide-react';

export function ProfileView() {
  const { user, profile, updateProfile, signOut } = useAuth();
  const { pushToast } = useToast();
  const [editing, setEditing] = useState(false);
  const [displayName, setDisplayName] = useState(profile?.display_name || '');
  const [bio, setBio] = useState(profile?.bio || '');
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [soundOn, setSoundOn] = useState(isSoundEnabled());
  const fileRef = useRef<HTMLInputElement>(null);

  if (!profile || !user) return null;

  const startEdit = () => {
    setDisplayName(profile.display_name);
    setBio(profile.bio || '');
    setEditing(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) return;
    setSaving(true);
    try {
      await updateProfile({ display_name: displayName.trim(), bio: bio.trim() });
      setEditing(false);
      pushToast({ title: '个人资料已更新' });
    } catch (err) {
      pushToast({
        title: '保存失败',
        body: err instanceof Error ? err.message : undefined,
        tone: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingAvatar(true);
    try {
      const url = await uploadAvatar(user.id, file);
      await updateProfile({ avatar_url: url });
      pushToast({ title: '头像已更新' });
    } catch (err) {
      pushToast({
        title: '头像上传失败',
        body: err instanceof Error ? err.message : undefined,
        tone: 'error',
      });
    } finally {
      setUploadingAvatar(false);
    }
  };

  const copyUsername = async () => {
    try {
      await navigator.clipboard.writeText(`@${profile.username}`);
      pushToast({ title: `已复制 @${profile.username}` });
    } catch {
      pushToast({ title: `用户名：@${profile.username}` });
    }
  };

  const toggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    setSoundEnabled(next);
    pushToast({ title: next ? '已开启新消息提示音' : '已静音新消息提示音' });
  };

  return (
    <div className="flex h-full flex-col bg-[#0a0a0a]">
      <header className="border-b border-[#212327] px-5 pb-4 pt-5 safe-top">
        <p className="font-mono-eyebrow text-[11px] text-[#7d8187]">ACCOUNT</p>
        <h1 className="mt-1 text-[28px] leading-[32px] tracking-[-0.6px] text-white">
          我的
        </h1>
      </header>

      <div className="flex-1 space-y-5 overflow-y-auto px-5 py-6 pb-28">
        {/* Identity card */}
        <section className="xai-card p-6">
          <div className="flex items-center gap-4">
            <div className="relative">
              <Avatar src={profile.avatar_url} name={profile.display_name} size="xl" online />
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleAvatarChange}
              />
              <button
                type="button"
                aria-label="更换头像"
                disabled={uploadingAvatar}
                onClick={() => fileRef.current?.click()}
                className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full border border-white/25 bg-[#0a0a0a] text-white"
              >
                <Camera className="h-3.5 w-3.5" strokeWidth={1.5} />
              </button>
            </div>

            <div className="min-w-0 flex-1">
              <h2 className="truncate text-[22px] leading-[28px] tracking-[-0.4px] text-white">
                {profile.display_name}
              </h2>
              <button
                type="button"
                onClick={copyUsername}
                className="font-mono-meta mt-1 inline-flex items-center gap-1.5 text-[12px] text-[#a0c3ec]"
              >
                <span>@{profile.username}</span>
                <Copy className="h-3 w-3" strokeWidth={1.5} />
              </button>
              <p className="mt-2 truncate text-[13px] text-[#7d8187]">
                {profile.bio || '未设置个性签名'}
              </p>
            </div>
          </div>

          {editing ? (
            <form onSubmit={handleSave} className="mt-6 space-y-4 border-t border-[#212327] pt-5">
              <div>
                <label className="font-mono-eyebrow mb-1.5 block text-[11px] text-[#7d8187]">
                  DISPLAY NAME
                </label>
                <input
                  required
                  maxLength={40}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="xai-input"
                />
              </div>
              <div>
                <label className="font-mono-eyebrow mb-1.5 block text-[11px] text-[#7d8187]">
                  BIO
                </label>
                <input
                  maxLength={160}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="一句话介绍自己"
                  className="xai-input"
                />
              </div>
              <div className="flex gap-3 pt-1">
                <button type="submit" disabled={saving} className="btn-pill-primary flex-1">
                  <Check className="h-4 w-4" strokeWidth={1.5} />
                  <span>{saving ? '保存中...' : '保存'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="btn-pill-outline flex-1"
                >
                  取消
                </button>
              </div>
            </form>
          ) : (
            <div className="mt-5 flex justify-end border-t border-[#212327] pt-4">
              <button type="button" onClick={startEdit} className="btn-pill-outline btn-pill-sm">
                编辑资料
              </button>
            </div>
          )}
        </section>

        {/* Preferences */}
        <section className="xai-card divide-y divide-[#212327]">
          <div className="flex items-center justify-between px-5 py-4">
            <div className="flex items-center gap-3">
              {soundOn ? (
                <Volume2 className="h-4 w-4 text-[#dadbdf]" strokeWidth={1.5} />
              ) : (
                <VolumeX className="h-4 w-4 text-[#7d8187]" strokeWidth={1.5} />
              )}
              <div>
                <p className="text-[14px] text-white">新消息提示音</p>
                <p className="text-[12px] text-[#7d8187]">前台收到新消息时播放轻提示音</p>
              </div>
            </div>
            <button type="button" onClick={toggleSound} className="btn-pill-outline btn-pill-sm">
              {soundOn ? '已开启' : '已静音'}
            </button>
          </div>

          <div className="flex items-center justify-between px-5 py-4">
            <div>
              <p className="text-[14px] text-white">登录邮箱</p>
              <p className="font-mono-meta mt-0.5 text-[12px] text-[#7d8187]">{user.email}</p>
            </div>
            <span className="font-mono-eyebrow text-[11px] text-[#ff7a17]">ONLINE</span>
          </div>
        </section>

        <button
          type="button"
          onClick={() => void signOut()}
          className="btn-pill-outline w-full border-[#ff7a17]/40 text-[#ffc285]"
        >
          <LogOut className="h-4 w-4" strokeWidth={1.5} />
          <span>退出登录</span>
        </button>

        <p className="font-mono-eyebrow pt-4 text-center text-[11px] text-[#7d8187]">
          LIAO V2.0 // XAI DARK SPEC
        </p>
      </div>
    </div>
  );
}
