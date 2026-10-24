import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import React, { useEffect, useState } from "react";
import {
  Animated,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AdminTheme } from "../../constants/adminTheme";
import type { TabType } from "./AdminHeader";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

interface OverviewTabProps {
  onTabChange?: (tab: TabType) => void;
}

export default function OverviewTab({ onTabChange }: OverviewTabProps) {
  const { width: windowWidth } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  // Animations
  const [fadeAnim] = useState(() => new Animated.Value(0));
  const [slideAnim] = useState(() => new Animated.Value(30));

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 500,
        useNativeDriver: Platform.OS !== "web",
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 500,
        useNativeDriver: Platform.OS !== "web",
      }),
    ]).start();
  }, [fadeAnim, slideAnim]);

  const HoverCard = ({ children, style, onPress }: any) => {
    const scale = new Animated.Value(1);
    return (
      <AnimatedPressable
        onPress={onPress}
        onPressIn={() =>
          Animated.spring(scale, {
            toValue: 0.97,
            useNativeDriver: Platform.OS !== "web",
          }).start()
        }
        onPressOut={() =>
          Animated.spring(scale, {
            toValue: 1,
            useNativeDriver: Platform.OS !== "web",
          }).start()
        }
        style={[style, { transform: [{ scale }] }]}
      >
        {children}
      </AnimatedPressable>
    );
  };

  const actionItems = [
    {
      id: "add-hospital",
      title: "Add Hospital",
      subtitle: "Register a new hospital and configure details",
      bgColor: "#ECFDF5",
      borderColor: "#D1FAE5",
      iconBg: "#A7F3D0",
      icon: <Ionicons name="medkit" size={20} color="#059669" />,
      arrowColor: "#059669",
      targetTab: "HOSPITALS" as TabType,
    },
    {
      id: "add-department",
      title: "Add Department",
      subtitle: "Create and manage departments",
      bgColor: "#F5F3FF",
      borderColor: "#EDE9FE",
      iconBg: "#DDD6FE",
      icon: <MaterialCommunityIcons name="sitemap" size={20} color="#7C3AED" />,
      arrowColor: "#7C3AED",
      targetTab: "DEPARTMENTS" as TabType,
    },
    {
      id: "view-doctors",
      title: "Doctors",
      subtitle: "Review doctor user accounts and profiles",
      bgColor: "#ECFEFF",
      borderColor: "#CFFAFE",
      iconBg: "#A5F3FC",
      icon: <Ionicons name="medkit" size={20} color="#0891B2" />,
      arrowColor: "#0891B2",
      targetTab: "USERS" as TabType,
    },
    {
      id: "user-accounts",
      title: "User Accounts",
      subtitle: "View user profiles and manage account statuses",
      bgColor: "#FFF1F2",
      borderColor: "#FFE4E6",
      iconBg: "#FCE7F3",
      icon: <Ionicons name="people" size={20} color="#E11D48" />,
      arrowColor: "#E11D48",
      targetTab: "USERS" as TabType,
    },
    {
      id: "view-hospitals",
      title: "View Hospitals",
      subtitle: "Manage hospital details and status",
      bgColor: "#F0F9FF",
      borderColor: "#E0F2FE",
      iconBg: "#BAE6FD",
      icon: <Ionicons name="eye" size={20} color="#0284C7" />,
      arrowColor: "#0284C7",
      targetTab: "HOSPITALS" as TabType,
    },
    {
      id: "view-departments",
      title: "View Departments",
      subtitle: "Explore department information",
      bgColor: "#FAF5FF",
      borderColor: "#F3E8FF",
      iconBg: "#E9D5FF",
      icon: <MaterialCommunityIcons name="sitemap" size={20} color="#9333EA" />,
      arrowColor: "#9333EA",
      targetTab: "DEPARTMENTS" as TabType,
    },
    {
      id: "manage-users",
      title: "Manage Users",
      subtitle: "View, edit and manage user accounts",
      bgColor: "#ECFDF5",
      borderColor: "#D1FAE5",
      iconBg: "#A7F3D0",
      icon: <Ionicons name="people" size={20} color="#059669" />,
      arrowColor: "#059669",
      targetTab: "USERS" as TabType,
    },
  ];

  // Responsive Grid Calculations based on Android Screen Widths
  const isCompactScreen = windowWidth < 360;
  const isTabletScreen = windowWidth >= 680;

  const cardWidth = isCompactScreen ? "100%" : isTabletScreen ? "31.5%" : "48.5%";

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[
        styles.scrollContent,
        { paddingBottom: 100 + insets.bottom },
      ]}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      <Animated.View
        style={[
          styles.sectionCard,
          { opacity: fadeAnim, transform: [{ translateY: slideAnim }] },
        ]}
      >
        {/* Header with Lightning Badge */}
        <View style={styles.sectionHeader}>
          <View style={styles.flashIconBox}>
            <Ionicons name="flash" size={18} color="#0F172A" />
          </View>
          <View style={styles.headerTextGroup}>
            <Text style={styles.sectionTitle} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>
              Quick Actions
            </Text>
            <Text style={styles.sectionSubtitle} numberOfLines={2}>
              Access key features and manage your system
            </Text>
          </View>
        </View>

        {/* Dynamic Responsive Grid */}
        <View style={styles.quickActionsGrid}>
          {actionItems.map((item) => (
            <HoverCard
              key={item.id}
              style={[
                styles.actionCard,
                {
                  width: cardWidth,
                  backgroundColor: item.bgColor,
                  borderColor: item.borderColor,
                },
              ]}
              onPress={() => onTabChange?.(item.targetTab)}
            >
              <View style={styles.actionCardHeader}>
                <View style={[styles.actionIconBox, { backgroundColor: item.iconBg }]}>
                  {item.icon}
                </View>
                <Ionicons name="arrow-forward" size={16} color={item.arrowColor} />
              </View>

              <View style={styles.actionCardBody}>
                <Text
                  style={styles.actionCardTitle}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.85}
                >
                  {item.title}
                </Text>
                <Text style={styles.actionCardSubtitle} numberOfLines={2}>
                  {item.subtitle}
                </Text>
              </View>
            </HoverCard>
          ))}
        </View>
      </Animated.View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 16,
  },
  scrollContent: {
    flexGrow: 1,
    paddingTop: 8,
  },
  sectionCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    padding: 16,
    borderWidth: 1,
    borderColor: "rgba(226, 232, 240, 0.7)",
    ...AdminTheme.shadows.medium,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
  },
  flashIconBox: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#E0F2FE",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  headerTextGroup: {
    flex: 1,
    flexShrink: 1,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#0F172A",
  },
  sectionSubtitle: {
    fontSize: 12,
    color: "#64748B",
    marginTop: 2,
  },
  quickActionsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 12,
  },
  actionCard: {
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    minHeight: 115,
    flexGrow: 1,
    justifyContent: "space-between",
  },
  actionCardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  actionIconBox: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
  },
  actionCardBody: {
    flex: 1,
    justifyContent: "flex-end",
  },
  actionCardTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: "#0F172A",
    marginBottom: 3,
  },
  actionCardSubtitle: {
    fontSize: 11,
    lineHeight: 15,
    color: "#64748B",
    fontWeight: "500",
    flexShrink: 1,
  },
});