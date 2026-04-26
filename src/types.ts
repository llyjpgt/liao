export interface UserProfile {
  uid: string;
  displayName: string;
  photoURL?: string;
  email: string;
  status?: string;
  lastSeen?: any;
  location?: {
    lat: number;
    lng: number;
  };
}

export interface Chat {
  id: string;
  type: 'single' | 'group';
  name?: string;
  members: string[];
  lastMessage?: {
    text: string;
    senderId: string;
    createdAt: any;
  };
  createdAt: any;
  createdBy?: string;
  // Computed field for UI
  otherParticipant?: UserProfile;
}

export interface Message {
  id: string;
  chatId: string;
  senderId: string;
  senderName: string;
  senderPhoto?: string;
  text: string;
  type: 'text' | 'image' | 'system';
  createdAt: any;
}
