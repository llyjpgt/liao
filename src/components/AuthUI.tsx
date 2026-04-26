import React, { useState } from 'react';
import { useAuth } from '../lib/AuthContext';
import { useLanguage } from '../lib/LanguageContext';
import { motion, AnimatePresence } from 'motion/react';
import { MessageSquare, Compass, Mail, Lock, User, LogIn, UserPlus, Fingerprint } from 'lucide-react';

export function AuthUI() {
  const { signInWithGoogle, signInAsGuest, registerWithEmail, loginWithEmail, signingIn } = useAuth();
  const { t } = useLanguage();
  const [mode, setMode] = useState<'welcome' | 'email-login' | 'email-register'>('welcome');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState('');

  const handleEmailAction = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      if (mode === 'email-login') {
        await loginWithEmail(email, password);
      } else {
        await registerWithEmail(email, password, name);
      }
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <div className="h-screen w-screen flex flex-col items-center justify-center bg-[#F3F4F9] p-6 text-center font-sans overflow-hidden">
      <div className="max-w-md w-full relative">
        <AnimatePresence mode="wait">
          {mode === 'welcome' && (
            <motion.div
              key="welcome"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9, y: -20 }}
              className="w-full"
            >
              <div className="w-24 h-24 bg-[#D9E2FF] rounded-[2rem] flex items-center justify-center mx-auto mb-8 border-2 border-[#3F5AA9] shadow-sm">
                <MessageSquare className="w-12 h-12 text-[#3F5AA9]" />
              </div>
              <h1 className="text-4xl font-sans font-bold tracking-tight text-[#1A1C1E] mb-4">
                {t('appName')}
              </h1>
              <p className="text-slate-600 mb-12 text-lg">
                {t('tagline')}
              </p>
              
              <div className="space-y-4">
                <button
                  onClick={signInWithGoogle}
                  disabled={signingIn}
                  className="w-full py-4 px-6 bg-[#3F5AA9] text-white rounded-2xl font-bold text-lg shadow-xl shadow-blue-100 hover:bg-[#2F478A] transition-all flex items-center justify-center gap-3 active:scale-95 disabled:opacity-50"
                >
                  <Compass className="w-6 h-6" />
                  Google {t('login')}
                </button>

                <div className="grid grid-cols-2 gap-4">
                  <button
                    onClick={() => setMode('email-login')}
                    className="py-4 bg-white text-[#1A1C1E] border border-[#E1E2EC] rounded-2xl font-bold flex items-center justify-center gap-2 hover:bg-slate-50 transition-all active:scale-95"
                  >
                    <Mail className="w-5 h-5" />
                    {t('email')}
                  </button>
                  <button
                    onClick={signInAsGuest}
                    disabled={signingIn}
                    className="py-4 bg-white text-[#1A1C1E] border border-[#E1E2EC] rounded-2xl font-bold flex items-center justify-center gap-2 hover:bg-slate-50 transition-all active:scale-95 disabled:opacity-50"
                  >
                    <Fingerprint className="w-5 h-5" />
                    {t('anonymous')}
                  </button>
                </div>
              </div>
            </motion.div>
          )}

          {(mode === 'email-login' || mode === 'email-register') && (
            <motion.div
              key="email-auth"
              initial={{ opacity: 0, x: 50 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -50 }}
              className="w-full bg-white rounded-[2.5rem] p-8 border border-[#E1E2EC] shadow-sm"
            >
              <h2 className="text-2xl font-bold text-[#1A1C1E] mb-6">
                {mode === 'email-login' ? t('login') : t('register')}
              </h2>
              
              <form onSubmit={handleEmailAction} className="space-y-4 text-left">
                {mode === 'email-register' && (
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-widest text-slate-400 mb-2">{t('nickName')}</label>
                    <div className="relative">
                      <User className="absolute left-4 top-3.5 w-5 h-5 text-slate-400" />
                      <input 
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className="w-full bg-[#F1F3F9] border-none rounded-xl py-3.5 pl-12 pr-4 focus:ring-2 focus:ring-[#3F5AA9] outline-none"
                        placeholder="John Doe"
                      />
                    </div>
                  </div>
                )}
                
                <div>
                  <label className="block text-xs font-bold uppercase tracking-widest text-slate-400 mb-2">{t('email')}</label>
                  <div className="relative">
                    <Mail className="absolute left-4 top-3.5 w-5 h-5 text-slate-400" />
                    <input 
                      required
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full bg-[#F1F3F9] border-none rounded-xl py-3.5 pl-12 pr-4 focus:ring-2 focus:ring-[#3F5AA9] outline-none"
                      placeholder="hello@example.com"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-widest text-slate-400 mb-2">{t('password')}</label>
                  <div className="relative">
                    <Lock className="absolute left-4 top-3.5 w-5 h-5 text-slate-400" />
                    <input 
                      required
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full bg-[#F1F3F9] border-none rounded-xl py-3.5 pl-12 pr-4 focus:ring-2 focus:ring-[#3F5AA9] outline-none"
                      placeholder="••••••••"
                    />
                  </div>
                </div>

                {error && <p className="text-[#BA1B1B] text-xs font-bold">{error}</p>}

                <button
                  type="submit"
                  disabled={signingIn}
                  className="w-full py-4 bg-[#3F5AA9] text-white rounded-2xl font-bold flex items-center justify-center gap-2 shadow-lg shadow-blue-100 hover:bg-[#2F478A] transition-all disabled:opacity-50"
                >
                  {mode === 'email-login' ? <LogIn className="w-5 h-5" /> : <UserPlus className="w-5 h-5" />}
                  {mode === 'email-login' ? t('login') : t('register')}
                </button>
              </form>

              <div className="mt-6 pt-6 border-t border-slate-100 flex flex-col items-center gap-3">
                <button 
                  onClick={() => setMode(mode === 'email-login' ? 'email-register' : 'email-login')}
                  className="text-sm font-bold text-[#3F5AA9] hover:underline"
                >
                  {mode === 'email-login' ? 'Create new account' : 'Already have an account?'}
                </button>
                <button 
                  onClick={() => setMode('welcome')}
                  className="text-xs font-bold text-slate-400 uppercase tracking-widest"
                >
                  Back
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
