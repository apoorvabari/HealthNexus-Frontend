import React from "react";
import { View, Text, StyleSheet, TouchableOpacity, StyleProp, ViewStyle } from "react-native";
import { Ionicons } from "@expo/vector-icons";

export interface InlineAlertProps {
  type?: "error" | "warning" | "info" | "success";
  message?: string | null;
  title?: string;
  onDismiss?: () => void;
  style?: StyleProp<ViewStyle>;
}

export const InlineAlert: React.FC<InlineAlertProps> = ({
  type = "error",
  message,
  title,
  onDismiss,
  style,
}) => {
  if (!message) return null;

  const config = {
    error: {
      bg: "#FEF2F2",
      border: "#F87171",
      textColor: "#991B1B",
      titleColor: "#7F1D1D",
      iconName: "alert-circle" as const,
      iconColor: "#DC2626",
    },
    warning: {
      bg: "#FFFBEB",
      border: "#FBBF24",
      textColor: "#92400E",
      titleColor: "#78350F",
      iconName: "warning" as const,
      iconColor: "#D97706",
    },
    info: {
      bg: "#EFF6FF",
      border: "#60A5FA",
      textColor: "#1E40AF",
      titleColor: "#1E3A8A",
      iconName: "information-circle" as const,
      iconColor: "#2563EB",
    },
    success: {
      bg: "#ECFDF5",
      border: "#34D399",
      textColor: "#065F46",
      titleColor: "#064E3B",
      iconName: "checkmark-circle" as const,
      iconColor: "#059669",
    },
  }[type];

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: config.bg,
          borderColor: config.border,
        },
        style,
      ]}
      accessibilityRole="alert"
    >
      <Ionicons
        name={config.iconName}
        size={20}
        color={config.iconColor}
        style={styles.icon}
      />
      <View style={styles.content}>
        {title ? (
          <Text style={[styles.title, { color: config.titleColor }]}>
            {title}
          </Text>
        ) : null}
        <Text style={[styles.message, { color: config.textColor }]}>
          {message}
        </Text>
      </View>
      {onDismiss ? (
        <TouchableOpacity
          onPress={onDismiss}
          style={styles.dismissBtn}
          accessibilityLabel="Dismiss alert"
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Ionicons name="close" size={18} color={config.textColor} />
        </TouchableOpacity>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "flex-start",
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 14,
    width: "100%",
  },
  icon: {
    marginRight: 10,
    marginTop: 1,
  },
  content: {
    flex: 1,
  },
  title: {
    fontSize: 13,
    fontWeight: "700",
    marginBottom: 2,
  },
  message: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "500",
  },
  dismissBtn: {
    marginLeft: 8,
    padding: 2,
  },
});

export default InlineAlert;
