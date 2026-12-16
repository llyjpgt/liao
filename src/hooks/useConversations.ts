import { useCallback, useEffect, useRef, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { Conversation, ConversationMember, Message } from '../types';

interface UseConversationsOptions {
  activeConversationId: string | null;
  onIncomingMessage?: (msg: Message, conv: Conversation | undefined) => void;
}

export function useConversations({
  activeConversationId,
  onIncomingMessage,
}: UseConversationsOptions) {
  const { user } = useAuth();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);

  const activeConvRef = useRef<string | null>(activeConversationId);
  const convsRef = useRef<Conversation[]>([]);
  const onIncomingRef = useRef(onIncomingMessage);

  activeConvRef.current = activeConversationId;
  convsRef.current = conversations;
  onIncomingRef.current = onIncomingMessage;

  const refresh = useCallback(async () => {
    if (!user || !isSupabaseConfigured) {
      setConversations([]);
      setLoading(false);
      return;
    }

    const [convsRes, unreadRes] = await Promise.all([
      supabase
        .from('conversations')
        .select(
          `
          *,
          members:conversation_members(
            conversation_id,
            user_id,
            role,
            joined_at,
            last_read_at,
            profile:profiles(*)
          )
        `
        )
        .order('updated_at', { ascending: false }),
      supabase.rpc('get_unread_counts'),
    ]);

    if (!convsRes.error && convsRes.data) {
      const unreadMap = new Map<string, number>();
      if (!unreadRes.error && Array.isArray(unreadRes.data)) {
        for (const row of unreadRes.data as { conversation_id: string; unread_count: number }[]) {
          unreadMap.set(row.conversation_id, Number(row.unread_count) || 0);
        }
      }

      const mapped: Conversation[] = (convsRes.data as unknown as Conversation[]).map((conv) => {
        const members = (conv.members || []) as ConversationMember[];
        const other =
          conv.type === 'direct'
            ? members.find((m) => m.user_id !== user.id)
            : undefined;
        return {
          ...conv,
          members,
          other_member: other,
          unread_count:
            conv.id === activeConvRef.current ? 0 : (unreadMap.get(conv.id) ?? 0),
        };
      });

      setConversations(mapped);
    }

    setLoading(false);
  }, [user]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (!user || !isSupabaseConfigured) return;

    const channel = supabase
      .channel(`liao-conversations-${user.id}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages' },
        (payload) => {
          const msg = payload.new as Message;
          void refresh();

          if (
            msg.sender_id &&
            msg.sender_id !== user.id &&
            msg.type !== 'system' &&
            msg.conversation_id !== activeConvRef.current
          ) {
            const conv = convsRef.current.find((c) => c.id === msg.conversation_id);
            onIncomingRef.current?.(msg, conv);
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'conversations' },
        () => void refresh()
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'conversation_members' },
        () => void refresh()
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [user, refresh]);

  const startDirectChat = async (targetUserId: string): Promise<string> => {
    const { data, error } = await supabase.rpc('get_or_create_direct_conversation', {
      p_target_user_id: targetUserId,
    });
    if (error) throw new Error(error.message);
    await refresh();
    return data as string;
  };

  const createGroupChat = async (name: string, memberIds: string[]): Promise<string> => {
    const { data, error } = await supabase.rpc('create_group_conversation', {
      p_name: name,
      p_member_ids: memberIds,
    });
    if (error) throw new Error(error.message);
    await refresh();
    return data as string;
  };

  const totalUnread = conversations.reduce((sum, c) => sum + c.unread_count, 0);

  return {
    conversations,
    loading,
    totalUnread,
    refresh,
    startDirectChat,
    createGroupChat,
  };
}
