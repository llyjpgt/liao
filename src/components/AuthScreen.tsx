import React, { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { ArrowRight } from 'lucide-react';

export function AuthScreen() {
  const { signIn, signUp } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setSubmitting(true);

    try {
      if (mode === 'login') {
        await signIn(email, password);
      } else {
        const res = await signUp({ email, password, username, displayName });
        if (res.needsEmailConfirmation) {
          setInfo('注册成功，请前往邮箱点击验证链接后再登录。');
          setMode('login');
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '操作失败，请重试');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-dvh w-full flex-col justify-between bg-[#0a0a0a] px-6 py-10 safe-top safe-bottom">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center">
        <p className="font-mono-eyebrow text-[12px] text-[#7d8187]">
          REALTIME MESSAGING // V2
        </p>
        <h1 className="mt-3 text-[52px] leading-[54px] tracking-[-1.8px] text-white">
          Liao
        </h1>
        <p className="mt-3 text-[15px] leading-[24px] text-[#7d8187]">
          {mode === 'login' ? '使用邮箱账号登录，继续实时对话。' : '创建账号并设置你的唯一用户名。'}
        </p>

        <form onSubmit={handleSubmit} className="xai-card mt-8 space-y-5 p-6">
          {mode === 'register' && (
            <>
              <div>
                <label className="font-mono-eyebrow mb-2 block text-[11px] text-[#7d8187]">
                  USERNAME (UNIQUE)
                </label>
                <div className="relative">
                  <span className="font-mono-meta pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[14px] text-[#7d8187]">
                    @
                  </span>
                  <input
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
                    placeholder="zhangsan"
                    minLength={3}
                    maxLength={20}
                    autoCapitalize="none"
                    autoCorrect="off"
                    className="xai-input pl-8 font-mono-meta"
                  />
                </div>
              </div>

              <div>
                <label className="font-mono-eyebrow mb-2 block text-[11px] text-[#7d8187]">
                  DISPLAY NAME
                </label>
                <input
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="张三"
                  maxLength={40}
                  className="xai-input"
                />
              </div>
            </>
          )}

          <div>
            <label className="font-mono-eyebrow mb-2 block text-[11px] text-[#7d8187]">
              EMAIL
            </label>
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              autoCapitalize="none"
              autoComplete="email"
              className="xai-input"
            />
          </div>

          <div>
            <label className="font-mono-eyebrow mb-2 block text-[11px] text-[#7d8187]">
              PASSWORD
            </label>
            <input
              required
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="至少 6 位密码"
              minLength={6}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              className="xai-input"
            />
          </div>

          {error && (
            <div className="rounded-[8px] border border-[#ff7a17]/50 bg-[#1a1c20] px-3.5 py-2.5 text-[13px] text-[#ffc285]">
              {error}
            </div>
          )}

          {info && (
            <div className="rounded-[8px] border border-[#a0c3ec]/50 bg-[#1a1c20] px-3.5 py-2.5 text-[13px] text-[#a0c3ec]">
              {info}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="btn-pill-primary mt-2 w-full"
          >
            <span>{submitting ? '处理中...' : mode === 'login' ? '登录' : '创建账号'}</span>
            <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </form>

        <div className="mt-6 flex items-center justify-between">
          <span className="text-[13px] text-[#7d8187]">
            {mode === 'login' ? '还没有账号？' : '已有账号？'}
          </span>
          <button
            type="button"
            onClick={() => {
              setMode(mode === 'login' ? 'register' : 'login');
              setError('');
              setInfo('');
            }}
            className="btn-pill-outline btn-pill-sm"
          >
            {mode === 'login' ? '注册新账号' : '返回登录'}
          </button>
        </div>
      </div>

      <p className="font-mono-eyebrow mt-8 text-center text-[11px] text-[#7d8187]">
        END-TO-END RLS PROTECTED // SUPABASE
      </p>
    </div>
  );
}
