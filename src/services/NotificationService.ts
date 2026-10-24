import api from "./api";

export interface NotificationResponse {
  id: string;
  title: string;
  message: string;
  type: string;
  read: boolean;
  createdAt: string;
  readAt?: string;
}

export interface PageResponse<T> {
  content: T[];
  pageNumber: number;
  pageSize: number;
  totalElements: number;
  totalPages: number;
  last: boolean;
}

export const getMyNotifications = async (
  page = 0,
  size = 20,
): Promise<PageResponse<NotificationResponse>> => {
  const response = await api.get<PageResponse<NotificationResponse>>(
    `/api/notifications?page=${page}&size=${size}`,
  );
  return response.data;
};

export const getMyUnreadNotifications = async (): Promise<
  NotificationResponse[]
> => {
  const response = await api.get<NotificationResponse[]>(
    "/api/notifications/unread",
  );
  return response.data;
};

export const getUnreadCount = async (): Promise<{ count: number } | any> => {
  const response = await api.get("/api/notifications/unread-count");
  return response.data;
};

export const markNotificationAsRead = async (
  id: string | number,
): Promise<NotificationResponse> => {
  const response = await api.patch<NotificationResponse>(
    `/api/notifications/${id}/read`,
  );
  return response.data;
};

export const markAllNotificationsAsRead = async (): Promise<{
  message: string;
}> => {
  const response = await api.patch<{ message: string }>(
    "/api/notifications/read-all",
  );
  return response.data;
};

export const NotificationService = {
  getMyNotifications: async (
    page = 0,
    size = 20,
  ): Promise<PageResponse<NotificationResponse>> => {
    return await getMyNotifications(page, size);
  },

  getMyUnreadNotifications: async (): Promise<NotificationResponse[]> => {
    return await getMyUnreadNotifications();
  },

  getUnreadCount: async (): Promise<{ count: number } | any> => {
    return await getUnreadCount();
  },

  markAsRead: async (
    notificationId: string | number,
  ): Promise<NotificationResponse> => {
    return await markNotificationAsRead(notificationId);
  },

  markAllAsRead: async (): Promise<{ message: string }> => {
    return await markAllNotificationsAsRead();
  },
};

export default NotificationService;
