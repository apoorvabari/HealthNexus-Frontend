import React, { useState, useEffect, useRef, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  TextInput,
  ScrollView,
  FlatList,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Image,
  useWindowDimensions,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import ChatService, { ChatMessage, ChatContact, AllowedReceiversResponse } from "../../services/ChatService";
import { getUserSession } from "../../storage/AuthStorage";
import { subscribeTopic, unsubscribeTopic } from "../../services/websocket";

interface FloatingChatWidgetProps {
  bottomOffset?: number; // Optional custom bottom offset to sit above bottom navigation bar
}

export const FloatingChatWidget: React.FC<FloatingChatWidgetProps> = ({
  bottomOffset = 85,
}) => {
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const [isOpen, setIsOpen] = useState(false);
  const [sessionUser, setSessionUser] = useState<any>(null);
  const [allowedReceivers, setAllowedReceivers] = useState<AllowedReceiversResponse | null>(null);
  const [activeTab, setActiveTab] = useState<string | null>(null);
  const [selectedContact, setSelectedContact] = useState<ChatContact | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState("");
  const [loadingContacts, setLoadingContacts] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sendingMessage, setSendingMessage] = useState(false);
  const [totalUnread, setTotalUnread] = useState(0);
  const [searchQuery, setSearchQuery] = useState("");

  const flatListRef = useRef<FlatList>(null);

  // Load session
  useEffect(() => {
    getUserSession().then((session) => {
      if (session) {
        setSessionUser(session);
      }
    });
  }, []);

  // Poll / refresh unread count periodically & on mount
  const refreshUnread = async () => {
    const unread = await ChatService.getUnreadCount();
    setTotalUnread(unread);
  };

  useEffect(() => {
    refreshUnread();
    const interval = setInterval(refreshUnread, 12000);
    return () => clearInterval(interval);
  }, []);

  // Subscribe to real-time incoming messages via WebSocket
  useEffect(() => {
    if (!sessionUser?.id) return;
    const chatTopic = `/topic/chat/${sessionUser.id}`;

    const handleIncoming = (incomingMsg: any) => {
      // If current open chat is with sender or recipient, append message
      if (
        selectedContact &&
        (incomingMsg.senderId === selectedContact.id || incomingMsg.recipientId === selectedContact.id)
      ) {
        setMessages((prev) => {
          if (prev.some((m) => m.id === incomingMsg.id)) return prev;
          return [...prev, incomingMsg];
        });
        // Auto mark as read
        if (incomingMsg.senderId === selectedContact.id) {
          void ChatService.markAsRead(selectedContact.id);
        }
      } else {
        // Increment unread count
        setTotalUnread((prev) => prev + 1);
      }

      // Update contact preview in grouped receivers state
      setAllowedReceivers((prev) => {
        if (!prev) return prev;
        const updatedReceivers = { ...prev.receivers };
        for (const role of Object.keys(updatedReceivers)) {
          updatedReceivers[role] = updatedReceivers[role].map((c) => {
            if (c.id === incomingMsg.senderId || c.id === incomingMsg.recipientId) {
              return {
                ...c,
                lastMessage: incomingMsg.message,
                lastMessageTime: formatTime(incomingMsg.createdAt),
                unreadCount:
                  c.id === incomingMsg.senderId && (!selectedContact || selectedContact.id !== c.id)
                    ? c.unreadCount + 1
                    : c.unreadCount,
              };
            }
            return c;
          });
        }
        return { ...prev, receivers: updatedReceivers };
      });
    };

    subscribeTopic(chatTopic, handleIncoming).catch((err) =>
      console.warn("WebSocket chat subscription failed:", err)
    );

    return () => {
      unsubscribeTopic(chatTopic);
    };
  }, [sessionUser?.id, selectedContact?.id]);

  // Load contacts grouped by role when chat modal opens
  const loadContacts = async () => {
    try {
      setLoadingContacts(true);
      const session = await getUserSession();
      if (session) setSessionUser(session);
      const data = await ChatService.getAllowedReceivers();
      setAllowedReceivers(data);
      // Auto-select the first allowed role tab
      if (data.allowedRoles.length > 0) {
        setActiveTab((prev) => prev ?? data.allowedRoles[0]);
      }
      // Compute total unread across all groups
      const unread = Object.values(data.receivers)
        .flat()
        .reduce((acc, c) => acc + (c.unreadCount || 0), 0);
      setTotalUnread(unread);
    } catch (err) {
      console.warn("Error fetching contacts:", err);
    } finally {
      setLoadingContacts(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      void loadContacts();
    }
  }, [isOpen]);

  // Load messages when a contact is selected
  const openConversation = async (contact: ChatContact) => {
    setSelectedContact(contact);
    setMessages([]); // Clear the previous conversation immediately.
    setLoadingMessages(true);

    // 1. Optimistically clear unread count for this contact in grouped receivers state immediately
    const contactUnread = contact.unreadCount || 0;
    setAllowedReceivers((prev) => {
      if (!prev) return prev;
      const updatedReceivers = { ...prev.receivers };
      for (const role of Object.keys(updatedReceivers)) {
        updatedReceivers[role] = updatedReceivers[role].map((c) =>
          c.id === contact.id ? { ...c, unreadCount: 0 } : c
        );
      }
      return { ...prev, receivers: updatedReceivers };
    });

    // 2. Optimistically decrement total unread count immediately
    if (contactUnread > 0) {
      setTotalUnread((prev) => Math.max(0, prev - contactUnread));
    }

    // 3. Immediately dispatch API call to mark conversation as read
    try {
      void ChatService.markConversationAsRead(contact.id);
    } catch (err) {
      console.warn("Error marking conversation as read:", err);
    }

    // 4. Fetch conversation history and synchronize unread count
    try {
      const session = await getUserSession();
      if (session) setSessionUser(session);
      const history = await ChatService.getConversation(contact.id);
      setMessages(history);
      void refreshUnread();
    } catch (err) {
      console.warn("Error fetching conversation:", err);
    } finally {
      setLoadingMessages(false);
    }
  };

  // Send message
  const handleSend = async () => {
    if (!selectedContact || !inputText.trim() || sendingMessage) return;
    const text = inputText.trim();
    setInputText("");
    setSendingMessage(true);

    try {
      const sent = await ChatService.sendMessage({
        recipientId: selectedContact.id,
        message: text,
      });

      setMessages((prev) => {
        if (prev.some((m) => m.id === sent.id)) return prev;
        return [...prev, sent];
      });

      // Update last message preview in grouped receivers state
      setAllowedReceivers((prev) => {
        if (!prev) return prev;
        const updatedReceivers = { ...prev.receivers };
        for (const role of Object.keys(updatedReceivers)) {
          updatedReceivers[role] = updatedReceivers[role].map((c) =>
            c.id === selectedContact.id
              ? { ...c, lastMessage: text, lastMessageTime: formatTime(sent.createdAt) }
              : c
          );
        }
        return { ...prev, receivers: updatedReceivers };
      });

      // Auto scroll down
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 100);
    } catch (err) {
      console.warn("Failed to send message:", err);
      setInputText(text); // restore on error
    } finally {
      setSendingMessage(false);
    }
  };

  // Ordered tabs and per-tab contact counts derived from the API response
  const allowedRoleTabs: string[] = allowedReceivers?.allowedRoles ?? [];

  // Contacts for the active tab, filtered by search query
  const filteredContacts = useMemo(() => {
    if (!allowedReceivers || !activeTab) return [];
    const tabContacts = allowedReceivers.receivers[activeTab] ?? [];
    if (!searchQuery.trim()) return tabContacts;
    const q = searchQuery.toLowerCase();
    return tabContacts.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        (c.extraInfo && c.extraInfo.toLowerCase().includes(q))
    );
  }, [allowedReceivers, activeTab, searchQuery]);

  // Unread count per tab for badge rendering
  const tabUnreadCounts = useMemo(() => {
    if (!allowedReceivers) return {} as Record<string, number>;
    const result: Record<string, number> = {};
    for (const role of allowedRoleTabs) {
      result[role] = (allowedReceivers.receivers[role] ?? []).reduce(
        (acc, c) => acc + (c.unreadCount || 0),
        0
      );
    }
    return result;
  }, [allowedReceivers, allowedRoleTabs]);

  // Date divider grouping helper
  const groupedMessages = useMemo(() => {
    const list: Array<{ type: "date" | "message"; date?: string; item?: ChatMessage }> = [];
    let lastDateStr = "";

    messages.forEach((msg) => {
      const msgDateStr = formatDateHeading(msg.createdAt);
      if (msgDateStr !== lastDateStr) {
        list.push({ type: "date", date: msgDateStr });
        lastDateStr = msgDateStr;
      }
      list.push({ type: "message", item: msg });
    });

    return list;
  }, [messages]);

  // Dynamic responsive dimensions with equal spacing on left, right, and bottom
  const responsiveDimensions = useMemo(() => {
    // Gap constant to ensure equal margins on left, right, and bottom
    const gap = windowWidth < 480 ? 12 : windowWidth < 1024 ? 16 : 20;

    // Calculate maximum available width after equal left and right gaps
    const maxAvailableWidth = windowWidth - gap * 2;

    // Target width bounded by responsive max caps
    const targetWidth = Math.min(
      maxAvailableWidth,
      windowWidth < 640 ? 380 : windowWidth < 1024 ? 360 : 360
    );

    // Dynamic proportional height respecting viewport
    const targetHeight = Math.min(
      windowHeight - gap * 2 - 40,
      windowWidth < 640 ? Math.max(windowHeight * 0.74, 430) : 530
    );

    return {
      width: targetWidth,
      height: targetHeight,
      maxHeight: windowHeight - gap * 2,
      borderRadius: 20,
      marginHorizontal: gap,
      marginBottom: gap,
    };
  }, [windowWidth, windowHeight]);

  return (
    <>
      {/* Floating Action Button (Always on bottom right corner, above bottom bar) */}
      <TouchableOpacity
        style={[
          styles.floatingBtn,
          {
            bottom: bottomOffset,
          },
        ]}
        onPress={() => setIsOpen(true)}
        activeOpacity={0.85}
      >
        <LinearGradient
          colors={["#2563EB", "#1D4ED8"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.floatingGradient}
        >
          <Ionicons name="chatbubbles" size={26} color="#FFFFFF" />
          {totalUnread > 0 && (
            <View style={styles.unreadBadge}>
              <Text style={styles.unreadBadgeText}>
                {totalUnread > 99 ? "99+" : totalUnread}
              </Text>
            </View>
          )}
        </LinearGradient>
      </TouchableOpacity>

      {/* Messaging Modal Box */}
      <Modal
        visible={isOpen}
        transparent={true}
        animationType={Platform.OS === "web" ? "fade" : "slide"}
        onRequestClose={() => {
          setIsOpen(false);
          setSelectedContact(null);
          setMessages([]);
        }}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => {
              setIsOpen(false);
              setSelectedContact(null);
              setMessages([]);
            }}
          />
          <View style={[styles.chatContainer, responsiveDimensions]}>
            {/* Header */}
            <View style={styles.chatHeader}>
              {selectedContact ? (
                <View style={styles.chatHeaderLeft}>
                  <TouchableOpacity
                    style={styles.backBtn}
                    onPress={() => {
                      setSelectedContact(null);
                      setMessages([]);
                    }}
                    activeOpacity={0.7}
                  >
                    <Ionicons name="chevron-back" size={22} color="#0F172A" />
                  </TouchableOpacity>
                  <View style={styles.avatarMini}>
                    {selectedContact.avatar ? (
                      <Image source={{ uri: selectedContact.avatar }} style={styles.avatarMiniImg} />
                    ) : (
                      <Text style={styles.avatarMiniText}>
                        {(selectedContact.name || "U")[0].toUpperCase()}
                      </Text>
                    )}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.chatHeaderName} numberOfLines={1}>
                      {selectedContact.name}
                    </Text>
                    <Text style={styles.chatHeaderSub} numberOfLines={1}>
                      <Text style={{ fontWeight: "700", color: getRoleBadgeColor(selectedContact.role) }}>
                        [{selectedContact.role}]
                      </Text>{" "}
                      {selectedContact.isBlocked && (
                        <Text style={{ fontWeight: "800", color: "#EF4444" }}>[BLOCKED] </Text>
                      )}
                      {selectedContact.extraInfo || selectedContact.email}
                    </Text>
                  </View>
                </View>
              ) : (
                <View style={styles.chatHeaderLeft}>
                  <View style={styles.headerIconCircle}>
                    <Ionicons name="chatbubbles-outline" size={20} color="#2563EB" />
                  </View>
                  <View>
                    <Text style={styles.chatHeaderTitle}>Team & Patient Messaging</Text>
                    <Text style={styles.chatHeaderDesc}>Chat with Doctor, Receptionist, Patient or Admin</Text>
                  </View>
                </View>
              )}

              {/* Close Button */}
              <TouchableOpacity
                style={styles.closeBtn}
                onPress={() => {
                  setIsOpen(false);
                  setSelectedContact(null);
                  setMessages([]);
                }}
                activeOpacity={0.7}
              >
                <Ionicons name="close" size={22} color="#64748B" />
              </TouchableOpacity>
            </View>

            {/* Content Area */}
            {!selectedContact ? (
              /* Contacts List View */
              <View style={styles.contactsView}>
                {/* Search Bar */}
                <View style={styles.searchBox}>
                  <Ionicons name="search" size={18} color="#94A3B8" />
                  <TextInput
                    style={styles.searchInput}
                    placeholder="Search by name, role, department..."
                    placeholderTextColor="#94A3B8"
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                  />
                  {searchQuery.length > 0 && (
                    <TouchableOpacity onPress={() => setSearchQuery("")}>
                      <Ionicons name="close-circle" size={18} color="#94A3B8" />
                    </TouchableOpacity>
                  )}
                </View>

                {/* Role Tabs — one per allowed receiver role, with contact count & unread badge */}
                <View style={styles.filterRow}>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ gap: 6, paddingHorizontal: 16, alignItems: "center" }}
                  >
                    {allowedRoleTabs.map((role) => {
                      const isActive = activeTab === role;
                      const tabCount = allowedReceivers?.receivers[role]?.length ?? 0;
                      const tabUnread = tabUnreadCounts[role] ?? 0;
                      return (
                        <TouchableOpacity
                          key={role}
                          style={[
                            styles.roleChip,
                            isActive && styles.roleChipActive,
                          ]}
                          onPress={() => { setActiveTab(role); setSearchQuery(""); }}
                          activeOpacity={0.8}
                        >
                          <Text
                            style={[
                              styles.roleChipText,
                              isActive && styles.roleChipTextActive,
                            ]}
                          >
                            {getRoleTabLabel(role)}
                          </Text>
                          {/* Category Unread Badge (only visible if there are unread messages in this category) */}
                          {tabUnread > 0 && (
                            <View
                              style={[
                                styles.tabUnreadBadge,
                                isActive && styles.tabUnreadBadgeActive,
                              ]}
                            >
                              <Text
                                style={[
                                  styles.tabUnreadBadgeText,
                                  isActive && styles.tabUnreadBadgeTextActive,
                                ]}
                              >
                                {tabUnread > 99 ? "99+" : tabUnread}
                              </Text>
                            </View>
                          )}
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>

                {/* Contact List */}
                {loadingContacts ? (
                  <View style={styles.loadingBox}>
                    <ActivityIndicator size="small" color="#2563EB" />
                    <Text style={styles.loadingText}>Loading contacts...</Text>
                  </View>
                ) : filteredContacts.length === 0 ? (
                  <View style={styles.emptyContactsBox}>
                    <Ionicons name="people-outline" size={44} color="#CBD5E1" />
                    <Text style={styles.emptyContactsTitle}>No Contacts Found</Text>
                    <Text style={styles.emptyContactsDesc}>
                      {searchQuery
                        ? "No contacts matched your search query."
                        : "No active users available to message right now."}
                    </Text>
                  </View>
                ) : (
                  <FlatList
                    data={filteredContacts}
                    keyExtractor={(item) => item.id}
                    contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 20 }}
                    renderItem={({ item }) => (
                      <TouchableOpacity
                        style={styles.contactItem}
                        onPress={() => openConversation(item)}
                        activeOpacity={0.7}
                      >
                        <View style={styles.contactAvatar}>
                          {item.avatar ? (
                            <Image source={{ uri: item.avatar }} style={styles.contactAvatarImg} />
                          ) : (
                            <Text style={styles.contactAvatarText}>
                              {(item.name || "U")[0].toUpperCase()}
                            </Text>
                          )}
                          {item.isOnline !== undefined ? (
                            <View
                              style={[
                                styles.presenceDot,
                                { backgroundColor: item.isOnline ? "#10B981" : "#94A3B8" },
                              ]}
                            />
                          ) : item.unreadCount > 0 ? (
                            <View style={styles.unreadBadgeDot} />
                          ) : null}
                        </View>

                        <View style={styles.contactInfo}>
                          <View style={styles.contactTopRow}>
                            <View style={styles.contactNameRow}>
                              <Text style={styles.contactName} numberOfLines={1}>
                                {item.name}
                              </Text>
                              {/* Role pill chip */}
                              <View
                                style={[
                                  styles.rolePill,
                                  { backgroundColor: getRoleBadgeColor(item.role) + "22" },
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.rolePillText,
                                    { color: getRoleBadgeColor(item.role) },
                                  ]}
                                >
                                  {item.role.charAt(0) + item.role.slice(1).toLowerCase()}
                                </Text>
                              </View>
                              {item.isBlocked && (
                                <View style={styles.blockedBadge}>
                                  <Text style={styles.blockedBadgeText}>BLOCKED</Text>
                                </View>
                              )}
                            </View>
                            {item.lastMessageTime && (
                              <Text style={styles.contactTime}>{item.lastMessageTime}</Text>
                            )}
                          </View>

                          <View style={styles.contactBottomRow}>
                            <Text
                              style={[
                                styles.contactLastMsg,
                                item.unreadCount > 0 && styles.contactLastMsgUnread,
                              ]}
                              numberOfLines={1}
                            >
                              {item.lastMessage || item.extraInfo || item.email}
                            </Text>
                            {item.unreadCount > 0 && (
                              <View style={styles.itemUnreadBadge}>
                                <Text style={styles.itemUnreadBadgeText}>
                                  {item.unreadCount}
                                </Text>
                              </View>
                            )}
                          </View>
                        </View>
                      </TouchableOpacity>
                    )}
                  />
                )}
              </View>
            ) : (
              /* Active Conversation View */
              <View style={styles.conversationView}>
                {loadingMessages ? (
                  <View style={styles.loadingBox}>
                    <ActivityIndicator size="small" color="#2563EB" />
                    <Text style={styles.loadingText}>Loading conversation history...</Text>
                  </View>
                ) : messages.length === 0 ? (
                  <View style={styles.emptyChatBox}>
                    <View style={styles.emptyChatIconBox}>
                      <Ionicons name="chatbubble-ellipses-outline" size={36} color="#3B82F6" />
                    </View>
                    <Text style={styles.emptyChatTitle}>Start a Conversation</Text>
                    <Text style={styles.emptyChatDesc}>
                      Send a secure message to {selectedContact.name} ({selectedContact.role}). Messages are saved and synced across portals in real time.
                    </Text>
                  </View>
                ) : (
                  <FlatList
                    ref={flatListRef}
                    data={groupedMessages}
                    keyExtractor={(_, index) => String(index)}
                    contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 12, gap: 10 }}
                    onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
                    renderItem={({ item }) => {
                      if (item.type === "date") {
                        return (
                          <View style={styles.dateHeaderRow}>
                            <View style={styles.dateHeaderBadge}>
                              <Text style={styles.dateHeaderText}>{item.date}</Text>
                            </View>
                          </View>
                        );
                      }

                      const msg = item.item!;
                      const currentUserId = sessionUser?.id || sessionUser?.userId;
                      const isMe =
                        (currentUserId && String(msg.senderId) === String(currentUserId)) ||
                        (selectedContact && String(msg.recipientId) === String(selectedContact.id)) ||
                        (selectedContact && String(msg.senderId) !== String(selectedContact.id));

                      return (
                        <View
                          style={[
                            styles.messageRow,
                            isMe ? styles.messageRowRight : styles.messageRowLeft,
                          ]}
                        >
                          <View
                            style={[
                              styles.messageBubble,
                              isMe ? styles.messageBubbleMe : styles.messageBubbleOther,
                            ]}
                          >
                            <Text
                              style={[
                                styles.messageText,
                                isMe ? styles.messageTextMe : styles.messageTextOther,
                              ]}
                            >
                              {msg.message}
                            </Text>

                            {/* Timing on right side of message */}
                            <View style={styles.messageFooterRow}>
                              <Text
                                style={[
                                  styles.messageTimeText,
                                  isMe ? styles.messageTimeTextMe : styles.messageTimeTextOther,
                                ]}
                              >
                                {formatTime(msg.createdAt)}
                              </Text>
                              {isMe && (
                                <Ionicons
                                  name={msg.isRead ? "checkmark-done" : "checkmark"}
                                  size={13}
                                  color={msg.isRead ? "#60A5FA" : "#CBD5E1"}
                                  style={{ marginLeft: 3 }}
                                />
                              )}
                            </View>
                          </View>
                        </View>
                      );
                    }}
                  />
                )}

                {/* Message Input Bar */}
                <View style={styles.inputBar}>
                  <TextInput
                    style={styles.messageTextInput}
                    placeholder={`Message ${selectedContact.name}...`}
                    placeholderTextColor="#94A3B8"
                    value={inputText}
                    onChangeText={setInputText}
                    multiline
                    maxLength={2000}
                  />

                  <TouchableOpacity
                    style={[
                      styles.sendBtn,
                      (!inputText.trim() || sendingMessage) && styles.sendBtnDisabled,
                    ]}
                    onPress={handleSend}
                    disabled={!inputText.trim() || sendingMessage}
                    activeOpacity={0.8}
                  >
                    {sendingMessage ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Ionicons name="send" size={17} color="#FFFFFF" />
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
};

