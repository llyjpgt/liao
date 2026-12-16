import React, { createContext, useContext, useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { useAuth } from './AuthContext';

interface PresenceContextValue {
  onlineUserIds: Set<string>;
  isOnline: (userId: string | undefined | null) => boolean;
}

const PresenceContext = createContext<PresenceContextValue>({
  onlineUserIds: new Set(),
  isOnline: () => false,
});

export function PresenceProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [onlineUserIds, setOnlineUserIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!isSupabaseConfigured || !user) {
      setOnlineUserIds(new Set());
      return;
    }

    const touchLastSeen = () => {
      void supabase
        .from('profiles')
        .update({ last_seen_at: new Date().toISOString() })
        .eq('id', user.id);
    };

    const channel = supabase.channel('liao-global-presence', {
      config: {
        presence: {
          key: user.id,
        },
      },
    });

    const syncOnlineUsers = () => {
      const state = channel.presenceState();
      setOnlineUserIds(new Set(Object.keys(state)));
    };

    channel
      .on('presence', { event: 'sync' }, syncOnlineUsers)
      .on('presence', { event: 'join' }, syncOnlineUsers)
      .on('presence', { event: 'leave' }, syncOnlineUsers)
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await channel.track({
            user_id: user.id,
            online_at: new Date().toISOString(),
          });
          touchLastSeen();
        }
      });

    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        touchLastSeen();
        void channel.untrack();
      } else {
        void channel.track({
          user_id: user.id,
          online_at: new Date().toISOString(),
        });
        touchLastSeen();
      }
    };

    const handleBeforeUnload = () => {
      touchLastSeen();
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      touchLastSeen();
      void supabase.removeChannel(channel);
    };
  }, [user]);

  const isOnline = (userId: string | undefined | null) => {
    if (!userId) return false;
    return onlineUserIds.has(userId);
  };

  return (
    <PresenceContext.Provider value={{ onlineUserIds, isOnline }}>
      {children}
    </PresenceContext.Provider>
  );
}

export function usePresence() {
  return useContext(PresenceContext);
}
