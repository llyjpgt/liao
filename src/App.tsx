import React, { useState } from 'react';
import { AuthProvider, useAuth } from './lib/AuthContext';
import { useLanguage, LanguageProvider } from './lib/LanguageContext';
import { ChatList } from './components/ChatList';
import { ChatRoom } from './components/ChatRoom';
import { Discovery } from './components/Discovery';
import { Profile } from './components/Profile';
import { AuthUI } from './components/AuthUI';
import { Chat } from './types';
import { MessageSquare, Compass, User, Search } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

function Navigation({ activeTab, setActiveTab }: { activeTab: string, setActiveTab: (t: string) => void }) {
  const { t } = useLanguage();
  return (
    <div className="absolute bottom-6 left-1/2 -translate-x-1/2 w-[calc(100%-48px)] max-w-sm h-18 bg-white/80 backdrop-blur-xl border border-[#E1E2EC] rounded-[2rem] flex items-center justify-around px-4 shadow-xl shadow-slate-200/50 z-50">
      <NavButton active={activeTab === 'chats'} onClick={() => setActiveTab('chats')} icon={<MessageSquare className="w-6 h-6" />} label={t('chats')} />
      <NavButton active={activeTab === 'discovery'} onClick={() => setActiveTab('discovery')} icon={<Compass className="w-6 h-6" />} label={t('discovery')} />
      <NavButton active={activeTab === 'profile'} onClick={() => setActiveTab('profile')} icon={<User className="w-6 h-6" />} label={t('me')} />
    </div>
  );
}

function NavButton({ active, onClick, icon, label }: { active: boolean, onClick: () => void, icon: React.ReactNode, label: string }) {
  return (
    <button 
      onClick={onClick}
      className={`relative flex flex-col items-center justify-center gap-1 w-16 h-full transition-all ${active ? 'text-[#3F5AA9]' : 'text-slate-400'}`}
    >
      {active && (
        <motion.div 
          layoutId="nav-pill"
          className="absolute -top-1 w-8 h-1 bg-[#3F5AA9] rounded-full"
        />
      )}
      <div className={`p-1.5 rounded-xl transition-colors ${active ? 'bg-[#D9E2FF]/50' : 'hover:bg-slate-100/50'}`}>
        {icon}
      </div>
      <span className="text-[10px] font-bold uppercase tracking-widest">{label}</span>
    </button>
  );
}

function AppContent() {
  const { user, loading } = useAuth();
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState('discovery');
  const [activeChat, setActiveChat] = useState<Chat | null>(null);

  if (loading) {
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center bg-[#F3F4F9] gap-4">
        <motion.div
           animate={{ scale: [1, 1.1, 1], rotate: [0, 90, 180, 270, 360] }}
           transition={{ repeat: Infinity, duration: 2, ease: "linear" }}
           className="w-16 h-16 rounded-2xl bg-[#3F5AA9] flex items-center justify-center shadow-lg shadow-blue-200"
        >
           <MessageSquare className="text-white w-8 h-8" />
        </motion.div>
        <div className="font-bold text-[#3F5AA9] uppercase tracking-[0.3em] text-xs">Nearby Loading</div>
      </div>
    );
  }

  if (!user) {
    return <AuthUI />;
  }

  return (
    <div className="h-screen w-screen bg-[#E5E7EB] flex items-center justify-center font-sans overflow-hidden">
      {/* Mobile-centric container */}
      <div className="relative w-full h-full max-w-md bg-white shadow-2xl md:rounded-[3rem] md:h-[92vh] md:m-4 overflow-hidden border-[#E1E2EC] md:border">
        
        {/* Dynamic Header */}
        <header className="px-8 py-6 border-b border-[#F1F3F9] flex items-center justify-between bg-white/80 backdrop-blur-md sticky top-0 z-40">
          <div>
            <h1 className="text-2xl font-bold text-[#1A1C1E] tracking-tight">
              {activeTab === 'chats' ? t('chats') : activeTab === 'discovery' ? t('discovery') : t('me')}
            </h1>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">
              {activeTab === 'discovery' ? 'Scanning Proximity' : 'Connected'}
            </p>
          </div>
          <motion.button 
            whileTap={{ scale: 0.9 }}
            className="p-3 bg-[#F1F3F9] text-[#3F5AA9] rounded-2xl"
          >
            <Search className="w-5 h-5" />
          </motion.button>
        </header>

        <main className="h-[calc(100%-80px)] relative">
          <AnimatePresence mode="wait">
            {activeTab === 'chats' && (
              <motion.div key="chats" initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.98 }} className="h-full">
                <ChatList onChatSelect={setActiveChat} />
              </motion.div>
            )}
            {activeTab === 'discovery' && (
              <motion.div key="discovery" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 20 }} className="h-full">
                <Discovery onChatStart={(chat) => { setActiveChat(chat); setActiveTab('chats'); }} />
              </motion.div>
            )}
            {activeTab === 'profile' && (
              <motion.div key="profile" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }} className="h-full">
                <Profile />
              </motion.div>
            )}
          </AnimatePresence>
        </main>

        <Navigation activeTab={activeTab} setActiveTab={setActiveTab} />

        <AnimatePresence>
          {activeChat && (
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="absolute inset-0 z-[60] bg-white"
            >
              <ChatRoom chat={activeChat} onClose={() => setActiveChat(null)} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <LanguageProvider>
        <AppContent />
      </LanguageProvider>
    </AuthProvider>
  );
}
