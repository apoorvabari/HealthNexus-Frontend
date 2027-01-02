import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Modal,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { StompSubscription } from "@stomp/stompjs";
import {
  FREE_RTC_CONFIG,
  VIDEO_CONSULTATION_ENABLED,
  VideoSignalMessage,
  generateCallSessionId,
  sendVideoSignal,
  subscribeVideoRoom,
} from "../../services/VideoSignalingService";

interface VideoConsultationModalProps {
  visible: boolean;
  appointmentId: string;
  currentUserId: string;
  role: "DOCTOR" | "PATIENT";
  participantName: string;
  callSessionId?: string;
  isCallee?: boolean;
  onClose: () => void;
}

type ConnectionStatus =
  | "idle"
  | "connecting"
  | "ringing"
  | "waiting"
  | "connected"
  | "reconnecting"
  | "busy"
  | "declined"
  | "error";

/**
 * Self-hosted, zero-cost 1-on-1 WebRTC video consultation modal.
 * - Gated behind EXPO_PUBLIC_VIDEO_ENABLED=true.
 * - Every signal is bound to a shared callSessionId to prevent overlap/stale teardown.
 * - Deterministic initiator: DOCTOR creates OFFER on PATIENT JOIN/CALL_ACCEPT.
 * - PATIENT acts as polite peer on glare (rollback).
 * - Queues ICE candidates until remoteDescription is set.
 * - Camera flip swaps track via sender.replaceTrack without tearing down the call.
 * - Full MediaStreamTrack.stop(), RTCPeerConnection.close(), timer clear, STOMP unsubscribe on unmount.
 */
