import React, { useEffect, useState, useRef } from 'react';
import { collection, query, orderBy, onSnapshot, addDoc, serverTimestamp, doc, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { useAuth } from '../lib/AuthContext';
import { useLanguage } from '../lib/LanguageContext';
import { Chat, Message } from '../types';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronLeft, Send, Image as ImageIcon, Smile, MoreVertical } from 'lucide-react';
import { formatDate } from '../lib/utils';

export function ChatRoom({ chat, onClose }: { chat: Chat, onClose: () => void }) {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const q = query(
      collection(db, 'chats', chat.id, 'messages'),
      orderBy('createdAt', 'asc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      setMessages(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Message)));
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, `chats/${chat.id}/messages`);
    });

    return () => unsubscribe();
  }, [chat.id]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages]);

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || !user) return;

    const text = input;
    setInput('');

    try {
      const messageData = {
        chatId: chat.id,
        senderId: user.uid,
        senderName: user.displayName || 'Anonymous',
        senderPhoto: user.photoURL || null,
        text,
        type: 'text',
        createdAt: serverTimestamp()
      };

      await addDoc(collection(db, 'chats', chat.id, 'messages'), messageData);
      
      await updateDoc(doc(db, 'chats', chat.id), {
        lastMessage: {
          text,
          senderId: user.uid,
          createdAt: serverTimestamp()
        },
        updatedAt: serverTimestamp()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `chats/${chat.id}/messages`);
    }
  };

  const handleFileClick = () => {
    const confirmed = window.confirm(t('requestFile'));
    if (confirmed && fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  return (
    <motion.div
      initial={{ x: '100%' }}
      animate={{ x: 0 }}
      exit={{ x: '100%' }}
      transition={{ type: 'spring', damping: 25, stiffness: 200 }}
      className="absolute inset-0 bg-white flex flex-col z-[60] font-sans"
    >
      {/* Header */}
      <header className="h-20 px-6 flex items-center justify-between border-b border-[#F1F3F9] bg-white z-10 shadow-sm">
        <div className="flex items-center gap-4">
          <button onClick={onClose} className="p-2 rounded-xl hover:bg-slate-50 transition-colors">
            <ChevronLeft className="w-6 h-6 text-[#1A1C1E]" />
          </button>
          <div className="flex items-center gap-3">
             <div className="relative">
                <div className="w-11 h-11 rounded-2xl bg-[#D9E2FF] overflow-hidden border-2 border-white shadow-sm">
                   {chat.otherParticipant?.photoURL ? (
                     <img src={chat.otherParticipant.photoURL} alt="" className="w-full h-full object-cover" />
                   ) : (
                     <div className="w-full h-full flex items-center justify-center text-[#3F5AA9] font-bold text-lg">
                       {chat.otherParticipant?.displayName?.[0] || 'G'}
                     </div>
                   )}
                </div>
                <div className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 bg-green-500 border-2 border-white rounded-full"></div>
             </div>
             <div>
               <h3 className="font-bold text-[#1A1C1E] leading-tight">
                 {chat.type === 'single' ? chat.otherParticipant?.displayName : chat.name}
               </h3>
               <div className="flex items-center gap-1.5 mt-0.5">
                 <span className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">{t('online')}</span>
               </div>
             </div>
          </div>
        </div>
        <button className="p-2 text-slate-400">
           <MoreVertical className="w-5 h-5" />
        </button>
      </header>

      {/* Messages */}
      <div 
        ref={scrollRef}
        className="flex-1 overflow-y-auto px-6 py-8 space-y-6 bg-[#F3F4F9]"
      >
        <AnimatePresence initial={false}>
          {messages.map((msg, i) => {
            const isMe = msg.senderId === user?.uid;
            return (
              <motion.div
                key={msg.id || i}
                initial={{ opacity: 0, scale: 0.95, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}
              >
                <div className={`max-w-[80%] px-5 py-3.5 rounded-[1.5rem] shadow-sm relative leading-relaxed ${
                  isMe 
                    ? 'bg-[#3F5AA9] text-white rounded-br-none shadow-blue-100' 
                    : 'bg-white text-[#1A1C1E] rounded-bl-none border border-[#E1E2EC]'
                }`}>
                  <p className="text-sm font-medium">{msg.text}</p>
                  <span className={`text-[9px] mt-1.5 block font-bold transition-opacity uppercase tracking-widest ${
                    isMe ? 'text-blue-100/60 text-right' : 'text-slate-400/60'
                  }`}>
                    {formatDate(msg.createdAt)}
                  </span>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>

      {/* Input Area */}
      <div className="p-6 bg-white border-t border-[#F1F3F9]">
        <form 
          onSubmit={sendMessage}
          className="bg-[#F1F3F9] rounded-[2rem] p-2 flex items-center gap-2 border border-transparent focus-within:border-[#3F5AA9]/10 focus-within:bg-white focus-within:shadow-xl focus-within:shadow-blue-900/5 transition-all"
        >
          <input 
            type="file" 
            ref={fileInputRef} 
            className="hidden" 
            accept="image/*"
            onChange={(e) => console.log("File select simulated")} 
          />
          <button 
            type="button" 
            onClick={handleFileClick}
            className="p-3 text-slate-400 hover:text-[#3F5AA9] transition-colors rounded-xl"
          >
            <ImageIcon className="w-6 h-6" />
          </button>
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={t('typeMessage')}
            className="flex-1 bg-transparent border-none outline-none py-3 px-2 text-[#1A1C1E] placeholder-slate-400 text-sm font-bold"
          />
          <motion.button 
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            type="submit" 
            disabled={!input.trim()}
            className={`p-3 rounded-2xl transition-all shadow-lg ${
              input.trim() ? 'bg-[#3F5AA9] text-white shadow-blue-100' : 'bg-slate-200 text-white shadow-none'
            }`}
          >
            <Send className="w-6 h-6" />
          </motion.button>
        </form>
      </div>
    </motion.div>
  );
}
