export interface Profile {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  bio: string;
  last_seen_at: string;
  created_at: string;
  updated_at: string;
}

export interface FriendRequest {
  id: string;
  sender_id: string;
  receiver_id: string;
  status: 'pending' | 'accepted' | 'rejected';
  created_at: string;
  updated_at: string;
  sender?: Profile;
  receiver?: Profile;
}

export type ConversationType = 'direct' | 'group';

export interface ConversationMember {
  conversation_id: string;
  user_id: string;
  role: 'owner' | 'member';
  joined_at: string;
  last_read_at: string;
  profile?: Profile;
}

export interface Conversation {
  id: string;
  type: ConversationType;
  name: string | null;
  avatar_url: string | null;
  created_by: string | null;
  direct_key: string | null;
  last_message_text: string | null;
  last_message_type: MessageType | null;
  last_message_at: string | null;
  last_message_sender_id: string | null;
  created_at: string;
  updated_at: string;
  members: ConversationMember[];
  unread_count: number;
  other_member?: ConversationMember;
}

export type MessageType = 'text' | 'image' | 'file' | 'system';

export interface Message {
  id: string;
  conversation_id: string;
  sender_id: string | null;
  type: MessageType;
  content: string;
  file_path: string | null;
  file_name: string | null;
  file_size: number | null;
  file_mime: string | null;
  created_at: string;
  sender?: Profile;
}

export interface ToastNotice {
  id: string;
  title: string;
  body?: string;
  tone?: 'default' | 'accent' | 'error';
  onClick?: () => void;
}
