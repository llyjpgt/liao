import React, { useEffect, useState } from 'react';
import { collection, query, where, onSnapshot, orderBy, doc, getDoc, addDoc, serverTimestamp } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { useAuth } from '../lib/AuthContext';
import { Chat, UserProfile } from '../types';
import { formatDate } from '../lib/utils';
import { motion } from 'motion/react';
import { Users } from 'lucide-react';

export function ChatList({ onChatSelect }: { onChatSelect: (chat: Chat) => void }) {
  const { user } = useAuth();
  const [chats, setChats] = useState<Chat[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;

    const chatsQuery = query(
      collection(db, 'chats'),
      where('members', 'array-contains', user.uid),
      orderBy('updatedAt', 'desc')
    );

    const unsubscribe = onSnapshot(chatsQuery, async (snapshot) => {
      const chatData: Chat[] = [];
      
      for (const chatDoc of snapshot.docs) {
        const data = chatDoc.data() as Chat;
        data.id = chatDoc.id;
        
        // Populate other participant for single chats
        if (data.type === 'single') {
          const otherId = data.members.find(m => m !== user.uid);
          if (otherId) {
            const otherDoc = await getDoc(doc(db, 'users', otherId));
            if (otherDoc.exists()) {
              data.otherParticipant = otherDoc.data() as UserProfile;
            }
          }
        }
        chatData.push(data);
      }
      
      setChats(chatData);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'chats');
    });

    return () => unsubscribe();
  }, [user]);

  if (loading) {
    return <div className="p-6 text-center text-[#43483e]">加载中...</div>;
  }

  if (chats.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full p-12 text-center opacity-50">
        <div className="w-16 h-16 bg-[#dce7c8] rounded-full flex items-center justify-center mb-4">
          <ChatListEmptyIcon />
        </div>
        <p className="text-[#1a1c18] font-medium">还没有消息</p>
        <p className="text-sm">在“发现”中找人聊天吧</p>
      </div>
    );
  }

  const createGroupChat = async () => {
    if (!user) return;
    const groupName = prompt('请输入群聊名称:');
    if (!groupName) return;

    try {
      const newChat: any = {
        type: 'group',
        name: groupName,
        members: [user.uid],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        createdBy: user.uid
      };
      const docRef = await addDoc(collection(db, 'chats'), newChat);
      onChatSelect({ ...newChat, id: docRef.id });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'chats');
    }
  };

  return (
    <div className="h-full flex flex-col bg-white">
      <div className="px-6 py-4">
        <button 
          onClick={createGroupChat}
          className="w-full py-3 bg-[#D9E2FF] text-[#3F5AA9] rounded-2xl font-semibold flex items-center justify-center gap-2 hover:bg-[#C5D3FF] transition-all active:scale-[0.98] border border-[#3F5AA922]"
        >
          <Users className="w-5 h-5" />
          START GROUP
        </button>
      </div>
      
      <div className="overflow-y-auto flex-1 px-4 space-y-1">
        {chats.map((chat, index) => (
        <motion.button
          key={chat.id}
          initial={{ opacity: 0, x: -10 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: index * 0.05 }}
          onClick={() => onChatSelect(chat)}
          className={`w-full flex items-center gap-4 p-3.5 rounded-3xl transition-all border border-transparent ${
            index === 0 ? 'bg-[#D9E2FF] border-blue-100' : 'hover:bg-[#F1F3F9]'
          }`}
        >
          <div className="relative">
            <div className={`w-14 h-14 rounded-full overflow-hidden flex items-center justify-center border-2 border-white shadow-sm ${
              index === 0 ? 'bg-blue-500' : 'bg-slate-200'
            }`}>
              {chat.otherParticipant?.photoURL ? (
                <img src={chat.otherParticipant.photoURL} alt="" className="w-full h-full object-cover" />
              ) : (
                <span className={`text-xl font-bold ${index === 0 ? 'text-white' : 'text-slate-500'}`}>
                  {chat.otherParticipant?.displayName?.[0] || chat.name?.[0] || '?'}
                </span>
              )}
            </div>
            <div className={`absolute bottom-0 right-0 w-4 h-4 rounded-full border-2 border-white ${
              index === 0 ? 'bg-green-500' : 'bg-slate-300'
            }`}></div>
          </div>
          
          <div className="flex-1 text-left min-w-0">
            <div className="flex justify-between items-baseline mb-0.5">
              <h3 className="font-semibold text-[#1A1C1E] truncate">
                {chat.type === 'single' ? chat.otherParticipant?.displayName : (chat.name || 'Group Chat')}
              </h3>
              <span className={`text-[10px] font-bold uppercase tracking-wide ${index === 0 ? 'text-blue-600' : 'text-slate-400'}`}>
                {formatDate(chat.lastMessage?.createdAt || chat.updatedAt)}
              </span>
            </div>
            <p className={`text-sm truncate ${index === 0 ? 'text-slate-700' : 'text-slate-500'}`}>
              {chat.lastMessage?.text || 'Start a new conversation...'}
            </p>
          </div>
        </motion.button>
      ))}
      </div>
    </div>
  );
}

function ChatListEmptyIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-[#386a20]">
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
    </svg>
  );
}
