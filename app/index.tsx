import React, { useEffect, useState } from "react";
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  Dimensions,
  ScrollView,
  Animated,
  StatusBar,
} from "react-native";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";

const { width } = Dimensions.get("window");

export default function IndexScreen() {
  const router = useRouter();

  // Animation values
  const [headerFade] = useState(() => new Animated.Value(0));
  const [heroSlide] = useState(() => new Animated.Value(50));
  const [heroFade] = useState(() => new Animated.Value(0));
  const [contentSlide] = useState(() => new Animated.Value(50));
  const [contentFade] = useState(() => new Animated.Value(0));

  const [featureScale1] = useState(() => new Animated.Value(0));
  const [featureScale2] = useState(() => new Animated.Value(0));
  const [featureScale3] = useState(() => new Animated.Value(0));
  const [featureScale4] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.stagger(200, [
      Animated.timing(headerFade, { toValue: 1, duration: 800, useNativeDriver: true }),
      Animated.parallel([
        Animated.timing(heroFade, { toValue: 1, duration: 800, useNativeDriver: true }),
        Animated.timing(heroSlide, { toValue: 0, duration: 800, useNativeDriver: true })
      ]),
      Animated.parallel([
        Animated.timing(contentFade, { toValue: 1, duration: 800, useNativeDriver: true }),
        Animated.timing(contentSlide, { toValue: 0, duration: 800, useNativeDriver: true })
      ]),
      Animated.spring(featureScale1, { toValue: 1, friction: 5, tension: 60, useNativeDriver: true }),
      Animated.spring(featureScale2, { toValue: 1, friction: 5, tension: 60, useNativeDriver: true }),
      Animated.spring(featureScale3, { toValue: 1, friction: 5, tension: 60, useNativeDriver: true }),
      Animated.spring(featureScale4, { toValue: 1, friction: 5, tension: 60, useNativeDriver: true }),
    ]).start();
  }, [headerFade, heroSlide, heroFade, contentSlide, contentFade, featureScale1, featureScale2, featureScale3, featureScale4]);

  return (
    <LinearGradient colors={["#E2E8F0", "#F8FAFC", "#E2E8F0"]} style={styles.container}>
      <SafeAreaView style={{ flex: 1 }}>
        <StatusBar barStyle="dark-content" backgroundColor="transparent" translucent={true} />
        
        {/* Light Full-Screen Background Image for texture */}
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: heroFade, zIndex: 0 }]}>
          <Image 
            source={require("../src/assets/images/hero-illustration.jpg")} 
            style={{ width: "100%", height: "100%", opacity: 0.12 }} 
            resizeMode="cover" 
          />
        </Animated.View>

        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false} style={{ zIndex: 1 }}>
          
          {/* Centered Logo */}
          <Animated.View style={[styles.header, { opacity: headerFade }]}>
            <View style={styles.logoRow}>
              <View style={styles.logoIcon}>
                <Ionicons name="pulse" size={24} color="#FFF" />
              </View>
              <View style={styles.logoTextContainer}>
                <Text style={styles.brandTitle}>
                  Health<Text style={styles.brandTitleAccent}>Nexus</Text>
                </Text>
                <Text style={styles.brandTagline}>Your Health. Our Priority.</Text>
              </View>
            </View>
          </Animated.View>

          {/* Hero Image Block */}
          <Animated.View style={[styles.heroSection, { opacity: heroFade, transform: [{ translateY: heroSlide }] }]}>
            <Image 
              source={require("../src/assets/images/hero-illustration.jpg")} 
              style={styles.heroImage} 
              resizeMode="cover" 
            />
          </Animated.View>

          {/* Content Section */}
          <Animated.View style={{ width: "100%", opacity: contentFade, transform: [{ translateY: contentSlide }], alignItems: "center" }}>
            
            {/* Welcome Text */}
            <Text style={styles.welcomeTitle}>
              Welcome to{"\n"}Health<Text style={styles.welcomeTitleAccent}>Nexus</Text>
            </Text>

            {/* Glassmorphic Features Card */}
            <View style={styles.featuresCard}>
              <Animated.View style={[styles.featureItem, { transform: [{ scale: featureScale1 }] }]}>
                <View style={[styles.featureIconBox, { backgroundColor: "rgba(15, 118, 110, 0.15)", borderColor: "rgba(15, 118, 110, 0.4)" }]}>
                  <MaterialCommunityIcons name="hospital-building" size={20} color="#0F766E" />
                </View>
                <Text style={styles.featureText}>Multi-Hospital{"\n"}Management</Text>
              </Animated.View>
              <Animated.View style={[styles.featureItem, { transform: [{ scale: featureScale2 }] }]}>
                <View style={[styles.featureIconBox, { backgroundColor: "rgba(29, 78, 216, 0.15)", borderColor: "rgba(29, 78, 216, 0.4)" }]}>
                  <Ionicons name="shield-checkmark" size={20} color="#1D4ED8" />
                </View>
                <Text style={styles.featureText}>Secure &{"\n"}Reliable</Text>
              </Animated.View>
              <Animated.View style={[styles.featureItem, { transform: [{ scale: featureScale3 }] }]}>
                <View style={[styles.featureIconBox, { backgroundColor: "rgba(126, 34, 206, 0.15)", borderColor: "rgba(126, 34, 206, 0.4)" }]}>
                  <Ionicons name="people" size={20} color="#7E22CE" />
                </View>
                <Text style={styles.featureText}>Role-Based{"\n"}Access</Text>
              </Animated.View>
              <Animated.View style={[styles.featureItem, { transform: [{ scale: featureScale4 }] }]}>
                <View style={[styles.featureIconBox, { backgroundColor: "rgba(180, 83, 9, 0.15)", borderColor: "rgba(180, 83, 9, 0.4)" }]}>
                  <MaterialCommunityIcons name="clock-outline" size={20} color="#B45309" />
                </View>
                <Text style={styles.featureText}>Seamless{"\n"}Experience</Text>
              </Animated.View>
            </View>

            {/* Choose Portal Button */}
            <TouchableOpacity
              activeOpacity={0.85}
              style={styles.buttonWrapper}
              onPress={() => router.push("/select-portal")}
            >
              <LinearGradient
                colors={["#0F766E", "#0284C7"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.gradientButton}
              >
                <Text style={styles.buttonText}>Choose Portal</Text>
                <Ionicons name="arrow-forward" size={18} color="#FFFFFF" style={styles.arrowIcon} />
              </LinearGradient>
            </TouchableOpacity>

            {/* Login Link */}
            <TouchableOpacity onPress={() => router.push("/select-portal")} style={styles.loginLink}>
              <Text style={styles.loginText}>Already have an account? <Text style={styles.loginTextBold}>Login</Text></Text>
            </TouchableOpacity>

          </Animated.View>
        </ScrollView>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 40,
    paddingBottom: 40,
    alignItems: "center",
  },
  header: {
    alignItems: "center",
    marginBottom: 24,
  },
  logoRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  logoIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#0284C7",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  logoTextContainer: {
    justifyContent: "center",
  },
  brandTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: "#0F172A",
    letterSpacing: -0.5,
  },
  brandTitleAccent: {
    color: "#0F766E",
  },
  brandTagline: {
    fontSize: 12,
    color: "#64748B",
    fontWeight: "500",
  },
  heroSection: {
    width: width - 40,
    height: (width - 40) * 0.9,
    borderRadius: 24,
    overflow: "hidden",
    marginBottom: 32,
    backgroundColor: "#FFF",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.4)",
  },
  heroImage: {
    width: "100%",
    height: "100%",
  },
  welcomeTitle: {
    fontSize: 36,
    fontWeight: "800",
    color: "#0B1F44",
    textAlign: "center",
    lineHeight: 44,
    marginBottom: 32,
  },
  welcomeTitleAccent: {
    color: "#1689E5",
  },
  featuresCard: {
    flexDirection: "row",
    justifyContent: "space-between",
    backgroundColor: "rgba(255, 255, 255, 0.25)",
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.5)",
    width: "100%",
    paddingVertical: 20,
    paddingHorizontal: 12,
    borderRadius: 20,
    marginBottom: 32,
  },
  featureItem: {
    alignItems: "center",
    flex: 1,
  },
  featureIconBox: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
    borderWidth: 1,
  },
  featureText: {
    fontSize: 9,
    color: "#0B1F44",
    fontWeight: "700",
    textAlign: "center",
    lineHeight: 12,
  },
  buttonWrapper: {
    width: "100%",
    borderRadius: 30,
    shadowColor: "#0284C7",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 8,
    marginBottom: 20,
  },
  gradientButton: {
    flexDirection: "row",
    height: 56,
    borderRadius: 30,
    alignItems: "center",
    justifyContent: "center",
    width: "100%",
  },
  buttonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
  },
  arrowIcon: {
    marginLeft: 8,
  },
  loginLink: {
    padding: 8,
  },
  loginText: {
    fontSize: 14,
    color: "#475569",
    fontWeight: "500",
  },
  loginTextBold: {
    fontWeight: "700",
    color: "#0284C7",
  },
});
