import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  StatusBar,
  Animated,
  Dimensions,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";

const { height } = Dimensions.get("window");

const SlideInCard = ({ item, index, onPress }: any) => {
  const [slideAnim] = useState(() => new Animated.Value(index % 2 === 0 ? -100 : 100));
  const [fadeAnim] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.parallel([
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 800,
        delay: index * 250,
        useNativeDriver: Platform.OS !== "web",
      }),
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 800,
        delay: index * 250,
        useNativeDriver: Platform.OS !== "web",
      }),
    ]).start();
  }, [slideAnim, fadeAnim, index]);

  return (
    <Animated.View
      style={[
        styles.cardContainer,
        {
          borderColor: item.color,
          opacity: fadeAnim,
          transform: [{ translateX: slideAnim }],
        },
      ]}
    >
      <View style={styles.cardHeader}>
        <View style={styles.iconBox}>
          {item.icon}
        </View>
        <View style={styles.cardTextContainer}>
          <Text style={styles.cardTitle}>{item.title}</Text>
          <Text style={styles.cardSubtitle}>{item.subtitle}</Text>
        </View>
      </View>
      <TouchableOpacity
        style={styles.glassButton}
        onPress={onPress}
        activeOpacity={0.7}
      >
        <Text style={[styles.glassButtonText, { color: item.color }]}>
          Select {item.title} <Ionicons name="arrow-forward" size={14} color={item.color} />
        </Text>
      </TouchableOpacity>
    </Animated.View>
  );
};

export default function SelectPortalScreen() {
  const router = useRouter();
  const [headerFade] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.timing(headerFade, {
      toValue: 1,
      duration: 800,
      useNativeDriver: true,
    }).start();
  }, [headerFade]);

  const portals = [
    {
      id: "admin",
      title: "Admin Portal",
      subtitle: "System Configuration & Management",
      icon: <Ionicons name="settings-outline" size={24} color="#927339" />,
      color: "#927339", 
      route: "/login?role=admin",
    },
    {
      id: "patient",
      title: "Patient Portal",
      subtitle: "Records & appointments",
      icon: <Ionicons name="person-outline" size={24} color="#0F766E" />,
      color: "#0F766E", 
      route: "/login?role=patient",
    },
    {
      id: "doctor",
      title: "Doctor Portal",
      subtitle: "Schedules & consults",
      icon: <MaterialCommunityIcons name="stethoscope" size={24} color="#1D4ED8" />,
      color: "#1D4ED8", 
      route: "/login?role=doctor",
    },
    {
      id: "receptionist",
      title: "Receptionist Portal",
      subtitle: "Front desk & schedule slots",
      icon: <Ionicons name="clipboard-outline" size={24} color="#6D28D9" />,
      color: "#6D28D9", 
      route: "/login?role=receptionist",
    },
  ];

  return (
    <LinearGradient colors={["#E2E8F0", "#F8FAFC", "#E2E8F0"]} style={styles.safeArea}>
      <SafeAreaView style={{ flex: 1 }}>
        <StatusBar barStyle="dark-content" backgroundColor="transparent" translucent={true} />
        
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {/* Header Section (Centered Logo Only) */}
          <Animated.View style={[styles.logoContainer, { opacity: headerFade }]}>
            <Ionicons name="pulse" size={32} color="#475569" style={{ marginRight: 8 }} />
            <View>
              <Text style={styles.logoTitle}>Health<Text style={styles.logoTitleAccent}>Nexus</Text></Text>
              <Text style={styles.logoSubtitle}>Your Health. Our Priority.</Text>
            </View>
          </Animated.View>

          {/* Portal Cards */}
          <View style={styles.cardsContainer}>
            {portals.map((portal, index) => (
              <SlideInCard
                key={portal.id}
                item={portal}
                index={index}
                onPress={() => router.push(portal.route as any)}
              />
            ))}
          </View>
        </ScrollView>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: height * 0.1, 
    paddingBottom: 40,
  },
  logoContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 40,
  },
  logoTitle: {
    fontSize: 26,
    fontWeight: "800",
    color: "#0B1F44",
  },
  logoTitleAccent: {
    color: "#08B6A5",
  },
  logoSubtitle: {
    fontSize: 13,
    color: "#475569",
    fontWeight: "500",
  },
  cardsContainer: {
    gap: 16,
  },
  cardContainer: {
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    borderWidth: 1.5,
    borderRadius: 16,
    padding: 16,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.1)",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 16,
    backgroundColor: "rgba(255, 255, 255, 0.4)",
  },
  cardTextContainer: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: "#0B1F44",
    marginBottom: 2,
  },
  cardSubtitle: {
    fontSize: 12,
    color: "#475569",
  },
  glassButton: {
    backgroundColor: "rgba(255, 255, 255, 0.5)",
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 20,
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
  },
  glassButtonText: {
    fontSize: 13,
    fontWeight: "600",
    marginRight: 4,
  },
});
