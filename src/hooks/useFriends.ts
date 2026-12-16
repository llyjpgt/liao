import { useCallback, useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { FriendRequest, Profile } from '../types';

export function useFriends() {
  const { user } = useAuth();
  const [friends, setFriends] = useState<Profile[]>([]);
  const [incomingRequests, setIncomingRequests] = useState<FriendRequest[]>([]);
  const [outgoingRequests, setOutgoingRequests] = useState<FriendRequest[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!user || !isSupabaseConfigured) {
      setFriends([]);
      setIncomingRequests([]);
      setOutgoingRequests([]);
      setLoading(false);
      return;
    }

    const [friendsRes, reqsRes] = await Promise.all([
      supabase
        .from('friendships')
        .select('friend:profiles!friendships_friend_id_fkey(*)')
        .eq('user_id', user.id),
      supabase
        .from('friend_requests')
        .select(
          '*, sender:profiles!friend_requests_sender_id_fkey(*), receiver:profiles!friend_requests_receiver_id_fkey(*)'
        )
        .eq('status', 'pending')
        .or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`)
        .order('created_at', { ascending: false }),
    ]);

    if (!friendsRes.error && friendsRes.data) {
      const list = (friendsRes.data as unknown as { friend: Profile | null }[])
        .map((row) => row.friend)
        .filter((p): p is Profile => Boolean(p))
        .sort((a, b) => a.display_name.localeCompare(b.display_name, 'zh-CN'));
      setFriends(list);
    }

    if (!reqsRes.error && reqsRes.data) {
      const all = reqsRes.data as unknown as FriendRequest[];
      setIncomingRequests(all.filter((r) => r.receiver_id === user.id));
      setOutgoingRequests(all.filter((r) => r.sender_id === user.id));
    }

    setLoading(false);
  }, [user]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (!user || !isSupabaseConfigured) return;

    const channel = supabase
      .channel(`liao-friends-${user.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'friend_requests' },
        () => void refresh()
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'friendships' },
        () => void refresh()
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [user, refresh]);

  const searchUsers = async (keyword: string): Promise<Profile[]> => {
    const q = keyword.trim().replace(/^@/, '');
    if (!q || !user) return [];

    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .neq('id', user.id)
      .or(`username.ilike.%${q}%,display_name.ilike.%${q}%`)
      .limit(20);

    if (error) throw new Error(error.message);
    return (data as Profile[]) || [];
  };

  const sendFriendRequest = async (receiverId: string) => {
    if (!user) return;
    const { error } = await supabase.from('friend_requests').upsert(
      {
        sender_id: user.id,
        receiver_id: receiverId,
        status: 'pending',
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'sender_id,receiver_id' }
    );
    if (error) throw new Error(error.message);
    await refresh();
  };

  const acceptFriendRequest = async (requestId: string) => {
    const { error } = await supabase.rpc('accept_friend_request', {
      p_request_id: requestId,
    });
    if (error) throw new Error(error.message);
    await refresh();
  };

  const rejectFriendRequest = async (requestId: string) => {
    const { error } = await supabase
      .from('friend_requests')
      .update({ status: 'rejected', updated_at: new Date().toISOString() })
      .eq('id', requestId);
    if (error) throw new Error(error.message);
    await refresh();
  };

  const removeFriend = async (friendId: string) => {
    const { error } = await supabase.rpc('remove_friend', {
      p_friend_id: friendId,
    });
    if (error) throw new Error(error.message);
    await refresh();
  };

  return {
    friends,
    incomingRequests,
    outgoingRequests,
    loading,
    refresh,
    searchUsers,
    sendFriendRequest,
    acceptFriendRequest,
    rejectFriendRequest,
    removeFriend,
  };
}