// Helpers for formatted date and time
function formatTime(timestamp?: string): string {
  if (!timestamp) return "";
  try {
    const d = new Date(timestamp);
    if (isNaN(d.getTime())) return "";
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: true });
  } catch {
    return "";
  }
}

function formatDateHeading(timestamp?: string): string {
  if (!timestamp) return "Today";
  try {
    const d = new Date(timestamp);
    if (isNaN(d.getTime())) return "Today";
    const today = new Date();
    const yesterday = new Date();
    yesterday.setDate(today.getDate() - 1);

    if (d.toDateString() === today.toDateString()) {
      return "Today";
    }
    if (d.toDateString() === yesterday.toDateString()) {
      return "Yesterday";
    }
    return d.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: d.getFullYear() !== today.getFullYear() ? "numeric" : undefined,
    });
  } catch {
    return "Today";
  }
}

function getRoleBadgeColor(role?: string): string {
  switch (role?.toUpperCase()) {
    case "DOCTOR":
      return "#2563EB"; // Blue
    case "RECEPTIONIST":
      return "#0D9488"; // Teal
    case "PATIENT":
      return "#16A34A"; // Green
    case "ADMIN":
    case "SUPER_ADMIN":
      return "#7C3AED"; // Purple
    default:
      return "#64748B";
  }
}

