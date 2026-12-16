import { useCallback, useEffect, useRef, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { uploadChatFile } from '../lib/media';
import { ConversationMember, Message } from '../types';

export function useMessages(conversationId: string | null) {
  const { user } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [members, setMembers] = useState<ConversationMember[]>([]);
  const membersRef = useRef<ConversationMember[]>([]);
  membersRef.current = members;
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  const markRead = useCallback(async () => {
    if (!conversationId || !user || !isSupabaseConfigured) return;
    await supabase.rpc('mark_conversation_read', { p_conv_id: conversationId });
  }, [conversationId, user]);

  const loadConversationData = useCallback(async () => {
    if (!conversationId || !user || !isSupabaseConfigured) {
      setMessages([]);
      setMembers([]);
      setLoading(false);
      return;
    }

    const [msgRes, memRes] = await Promise.all([
      supabase
        .from('messages')
        .select('*, sender:profiles(*)')
        .eq('conversation_id', conversationId)
        .order('created_at', { ascending: true })
        .limit(200),
      supabase
        .from('conversation_members')
        .select('conversation_id, user_id, role, joined_at, last_read_at, profile:profiles(*)')
        .eq('conversation_id', conversationId),
    ]);

    if (!msgRes.error && msgRes.data) {
      setMessages(msgRes.data as unknown as Message[]);
    }
    if (!memRes.error && memRes.data) {
      setMembers(memRes.data as unknown as ConversationMember[]);
    }
    setLoading(false);
    void markRead();
  }, [conversationId, user, markRead]);

  useEffect(() => {
    setLoading(true);
    void loadConversationData();
  }, [loadConversationData]);

  useEffect(() => {
    if (!conversationId || !user || !isSupabaseConfigured) return;

    const channel = supabase
      .channel(`liao-room-${conversationId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${conversationId}`,
        },
        async (payload) => {
          const inserted = payload.new as Message;
          let senderProfile = membersRef.current.find((m) => m.user_id === inserted.sender_id)?.profile;

          if (!senderProfile && inserted.sender_id) {
            const { data } = await supabase
              .from('profiles')
              .select('*')
              .eq('id', inserted.sender_id)
              .maybeSingle();
            if (data) senderProfile = data;
          }

          setMessages((prev) => {
            if (prev.some((m) => m.id === inserted.id)) return prev;
            return [...prev, { ...inserted, sender: senderProfile }];
          });

          if (inserted.sender_id !== user.id) {
            void markRead();
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'conversation_members',
          filter: `conversation_id=eq.${conversationId}`,
        },
        async () => {
          const { data } = await supabase
            .from('conversation_members')
            .select('conversation_id, user_id, role, joined_at, last_read_at, profile:profiles(*)')
            .eq('conversation_id', conversationId);
          if (data) {
            setMembers(data as unknown as ConversationMember[]);
          }
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [conversationId, user, markRead]);

  const sendTextMessage = async (text: string) => {
    const clean = text.trim();
    if (!clean || !conversationId || !user) return;
    setSending(true);
    try {
      const { error } = await supabase.from('messages').insert({
        conversation_id: conversationId,
        sender_id: user.id,
        type: 'text',
        content: clean,
      });
      if (error) throw new Error(error.message);
    } finally {
      setSending(false);
    }
  };

  const sendMediaMessage = async (file: File) => {
    if (!conversationId || !user) return;
    setSending(true);
    try {
      const uploaded = await uploadChatFile(conversationId, file);
      const { error } = await supabase.from('messages').insert({
        conversation_id: conversationId,
        sender_id: user.id,
        type: uploaded.isImage ? 'image' : 'file',
        content: uploaded.isImage ? '' : uploaded.fileName,
        file_path: uploaded.filePath,
        file_name: uploaded.fileName,
        file_size: uploaded.fileSize,
        file_mime: uploaded.fileMime,
      });
      if (error) throw new Error(error.message);
    } finally {
      setSending(false);
    }
  };

  /**
   * Compute who (other than sender) has read a given message based on last_read_at cursor.
   */
  const getReadersForMessage = (msg: Message): ConversationMember[] => {
    const msgTs = new Date(msg.created_at).getTime();
    return members.filter((m) => {
      if (m.user_id === msg.sender_id) return false;
      const readTs = new Date(m.last_read_at).getTime();
      return !Number.isNaN(readTs) && readTs >= msgTs;
    });
  };

  return {
    messages,
    members,
    loading,
    sending,
    sendTextMessage,
    sendMediaMessage,
    getReadersForMessage,
    refresh: loadConversationData,
  };
}
