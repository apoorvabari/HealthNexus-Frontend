import api from "./api";

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderRole: string;
  recipientId: string;
  recipientName: string;
  recipientRole: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface ChatContact {
  id: string;
  name: string;
  email: string;
  role: string;
  extraInfo?: string;
  avatar?: string;
  unreadCount: number;
  lastMessage?: string;
  lastMessageTime?: string;
  isBlocked?: boolean;
  isOnline?: boolean;
}

export interface SendChatMessagePayload {
  recipientId: string;
  message: string;
}

export interface AllowedReceiversResponse {
  currentRole: string;
  allowedRoles: string[];
  receivers: Record<string, ChatContact[]>;
}

export const ChatService = {
  getContacts: async (): Promise<ChatContact[]> => {
    const response = await api.get<ChatContact[]>("/api/chat/contacts");
    return response.data;
  },

  getAllowedReceivers: async (): Promise<AllowedReceiversResponse> => {
    const response = await api.get<AllowedReceiversResponse>("/api/chat/allowed-receivers");
    return response.data;
  },

  getConversation: async (otherUserId: string): Promise<ChatMessage[]> => {
    const response = await api.get<ChatMessage[]>(`/api/chat/conversation/${otherUserId}`);
    return response.data;
  },

  sendMessage: async (payload: SendChatMessagePayload): Promise<ChatMessage> => {
    const response = await api.post<ChatMessage>("/api/chat/send", payload);
    return response.data;
  },

  markAsRead: async (senderId: string): Promise<void> => {
    await api.post(`/api/chat/read/${senderId}`);
  },

  markConversationAsRead: async (contactId: string): Promise<void> => {
    await api.post(`/api/chat/read/${contactId}`);
  },

  getUnreadCount: async (): Promise<number> => {
    try {
      const response = await api.get<{ unreadCount: number }>("/api/chat/unread-count");
      return response.data.unreadCount || 0;
    } catch {
      return 0;
    }
  },
};

export default ChatService;