function getRoleTabLabel(role: string): string {
  switch (role.toUpperCase()) {
    case "DOCTOR":       return "Doctor";
    case "PATIENT":      return "Patient";
    case "RECEPTIONIST": return "Reception";
    case "ADMIN":        return "Admin";
    case "SUPER_ADMIN":  return "Admin";
    default:             return role.charAt(0) + role.slice(1).toLowerCase();
  }
}

const styles = StyleSheet.create({
  floatingBtn: {
    position: "absolute",
    right: 18,
    zIndex: 9999,
    shadowColor: "#1D4ED8",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 8,
  },
  floatingGradient: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: "center",
    alignItems: "center",
    position: "relative",
  },
  unreadBadge: {
    position: "absolute",
    top: -3,
    right: -3,
    backgroundColor: "#EF4444",
    borderRadius: 12,
    minWidth: 22,
    height: 22,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 5,
    borderWidth: 2,
    borderColor: "#FFFFFF",
  },
  unreadBadgeText: {
    color: "#FFFFFF",
    fontSize: 10,
    fontWeight: "800",
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.45)",
    justifyContent: "flex-end",
    alignItems: Platform.OS === "web" ? "flex-end" : "center",
    padding: 0,
  },
  chatContainer: {
    backgroundColor: "#FFFFFF",
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.16,
    shadowRadius: 18,
    elevation: 16,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    display: "flex",
    flexDirection: "column",
  },

  chatHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
    backgroundColor: "#FFFFFF",
  },
  chatHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
  },
  backBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#F1F5F9",
    justifyContent: "center",
    alignItems: "center",
  },
  headerIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#EFF6FF",
    justifyContent: "center",
    alignItems: "center",
  },
  chatHeaderTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: "#0F172A",
  },
  chatHeaderDesc: {
    fontSize: 11,
    color: "#64748B",
    marginTop: 1,
  },
  chatHeaderName: {
    fontSize: 14,
    fontWeight: "800",
    color: "#0F172A",
  },
  chatHeaderSub: {
    fontSize: 11,
    color: "#64748B",
    marginTop: 1,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#F8FAFC",
    justifyContent: "center",
    alignItems: "center",
    marginLeft: 8,
  },

  avatarMini: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#DBEAFE",
    justifyContent: "center",
    alignItems: "center",
    overflow: "hidden",
  },
  avatarMiniImg: {
    width: 34,
    height: 34,
    borderRadius: 17,
  },
  avatarMiniText: {
    fontSize: 13,
    fontWeight: "800",
    color: "#1D4ED8",
  },

  contactsView: {
    flex: 1,
    backgroundColor: "#F8FAFC",
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: "#0F172A",
    padding: 0,
  },
  filterRow: {
    marginBottom: 8,
  },
  roleChip: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 16,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    gap: 5,
    position: "relative",
  },
  roleChipActive: {
    backgroundColor: "#2563EB",
    borderColor: "#2563EB",
  },
  roleChipText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#64748B",
  },
  roleChipTextActive: {
    color: "#FFFFFF",
  },
  roleChipCount: {
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: "#F1F5F9",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 4,
  },
  roleChipCountActive: {
    backgroundColor: "rgba(255,255,255,0.25)",
  },
  roleChipCountText: {
    fontSize: 10,
    fontWeight: "800",
    color: "#64748B",
  },
  roleChipCountTextActive: {
    color: "#FFFFFF",
  },
  tabUnreadBadge: {
    backgroundColor: "#EF4444",
    borderRadius: 8,
    minWidth: 16,
    height: 16,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 4,
    marginLeft: 2,
  },
  tabUnreadBadgeActive: {
    backgroundColor: "#FFFFFF",
  },
  tabUnreadBadgeText: {
    color: "#FFFFFF",
    fontSize: 9,
    fontWeight: "800",
  },
  tabUnreadBadgeTextActive: {
    color: "#2563EB",
  },

  loadingBox: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
    padding: 24,
  },
  loadingText: {
    fontSize: 12,
    color: "#64748B",
  },
  emptyContactsBox: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 30,
    gap: 8,
  },
  emptyContactsTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: "#334155",
  },
  emptyContactsDesc: {
    fontSize: 12,
    color: "#64748B",
    textAlign: "center",
    lineHeight: 18,
  },

  contactItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    padding: 12,
    borderRadius: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: "#F1F5F9",
    gap: 12,
  },
  contactAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#EFF6FF",
    justifyContent: "center",
    alignItems: "center",
    position: "relative",
  },
  contactAvatarImg: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  contactAvatarText: {
    fontSize: 16,
    fontWeight: "800",
    color: "#2563EB",
  },
  unreadBadgeDot: {
    position: "absolute",
    bottom: -1,
    right: -1,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: "#EF4444",
    borderWidth: 2,
    borderColor: "#FFFFFF",
  },
  presenceDot: {
    position: "absolute",
    bottom: -1,
    right: -1,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: "#FFFFFF",
  },
  contactInfo: {
    flex: 1,
  },
  contactTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
  },
  contactName: {
    fontSize: 14,
    fontWeight: "700",
    color: "#0F172A",
    flexShrink: 1,
    paddingRight: 4,
  },
  contactNameRow: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    flexWrap: "nowrap",
    marginRight: 4,
    gap: 4,
    overflow: "hidden",
  },
  rolePill: {
    borderRadius: 6,
    paddingHorizontal: 5,
    paddingVertical: 2,
  },
  rolePillText: {
    fontSize: 10,
    fontWeight: "700",
  },
  blockedBadge: {
    borderRadius: 6,
    paddingHorizontal: 5,
    paddingVertical: 2,
    backgroundColor: "#FEE2E2",
    borderWidth: 1,
    borderColor: "#FECACA",
  },
  blockedBadgeText: {
    fontSize: 9,
    fontWeight: "800",
    color: "#DC2626",
    letterSpacing: 0.3,
  },
  contactTime: {
    fontSize: 11,
    color: "#94A3B8",
  },
  contactBottomRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  contactLastMsg: {
    fontSize: 12,
    color: "#64748B",
    flex: 1,
    paddingRight: 6,
  },
  contactLastMsgUnread: {
    fontWeight: "700",
    color: "#0F172A",
  },
  itemUnreadBadge: {
    backgroundColor: "#2563EB",
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 4,
  },
  itemUnreadBadgeText: {
    fontSize: 10,
    fontWeight: "800",
    color: "#FFFFFF",
  },

  conversationView: {
    flex: 1,
    backgroundColor: "#F8FAFC",
  },
  emptyChatBox: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 30,
    gap: 8,
  },
  emptyChatIconBox: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "#EFF6FF",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 6,
  },
  emptyChatTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#0F172A",
  },
  emptyChatDesc: {
    fontSize: 12,
    color: "#64748B",
    textAlign: "center",
    lineHeight: 18,
  },

  dateHeaderRow: {
    alignItems: "center",
    marginVertical: 8,
  },
  dateHeaderBadge: {
    backgroundColor: "#E2E8F0",
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 10,
  },
  dateHeaderText: {
    fontSize: 10,
    fontWeight: "700",
    color: "#475569",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },

  messageRow: {
    flexDirection: "row",
    marginVertical: 3,
  },
  messageRowRight: {
    justifyContent: "flex-end",
  },
  messageRowLeft: {
    justifyContent: "flex-start",
  },
  messageBubble: {
    maxWidth: "78%",
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 6,
    borderRadius: 16,
  },
  messageBubbleMe: {
    backgroundColor: "#2563EB",
    borderBottomRightRadius: 4,
  },
  messageBubbleOther: {
    backgroundColor: "#FFFFFF",
    borderBottomLeftRadius: 4,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  messageText: {
    fontSize: 13,
    lineHeight: 19,
  },
  messageTextMe: {
    color: "#FFFFFF",
  },
  messageTextOther: {
    color: "#0F172A",
  },
  messageFooterRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    marginTop: 4,
  },
  messageTimeText: {
    fontSize: 10,
  },
  messageTimeTextMe: {
    color: "rgba(255, 255, 255, 0.75)",
  },
  messageTimeTextOther: {
    color: "#94A3B8",
  },

  inputBar: {
    flexDirection: "row",
    alignItems: "flex-end",
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: "#E2E8F0",
    gap: 8,
  },
  messageTextInput: {
    flex: 1,
    backgroundColor: "#F1F5F9",
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingTop: 8,
    paddingBottom: 8,
    maxHeight: 100,
    fontSize: 13,
    color: "#0F172A",
  },
  sendBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#2563EB",
    justifyContent: "center",
    alignItems: "center",
  },
  sendBtnDisabled: {
    backgroundColor: "#94A3B8",
    opacity: 0.6,
  },
});

export default FloatingChatWidget;
