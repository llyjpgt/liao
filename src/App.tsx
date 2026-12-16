import { useCallback, useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import { isSupabaseConfigured } from './lib/supabase';
import { playMessageChime } from './lib/sound';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { PresenceProvider } from './contexts/PresenceContext';
import { ToastProvider, useToast } from './contexts/ToastContext';
import { useFriends } from './hooks/useFriends';
import { useConversations } from './hooks/useConversations';
import { SetupRequired } from './components/SetupRequired';
import { AuthScreen } from './components/AuthScreen';
import { ChatList } from './components/ChatList';
import { ChatRoom } from './components/ChatRoom';
import { ContactsView } from './components/ContactsView';
import { ProfileView } from './components/ProfileView';
import { GroupCreateModal } from './components/GroupCreateModal';
import { Conversation, Message } from './types';
import { MessageSquare, User, Users } from 'lucide-react';

type TabKey = 'chats' | 'contacts' | 'profile';

function MainShell() {
  const { user, loading } = useAuth();
  const { pushToast } = useToast();
  const [activeTab, setActiveTab] = useState<TabKey>('chats');
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [showCreateGroup, setShowCreateGroup] = useState(false);

  useEffect(() => {
    if (Capacitor.isNativePlatform()) {
      void StatusBar.setStyle({ style: Style.Dark });
      void StatusBar.setBackgroundColor({ color: '#0a0a0a' });
    }
  }, []);

  const handleIncomingMessage = useCallback(
    (msg: Message, conv: Conversation | undefined) => {
      playMessageChime();
      const title =
        conv?.type === 'group'
          ? conv.name || '群聊消息'
          : conv?.other_member?.profile?.display_name || '新消息';
      const body =
        msg.type === 'image'
          ? '[图片]'
          : msg.type === 'file'
            ? `[文件] ${msg.file_name || ''}`
            : msg.content;

      pushToast({
        title,
        body,
        tone: 'accent',
        onClick: () => {
          setActiveConversationId(msg.conversation_id);
          setActiveTab('chats');
        },
      });
    },
    [pushToast]
  );

  const {
    friends,
    incomingRequests,
    outgoingRequests,
    loading: friendsLoading,
    searchUsers,
    sendFriendRequest,
    acceptFriendRequest,
    rejectFriendRequest,
    removeFriend,
  } = useFriends();

  const {
    conversations,
    loading: convsLoading,
    totalUnread,
    refresh: refreshConversations,
    startDirectChat,
    createGroupChat,
  } = useConversations({
    activeConversationId,
    onIncomingMessage: handleIncomingMessage,
  });

  if (!isSupabaseConfigured) {
    return <SetupRequired />;
  }

  if (loading) {
    return (
      <div className="flex h-dvh w-full flex-col items-center justify-center bg-[#0a0a0a]">
        <p className="font-mono-eyebrow text-[12px] text-[#7d8187]">INITIALIZING LIAO...</p>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  const activeConversation = conversations.find((c) => c.id === activeConversationId) || null;

  const handleOpenDirectFromContacts = async (friendId: string) => {
    const convId = await startDirectChat(friendId);
    setActiveConversationId(convId);
    setActiveTab('chats');
  };

  const handleCreateGroup = async (name: string, memberIds: string[]) => {
    const convId = await createGroupChat(name, memberIds);
    setActiveConversationId(convId);
    setActiveTab('chats');
  };

  return (
    <div className="mx-auto flex h-dvh w-full max-w-md flex-col bg-[#0a0a0a] md:border-x md:border-[#212327]">
      <main className="relative flex-1 overflow-hidden">
        {activeTab === 'chats' && (
          <ChatList
            conversations={conversations}
            loading={convsLoading}
            onSelectConversation={setActiveConversationId}
            onOpenCreateGroup={() => setShowCreateGroup(true)}
          />
        )}

        {activeTab === 'contacts' && (
          <ContactsView
            friends={friends}
            incomingRequests={incomingRequests}
            outgoingRequests={outgoingRequests}
            loading={friendsLoading}
            onSearchUsers={searchUsers}
            onSendRequest={sendFriendRequest}
            onAcceptRequest={acceptFriendRequest}
            onRejectRequest={rejectFriendRequest}
            onRemoveFriend={removeFriend}
            onStartDirectChat={handleOpenDirectFromContacts}
          />
        )}

        {activeTab === 'profile' && <ProfileView />}
      </main>

      {/* Bottom Tab Bar */}
      <nav className="flex items-center justify-around border-t border-[#212327] bg-[#0a0a0a] px-2 pt-2 pb-2 safe-bottom">
        <TabButton
          active={activeTab === 'chats'}
          label="消息"
          badge={totalUnread}
          icon={<MessageSquare className="h-5 w-5" strokeWidth={1.5} />}
          onClick={() => setActiveTab('chats')}
        />
        <TabButton
          active={activeTab === 'contacts'}
          label="好友"
          badge={incomingRequests.length}
          icon={<Users className="h-5 w-5" strokeWidth={1.5} />}
          onClick={() => setActiveTab('contacts')}
        />
        <TabButton
          active={activeTab === 'profile'}
          label="我的"
          icon={<User className="h-5 w-5" strokeWidth={1.5} />}
          onClick={() => setActiveTab('profile')}
        />
      </nav>

      {/* Active Chat Room */}
      {activeConversation && (
        <ChatRoom
          conversation={activeConversation}
          friends={friends}
          onBack={() => {
            setActiveConversationId(null);
            void refreshConversations();
          }}
          onConversationChanged={refreshConversations}
        />
      )}

      {/* Create Group Modal */}
      {showCreateGroup && (
        <GroupCreateModal
          friends={friends}
          onClose={() => setShowCreateGroup(false)}
          onCreate={handleCreateGroup}
        />
      )}
    </div>
  );
}

function TabButton({
  active,
  label,
  icon,
  badge,
  onClick,
}: {
  active: boolean;
  label: string;
  icon: React.ReactNode;
  badge?: number;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative flex min-h-[48px] min-w-[76px] flex-col items-center justify-center gap-1 rounded-full px-4 py-1 transition-colors ${
        active ? 'text-white' : 'text-[#7d8187]'
      }`}
    >
      <div className="relative">
        {icon}
        {badge !== undefined && badge > 0 && (
          <span className="font-mono-meta absolute -right-2.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#ff7a17] px-1 text-[10px] text-[#0a0a0a]">
            {badge > 99 ? '99+' : badge}
          </span>
        )}
      </div>
      <span className="font-mono-eyebrow text-[10px]">{label}</span>
    </button>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <PresenceProvider>
          <MainShell />
        </PresenceProvider>
      </AuthProvider>
    </ToastProvider>
  );
}
