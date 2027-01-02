import { StompSubscription } from "@stomp/stompjs";
import { getStompClient, subscribeTopic } from "./websocket";

export type VideoSignalType =
  | "CALL_INVITE"
  | "CALL_ACCEPT"
  | "CALL_DECLINE"
  | "CALL_BUSY"
  | "JOIN"
  | "OFFER"
  | "ANSWER"
  | "ICE_CANDIDATE"
  | "LEAVE"
  | "MEDIA_STATE";

export interface VideoSignalMessage {
  appointmentId: string;
  callSessionId?: string;
  senderUserId?: string;
  senderRole?: "DOCTOR" | "PATIENT";
  senderName?: string;
  type: VideoSignalType;
  sdp?: string;
  candidate?: string;
  sdpMid?: string | null;
  sdpMLineIndex?: number | null;
  audioEnabled?: boolean;
  videoEnabled?: boolean;
  timestamp?: number;
}

/**
 * Feature flag — defaults to FALSE so video consultation stays parked until explicitly enabled.
 * Set EXPO_PUBLIC_VIDEO_ENABLED=true in HealthNexusFrontend/.env to enable.
 */
export const VIDEO_CONSULTATION_ENABLED =
  process.env.EXPO_PUBLIC_VIDEO_ENABLED?.trim().toLowerCase() === "true";

/**
 * Free public STUN server for localhost / same-Wi-Fi P2P testing (no paid keys, no TURN).
 */
export const FREE_RTC_CONFIG = {
  iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
};

export const generateCallSessionId = (): string => {
  return `call-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
};

const normalizeId = (id: string): string => id.trim().toLowerCase();

export const subscribeVideoRoom = async (
  appointmentId: string,
  onSignal: (signal: VideoSignalMessage) => void,
): Promise<StompSubscription> => {
  const roomId = normalizeId(appointmentId);
  return subscribeTopic(`/topic/video/${roomId}`, (raw) => {
    if (raw && typeof raw === "object") {
      onSignal(raw as VideoSignalMessage);
    }
  });
};

export const subscribeIncomingVideoCalls = async (
  userId: string,
  onSignal: (signal: VideoSignalMessage) => void,
): Promise<StompSubscription> => {
  const uid = normalizeId(userId);
  return subscribeTopic(`/topic/video/user/${uid}`, (raw) => {
    if (raw && typeof raw === "object") {
      onSignal(raw as VideoSignalMessage);
    }
  });
};

export const sendVideoSignal = async (
  appointmentId: string,
  signal: Omit<VideoSignalMessage, "appointmentId">,
): Promise<void> => {
  const roomId = normalizeId(appointmentId);
  const client = await getStompClient();
  client.publish({
    destination: `/app/video/${roomId}/signal`,
    body: JSON.stringify({
      ...signal,
      appointmentId: roomId,
      timestamp: Date.now(),
    }),
  });
};
