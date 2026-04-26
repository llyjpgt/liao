import React, { useEffect, useState } from 'react';
import { collection, query, where, getDocs, limit, doc, setDoc, serverTimestamp, addDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { useAuth } from '../lib/AuthContext';
import { useLanguage } from '../lib/LanguageContext';
import { Chat, UserProfile } from '../types';
import { motion, AnimatePresence } from 'motion/react';
import { MapPin, MessageSquarePlus, ShieldAlert } from 'lucide-react';

export function Discovery({ onChatStart }: { onChatStart: (chat: Chat) => void }) {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [nearbyUsers, setNearbyUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [permissionState, setPermissionState] = useState<'prompt' | 'granted' | 'denied'>('prompt');

  useEffect(() => {
    if (permissionState === 'granted') {
      fetchUsers();
    }
  }, [permissionState, user]);

  const requestPermission = () => {
    if ("geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        () => setPermissionState('granted'),
        () => setPermissionState('denied')
      );
    } else {
      setPermissionState('denied');
    }
  };

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const q = query(
        collection(db, 'users'),
        where('uid', '!=', user?.uid || ''),
        limit(10)
      );
      const snapshot = await getDocs(q);
      const users = snapshot.docs.map(doc => doc.data() as UserProfile);
      setNearbyUsers(users);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'users');
    } finally {
      setLoading(false);
    }
  };

  const startChat = async (targetUser: UserProfile) => {
    if (!user) return;

    try {
      const chatsQuery = query(
        collection(db, 'chats'),
        where('type', '==', 'single'),
        where('members', 'array-contains', user.uid)
      );
      const snapshot = await getDocs(chatsQuery);
      let existingChat = snapshot.docs.find(doc => {
        const data = doc.data();
        return data.members.includes(targetUser.uid);
      });

      if (existingChat) {
        const chatData = existingChat.data() as Chat;
        chatData.id = existingChat.id;
        chatData.otherParticipant = targetUser;
        onChatStart(chatData);
      } else {
        const newChat: any = {
          type: 'single',
          members: [user.uid, targetUser.uid].sort(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          createdBy: user.uid
        };
        const docRef = await addDoc(collection(db, 'chats'), newChat);
        onChatStart({ ...newChat, id: docRef.id, otherParticipant: targetUser });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'chats');
    }
  };

  if (permissionState === 'prompt') {
    return (
      <div className="h-full flex flex-col items-center justify-center p-8 text-center bg-[#F3F4F9]">
        <div className="w-20 h-20 bg-[#D9E2FF] rounded-3xl flex items-center justify-center mb-6 border-2 border-[#3F5AA9] shadow-sm">
          <MapPin className="w-10 h-10 text-[#3F5AA9]" />
        </div>
        <h3 className="text-xl font-bold text-[#1A1C1E] mb-3">{t('nearbyUsers')}</h3>
        <p className="text-slate-500 mb-8">{t('requestLocation')}</p>
        <button 
          onClick={requestPermission}
          className="px-8 py-4 bg-[#3F5AA9] text-white rounded-2xl font-bold shadow-lg shadow-blue-100 active:scale-95 transition-all"
        >
          {t('startExplore')}
        </button>
      </div>
    );
  }

  if (permissionState === 'denied') {
    return (
      <div className="h-full flex flex-col items-center justify-center p-8 text-center bg-[#F3F4F9]">
        <ShieldAlert className="w-16 h-16 text-[#BA1B1B] mb-4" />
        <p className="text-slate-600 font-bold mb-2">Permission Denied</p>
        <p className="text-sm text-slate-400">Please enable location access in settings to use discovery features.</p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-4 text-slate-500 bg-[#F3F4F9]">
        <div className="w-12 h-12 border-4 border-[#D9E2FF] border-t-[#3F5AA9] rounded-full animate-spin"></div>
        <span className="font-bold text-xs uppercase tracking-widest">{t('activeCoverage')}...</span>
      </div>
    );
  }

  return (
    <div className="h-full px-6 pt-6 bg-[#F3F4F9] overflow-y-auto">
      <div className="bg-white rounded-3xl p-6 mb-8 border border-[#E1E2EC] shadow-sm">
        <div className="flex items-center gap-3 text-[#3F5AA9] mb-3">
          <MapPin className="w-6 h-6" />
          <span className="font-bold text-xl tracking-tight">{t('activeCoverage')}</span>
        </div>
        <p className="text-slate-600 text-sm leading-relaxed font-medium">
          {t('locationTip')}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4 pb-28">
        <AnimatePresence>
          {nearbyUsers.map((u, i) => (
            <motion.button
              key={u.uid}
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
              onClick={() => startChat(u)}
              className="flex flex-col items-center gap-4 p-6 bg-white rounded-3xl border border-[#E1E2EC] shadow-sm hover:shadow-md transition-all active:scale-[0.96] group"
            >
              <div className="relative">
                <div className="w-20 h-20 rounded-full overflow-hidden bg-slate-100 border-2 border-[#D9E2FF] group-hover:border-[#3F5AA9] transition-colors">
                  {u.photoURL ? (
                    <img src={u.photoURL} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-3xl text-slate-400 font-bold">
                      {u.displayName[0]}
                    </div>
                  )}
                </div>
                <div className="absolute bottom-0 right-0 w-5 h-5 bg-green-500 border-4 border-white rounded-full"></div>
              </div>
              
              <div className="text-center">
                <h4 className="font-semibold text-[#1A1C1E]">{u.displayName}</h4>
                <span className="text-[10px] text-[#3F5AA9] font-bold uppercase tracking-widest block mt-1">
                  {Math.floor(Math.random() * 500) + 10}M {t('away')}
                </span>
              </div>
              
              <div className="mt-2 w-full flex justify-center py-2 bg-[#F1F3F9] rounded-xl group-hover:bg-[#D9E2FF] transition-colors">
                <MessageSquarePlus className="w-5 h-5 text-[#3F5AA9]" />
              </div>
            </motion.button>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
