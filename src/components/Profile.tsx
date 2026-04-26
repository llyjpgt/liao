import React, { useState } from 'react';
import { useAuth } from '../lib/AuthContext';
import { useLanguage } from '../lib/LanguageContext';
import { LogOut, User, Bell, Shield, Info, ChevronRight, MapPin, Edit3, Globe, Save, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export function Profile() {
  const { profile, signOut, updateUserProfile } = useAuth();
  const { lang, setLang, t } = useLanguage();
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState(profile?.displayName || '');
  const [editPhoto, setEditPhoto] = useState(profile?.photoURL || '');

  if (!profile) return null;

  const handleSave = async () => {
    await updateUserProfile({ displayName: editName, photoURL: editPhoto });
    setIsEditing(false);
  };

  return (
    <div className="h-full overflow-y-auto px-6 pt-8 pb-24 bg-[#F3F4F9]">
      <AnimatePresence mode="wait">
        {isEditing ? (
          <motion.div 
            key="editing"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="bg-white rounded-[2rem] p-8 mb-8 border border-[#E1E2EC] shadow-sm"
          >
            <h3 className="text-xl font-bold mb-6 text-[#1A1C1E]">{t('editProfile')}</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-widest text-slate-400 mb-2">{t('nickName')}</label>
                <input 
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full bg-[#F1F3F9] border-none rounded-xl py-3 px-4 focus:ring-2 focus:ring-[#3F5AA9] outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-widest text-slate-400 mb-2">{t('avatar')} URL</label>
                <input 
                  value={editPhoto}
                  onChange={(e) => setEditPhoto(e.target.value)}
                  className="w-full bg-[#F1F3F9] border-none rounded-xl py-3 px-4 focus:ring-2 focus:ring-[#3F5AA9] outline-none"
                  placeholder="https://..."
                />
              </div>
              <div className="flex gap-4 pt-4">
                <button 
                  onClick={handleSave}
                  className="flex-1 py-3 bg-[#3F5AA9] text-white rounded-xl font-bold flex items-center justify-center gap-2"
                >
                  <Save className="w-4 h-4" />
                  {t('save')}
                </button>
                <button 
                  onClick={() => setIsEditing(false)}
                  className="flex-1 py-3 bg-slate-100 text-slate-600 rounded-xl font-bold flex items-center justify-center gap-2"
                >
                  <X className="w-4 h-4" />
                  {t('cancel')}
                </button>
              </div>
            </div>
          </motion.div>
        ) : (
          <motion.div 
            key="display"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="flex flex-col items-center bg-white rounded-[2rem] p-10 mb-8 border border-[#E1E2EC] shadow-sm relative overflow-hidden"
          >
            <div className="absolute top-0 left-0 w-full h-2 bg-[#3F5AA9]"></div>
            <button 
              onClick={() => setIsEditing(true)}
              className="absolute top-4 right-4 p-2 bg-[#F1F3F9] text-[#3F5AA9] rounded-xl"
            >
              <Edit3 className="w-5 h-5" />
            </button>
            <div className="w-28 h-28 rounded-2xl bg-[#D9E2FF] overflow-hidden mb-6 border-4 border-white shadow-lg">
              {profile.photoURL ? (
                <img src={profile.photoURL} alt="" className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-5xl text-[#3F5AA9] font-bold">
                  {profile.displayName[0]}
                </div>
              )}
            </div>
            <h2 className="text-3xl font-bold text-[#1A1C1E] mb-2 tracking-tight">{profile.displayName}</h2>
            <p className="text-slate-500 text-sm mb-6 flex items-center gap-2">
               <span className="w-2 h-2 rounded-full bg-green-500"></span>
               {profile.email}
            </p>
            
            <div className="flex gap-3">
              <span className="px-6 py-2 bg-[#F1F3F9] border border-[#E1E2EC] rounded-xl text-[10px] font-bold uppercase tracking-widest text-[#3F5AA9] flex items-center gap-2">
                 {t('verified')}
              </span>
              <span className="px-6 py-2 bg-[#F1F3F9] border border-[#E1E2EC] rounded-xl text-[10px] font-bold uppercase tracking-widest text-[#3F5AA9] flex items-center gap-2">
                <MapPin className="w-3.5 h-3.5" />
                {t('nearby')}
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="space-y-6">
        <section className="bg-white rounded-[2rem] p-3 border border-[#E1E2EC] shadow-sm">
          <button 
            onClick={() => setLang(lang === 'zh' ? 'en' : 'zh')}
            className="w-full flex items-center justify-between p-4 rounded-2xl hover:bg-slate-50 transition-all group"
          >
            <div className="flex items-center gap-4">
              <div className="p-2.5 rounded-xl bg-[#F1F3F9] text-[#3F5AA9] group-hover:bg-[#D9E2FF] transition-colors">
                <Globe className="w-5 h-5" />
              </div>
              <span className="font-semibold text-[#1A1C1E] text-sm">{t('switchLang')}</span>
            </div>
            <span className="text-xs font-bold text-[#3F5AA9] uppercase tracking-widest">{lang === 'zh' ? 'English' : '中文'}</span>
          </button>
          <SettingItem icon={<User className="w-5 h-5" />} label={t('nickName')} />
          <SettingItem icon={<Bell className="w-5 h-5" />} label={t('chats')} />
        </section>

        <section className="bg-white rounded-[2rem] p-3 border border-[#E1E2EC] shadow-sm">
          <SettingItem icon={<Shield className="w-5 h-5" />} label={t('verified')} />
          <SettingItem icon={<Info className="w-5 h-5" />} label={t('me')} />
        </section>

        <motion.button
          whileTap={{ scale: 0.98 }}
          onClick={signOut}
          className="w-full flex items-center justify-center gap-3 p-5 rounded-2xl bg-[#E1E2EC] text-[#BA1B1B] font-bold uppercase tracking-widest text-xs border border-transparent transition-all hover:bg-[#BA1B1B10] hover:border-[#BA1B1B20]"
        >
          <LogOut className="w-5 h-5" />
          {t('signOut')}
        </motion.button>
      </div>
      
      <p className="text-center text-slate-400 text-[10px] uppercase font-bold tracking-[0.2em] mt-16 pb-8 opacity-60">
        Nearby Chat Engine v1.0.5
      </p>
    </div>
  );
}

function SettingItem({ icon, label }: { icon: React.ReactNode, label: string }) {
  return (
    <button className="w-full flex items-center justify-between p-4 rounded-2xl hover:bg-slate-50 transition-all group">
      <div className="flex items-center gap-4">
        <div className="p-2.5 rounded-xl bg-[#F1F3F9] text-[#3F5AA9] group-hover:bg-[#D9E2FF] transition-colors">
          {icon}
        </div>
        <span className="font-semibold text-[#1A1C1E] text-sm">{label}</span>
      </div>
      <ChevronRight className="w-5 h-5 text-slate-300 group-hover:text-[#3F5AA9] group-hover:translate-x-1 transition-all" />
    </button>
  );
}