export default function VideoConsultationModal({
  visible,
  appointmentId,
  currentUserId,
  role,
  participantName,
  callSessionId: incomingSessionId,
  isCallee = false,
  onClose,
}: VideoConsultationModalProps) {
  const [status, setStatus] = useState<ConnectionStatus>("idle");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [facingMode, setFacingMode] = useState<"user" | "environment">("user");

  const sessionIdRef = useRef<string>(incomingSessionId || generateCallSessionId());
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const subRef = useRef<StompSubscription | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const pendingIceCandidatesRef = useRef<RTCIceCandidateInit[]>([]);
  const offerInFlightRef = useRef(false);
  const hasRepliedJoinRef = useRef(false);
  const isMountedRef = useRef(true);

  const attachStreams = useCallback(() => {
    if (Platform.OS !== "web") return;
    if (localVideoRef.current && localStreamRef.current) {
      if (localVideoRef.current.srcObject !== localStreamRef.current) {
        localVideoRef.current.srcObject = localStreamRef.current;
      }
      localVideoRef.current.muted = true;
      localVideoRef.current.play?.().catch(() => {});
    }
    if (remoteVideoRef.current && remoteStreamRef.current) {
      if (remoteVideoRef.current.srcObject !== remoteStreamRef.current) {
        remoteVideoRef.current.srcObject = remoteStreamRef.current;
      }
      remoteVideoRef.current.muted = false;
      remoteVideoRef.current.play?.().catch(() => {});
    }
  }, []);

  const startTimerIfNeeded = useCallback(() => {
    if (!timerRef.current) {
      setElapsedSeconds(0);
      timerRef.current = setInterval(() => {
        setElapsedSeconds((prev) => prev + 1);
      }, 1000);
    }
  }, []);

  const stopTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setElapsedSeconds(0);
  }, []);

  const flushPendingIceCandidates = useCallback(async (pc: RTCPeerConnection) => {
    if (!pc.remoteDescription) return;
    const queued = pendingIceCandidatesRef.current.splice(0);
    for (const candidateInit of queued) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidateInit));
      } catch {
        // Ignore stale candidate errors
      }
    }
  }, []);

  const teardown = useCallback(
    async (notifyPeer = true) => {
      stopTimer();
      pendingIceCandidatesRef.current = [];
      offerInFlightRef.current = false;
      hasRepliedJoinRef.current = false;

      if (notifyPeer && appointmentId) {
        try {
          await sendVideoSignal(appointmentId, {
            callSessionId: sessionIdRef.current,
            type: "LEAVE",
          });
        } catch {
          // Ignore teardown send errors
        }
      }

      if (subRef.current) {
        try {
          subRef.current.unsubscribe();
        } catch {
          // Ignore unsubscribe errors
        }
        subRef.current = null;
      }

      if (pcRef.current) {
        try {
          pcRef.current.onicecandidate = null;
          pcRef.current.ontrack = null;
          pcRef.current.onconnectionstatechange = null;
          pcRef.current.close();
        } catch {
          // Ignore close errors
        }
          pcRef.current = null;
      }

      if (localStreamRef.current) {
        try {
          localStreamRef.current.getTracks().forEach((track) => track.stop());
        } catch {
          // Ignore stop errors
        }
        localStreamRef.current = null;
      }

      if (remoteVideoRef.current) {
        remoteVideoRef.current.srcObject = null;
      }
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = null;
      }
      
      remoteStreamRef.current = null;
      if (isMountedRef.current) {
        setStatus("idle");
      }
    },
    [appointmentId, stopTimer],
  );

  const sendOffer = useCallback(
    async (pc: RTCPeerConnection) => {
      if (offerInFlightRef.current || pc.signalingState !== "stable") {
        return;
      }
      try {
        offerInFlightRef.current = true;
        const offer = await pc.createOffer();
        if (pc.signalingState !== "stable") return;
        await pc.setLocalDescription(offer);
        await sendVideoSignal(appointmentId, {
          callSessionId: sessionIdRef.current,
          type: "OFFER",
          sdp: offer.sdp,
        });
      } finally {
        offerInFlightRef.current = false;
      }
    },
    [appointmentId],
  );

  const startCall = useCallback(async () => {
    if (!VIDEO_CONSULTATION_ENABLED) return;
    if (Platform.OS !== "web") {
      setStatus("error");
      setErrorMsg(
        "Mobile video requires an Android Studio development build (expo-dev-client + react-native-webrtc). Expo Go is not supported.",
      );
      return;
    }

    sessionIdRef.current = incomingSessionId || generateCallSessionId();

    try {
      setErrorMsg(null);
      setStatus("connecting");
      pendingIceCandidatesRef.current = [];
      offerInFlightRef.current = false;
      hasRepliedJoinRef.current = false;

      let stream: MediaStream | null = null;
      if (!navigator?.mediaDevices?.getUserMedia) {
        setErrorMsg(
          "Camera/mic API unavailable in this browser context. Open via http://localhost:8081 (not a plain HTTP IP address).",
        );
      } else {
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: true,
          });
        } catch (mediaErr: any) {
          console.warn("getUserMedia(video+audio) failed:", mediaErr?.name, mediaErr?.message);
          try {
            stream = await navigator.mediaDevices.getUserMedia({
              video: false,
              audio: true,
            });
            setErrorMsg(
              `Camera unavailable (${mediaErr?.name || "error"}) — continuing with audio only.`,
            );
          } catch (audioErr: any) {
            console.warn("getUserMedia(audio) failed:", audioErr?.name, audioErr?.message);
            stream = null;
            setErrorMsg(
              `Camera/mic error: ${mediaErr?.name || mediaErr?.message || "Permission denied or device busy"}`,
            );
          }
        }
      }
      localStreamRef.current = stream;
      attachStreams();

      const pc = new RTCPeerConnection(FREE_RTC_CONFIG);
      pcRef.current = pc;

      if (stream) {
        stream.getTracks().forEach((track) => {
          pc.addTrack(track, stream!);
        });
      }

      pc.ontrack = (event: RTCTrackEvent) => {
        let remoteStream = event.streams && event.streams[0];
        if (!remoteStream) {
          remoteStream = remoteStreamRef.current || new MediaStream();
          if (event.track) {
            remoteStream.addTrack(event.track);
          }
        }
        remoteStreamRef.current = remoteStream;
        attachStreams();
        setStatus("connected");
        startTimerIfNeeded();
      };

      pc.onicecandidate = (event: RTCPeerConnectionIceEvent) => {
        if (event.candidate) {
          sendVideoSignal(appointmentId, {
            callSessionId: sessionIdRef.current,
            type: "ICE_CANDIDATE",
            candidate: event.candidate.candidate,
            sdpMid: event.candidate.sdpMid,
            sdpMLineIndex: event.candidate.sdpMLineIndex,
          }).catch(() => {});
        }
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === "connected") {
          setStatus("connected");
          startTimerIfNeeded();
          attachStreams();
        } else if (pc.connectionState === "disconnected") {
          setStatus("reconnecting");
        } else if (pc.connectionState === "failed") {
          stopTimer();
          setStatus("error");
          setErrorMsg(
            "Peer connection failed. Ensure both devices are on the same Wi-Fi/localhost.",
          );
        }
      };

      subRef.current = await subscribeVideoRoom(
        appointmentId,
        async (signal: VideoSignalMessage) => {
          if (signal.senderUserId && signal.senderUserId === currentUserId) {
            if (
              signal.type === "CALL_BUSY" &&
              signal.callSessionId === sessionIdRef.current
            ) {
              stopTimer();
              setStatus("busy");
              setErrorMsg("Another video call is already active for this appointment.");
            }
            return;
          }

          if (
            signal.callSessionId &&
            signal.callSessionId !== sessionIdRef.current
          ) {
            if (signal.type === "CALL_ACCEPT" && !isCallee) {
              sessionIdRef.current = signal.callSessionId;
            } else {
              return;
            }
          }

          const activePc = pcRef.current;
          if (!activePc || activePc.signalingState === "closed") return;

          try {
            if (signal.type === "CALL_BUSY") {
              stopTimer();
              setStatus("busy");
              setErrorMsg("The other participant is already in a video call.");
            } else if (signal.type === "CALL_DECLINE") {
              stopTimer();
              setStatus("declined");
              setErrorMsg(`${participantName} declined the video call.`);
            } else if (
              signal.type === "CALL_ACCEPT" ||
              signal.type === "JOIN"
            ) {
              if (role === "DOCTOR" && signal.senderRole === "PATIENT") {
                await sendOffer(activePc);
              } else if (
                role === "PATIENT" &&
                signal.senderRole === "DOCTOR" &&
                !hasRepliedJoinRef.current &&
                activePc.signalingState === "stable" &&
                !activePc.remoteDescription
              ) {
                hasRepliedJoinRef.current = true;
                await sendVideoSignal(appointmentId, {
                  callSessionId: sessionIdRef.current,
                  type: "JOIN",
                });
              }
            } else if (signal.type === "OFFER" && signal.sdp) {
              if (activePc.signalingState !== "stable") {
                if (role === "PATIENT") {
                  await Promise.all([
                    activePc.setLocalDescription({ type: "rollback" } as any),
                    activePc.setRemoteDescription(
                      new RTCSessionDescription({
                        type: "offer",
                        sdp: signal.sdp,
                      }),
                    ),
                  ]);
                } else {
                  return;
                }
              } else {
                await activePc.setRemoteDescription(
                  new RTCSessionDescription({
                    type: "offer",
                    sdp: signal.sdp,
                  }),
                );
              }

              await flushPendingIceCandidates(activePc);

              const answer = await activePc.createAnswer();
              await activePc.setLocalDescription(answer);
              await sendVideoSignal(appointmentId, {
                callSessionId: sessionIdRef.current,
                type: "ANSWER",
                sdp: answer.sdp,
              });
            } else if (signal.type === "ANSWER" && signal.sdp) {
              if (activePc.signalingState === "have-local-offer") {
                await activePc.setRemoteDescription(
                  new RTCSessionDescription({
                    type: "answer",
                    sdp: signal.sdp,
                  }),
                );
                await flushPendingIceCandidates(activePc);
              }
            } else if (signal.type === "ICE_CANDIDATE" && signal.candidate) {
              const candidateInit: RTCIceCandidateInit = {
                candidate: signal.candidate,
                sdpMid: signal.sdpMid ?? undefined,
                sdpMLineIndex: signal.sdpMLineIndex ?? undefined,
              };
              if (activePc.remoteDescription) {
                await activePc.addIceCandidate(
                  new RTCIceCandidate(candidateInit),
                );
              } else {
                pendingIceCandidatesRef.current.push(candidateInit);
              }
            } else if (signal.type === "LEAVE") {
              stopTimer();
              hasRepliedJoinRef.current = false;
              pendingIceCandidatesRef.current = [];
              remoteStreamRef.current = null;
              if (remoteVideoRef.current) {
                remoteVideoRef.current.srcObject = null;
              }
              setStatus("waiting");
            }
          } catch (err: any) {
            setErrorMsg(err?.message || "Signaling error occurred.");
          }
        },
      );

      if (isCallee) {
        setStatus("waiting");
        await sendVideoSignal(appointmentId, {
          callSessionId: sessionIdRef.current,
          type: "CALL_ACCEPT",
        });
      } else {
        setStatus("ringing");
        await sendVideoSignal(appointmentId, {
          callSessionId: sessionIdRef.current,
          type: "CALL_INVITE",
        });
      }
    } catch (err: any) {
      setStatus("error");
      setErrorMsg(
        err?.message || "Camera/microphone permission denied or unavailable.",
      );
    }
  }, [
    appointmentId,
    attachStreams,
    currentUserId,
    flushPendingIceCandidates,
    incomingSessionId,
    isCallee,
    participantName,
    role,
    sendOffer,
    startTimerIfNeeded,
    stopTimer,
  ]);

  const startCallRef = useRef(startCall);
  const teardownRef = useRef(teardown);
  startCallRef.current = startCall;
  teardownRef.current = teardown;

  useEffect(() => {
    isMountedRef.current = true;
    if (visible && VIDEO_CONSULTATION_ENABLED) {
      startCallRef.current();
    }
    return () => {
      isMountedRef.current = false;
      teardownRef.current(true);
    };
  }, [visible, appointmentId]);

  useEffect(() => {
    if (visible && Platform.OS === "web") {
      attachStreams();
    }
  }, [visible, status, attachStreams]);

  if (!VIDEO_CONSULTATION_ENABLED || !visible) {
    return null;
  }

  const toggleMic = () => {
    const next = !micOn;
    setMicOn(next);
    localStreamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = next;
    });
    sendVideoSignal(appointmentId, {
      callSessionId: sessionIdRef.current,
      type: "MEDIA_STATE",
      audioEnabled: next,
      videoEnabled: camOn,
    }).catch(() => {});
  };

  const toggleCam = () => {
    const next = !camOn;
    setCamOn(next);
    localStreamRef.current?.getVideoTracks().forEach((t) => {
      t.enabled = next;
    });
    sendVideoSignal(appointmentId, {
      callSessionId: sessionIdRef.current,
      type: "MEDIA_STATE",
      audioEnabled: micOn,
      videoEnabled: next,
    }).catch(() => {});
  };

  const flipCamera = async () => {
    const nextFacing = facingMode === "user" ? "environment" : "user";
    setFacingMode(nextFacing);

    if (Platform.OS !== "web" || !localStreamRef.current || !pcRef.current) {
      return;
    }

    try {
      const newStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: nextFacing },
        audio: false,
      });
      const newVideoTrack = newStream.getVideoTracks()[0];
      if (!newVideoTrack) return;
      newVideoTrack.enabled = camOn;

      const sender = pcRef.current
        .getSenders()
        .find((s) => s.track && s.track.kind === "video");
      if (sender) {
        await sender.replaceTrack(newVideoTrack);
      }

      const oldTracks = localStreamRef.current.getVideoTracks();
      oldTracks.forEach((t) => {
        localStreamRef.current?.removeTrack(t);
        t.stop();
      });
      localStreamRef.current.addTrack(newVideoTrack);
      attachStreams();
    } catch (err: any) {
      setErrorMsg(err?.message || "Unable to switch camera.");
    }
  };

  const handleEndCall = async () => {
    await teardown(true);
    onClose();
  };

  const mins = String(Math.floor(elapsedSeconds / 60)).padStart(2, "0");
  const secs = String(elapsedSeconds % 60).padStart(2, "0");

  return (
    <Modal visible={visible} animationType="slide" transparent={false}>
      <View style={styles.container}>
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>Video Consultation (Beta)</Text>
            <Text style={styles.subtitle}>
              {participantName} · {status.toUpperCase()} · {mins}:{secs}
            </Text>
          </View>
          <TouchableOpacity onPress={handleEndCall} style={styles.closeBtn}>
            <Ionicons name="close" size={22} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        {errorMsg ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{errorMsg}</Text>
          </View>
        ) : null}

        <View style={styles.videoGrid}>
          {Platform.OS === "web" ? (
            <>
              <video
                ref={(el) => {
                  remoteVideoRef.current = el;
                  if (el && remoteStreamRef.current && el.srcObject !== remoteStreamRef.current) {
                    el.srcObject = remoteStreamRef.current;
                    el.muted = false;
                    el.play?.().catch(() => {});
                  }
                }}
                autoPlay
                playsInline
                style={{
                  display: "block",
                  width: "100%",
                  height: "100%",
                  minHeight: 320,
                  objectFit: "cover",
                  borderRadius: 12,
                  backgroundColor: "#0F172A",
                  zIndex: 1,
                }}
              />
              <video
                ref={(el) => {
                  localVideoRef.current = el;
                  if (el && localStreamRef.current && el.srcObject !== localStreamRef.current) {
                    el.srcObject = localStreamRef.current;
                    el.muted = true;
                    el.play?.().catch(() => {});
                  }
                }}
                autoPlay
                playsInline
                muted
                style={{
                  display: "block",
                  position: "absolute",
                  right: 16,
                  bottom: 16,
                  width: 180,
                  height: 120,
                  objectFit: "cover",
                  transform: "scaleX(-1)",
                  borderRadius: 10,
                  border: "2px solid #FFFFFF",
                  backgroundColor: "#1E293B",
                  zIndex: 20,
                }}
              />
            </>
          ) : (
            <Text style={styles.errorText}>
              Use Web (localhost) or an Android Studio dev build with
              react-native-webrtc.
            </Text>
          )}
        </View>

        <View style={styles.controls}>
          <TouchableOpacity
            onPress={toggleMic}
            style={[styles.controlBtn, !micOn && styles.controlBtnOff]}
          >
            <Ionicons
              name={micOn ? "mic" : "mic-off"}
              size={22}
              color="#FFFFFF"
            />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={toggleCam}
            style={[styles.controlBtn, !camOn && styles.controlBtnOff]}
          >
            <Ionicons
              name={camOn ? "videocam" : "videocam-off"}
              size={22}
              color="#FFFFFF"
            />
          </TouchableOpacity>

          <TouchableOpacity onPress={flipCamera} style={styles.controlBtn}>
            <Ionicons name="camera-reverse" size={22} color="#FFFFFF" />
          </TouchableOpacity>

          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="End Call"
            onPress={handleEndCall}
            style={[styles.controlBtn, styles.endCallBtn]}
          >
            <Ionicons name="call" size={22} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0F172A",
    padding: 16,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  title: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "700",
  },
  subtitle: {
    color: "#94A3B8",
    fontSize: 13,
    marginTop: 2,
  },
  closeBtn: {
    padding: 8,
    borderRadius: 20,
    backgroundColor: "#1E293B",
  },
  errorBox: {
    backgroundColor: "#7F1D1D",
    padding: 10,
    borderRadius: 8,
    marginBottom: 12,
  },
  errorText: {
    color: "#FECACA",
    fontSize: 13,
    textAlign: "center",
  },
  videoGrid: {
    flex: 1,
    width: "100%",
    minHeight: 360,
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: "#020617",
    justifyContent: "center",
    alignItems: "center",
    position: "relative",
  },
  controls: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 16,
    paddingVertical: 16,
  },
  controlBtn: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: "#334155",
    justifyContent: "center",
    alignItems: "center",
  },
  controlBtnOff: {
    backgroundColor: "#B91C1C",
  },
  endCallBtn: {
    backgroundColor: "#DC2626",
  },
});
