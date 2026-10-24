import React, { useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  Animated,
  Easing,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

interface LoadingIndicatorProps {
  message?: string;
  color?: string;
  fullScreen?: boolean;
  variant?: "all" | "dots" | "circle";
}

export default function LoadingIndicator({
  message = "Loading...",
  color = "#0F8B7B",
  fullScreen = true,
  variant = "all",
}: LoadingIndicatorProps) {
  // 1. Rotation animation for moving circle ring
  const rotateAnim = useRef(new Animated.Value(0)).current;

  // 2. Three animated bouncing/pulsing dots
  const dot1Scale = useRef(new Animated.Value(0.6)).current;
  const dot1Opacity = useRef(new Animated.Value(0.3)).current;

  const dot2Scale = useRef(new Animated.Value(0.6)).current;
  const dot2Opacity = useRef(new Animated.Value(0.3)).current;

  const dot3Scale = useRef(new Animated.Value(0.6)).current;
  const dot3Opacity = useRef(new Animated.Value(0.3)).current;

  useEffect(() => {
    // Start continuous circle rotation
    const rotationLoop = Animated.loop(
      Animated.timing(rotateAnim, {
        toValue: 1,
        duration: 1200,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );
    rotationLoop.start();

    // Start 3 dots sequential pulse/bounce animation
    const animateDot = (scaleVal: Animated.Value, opacityVal: Animated.Value) => {
      return Animated.sequence([
        Animated.parallel([
          Animated.timing(scaleVal, {
            toValue: 1.3,
            duration: 250,
            useNativeDriver: true,
          }),
          Animated.timing(opacityVal, {
            toValue: 1.0,
            duration: 250,
            useNativeDriver: true,
          }),
        ]),
        Animated.parallel([
          Animated.timing(scaleVal, {
            toValue: 0.6,
            duration: 250,
            useNativeDriver: true,
          }),
          Animated.timing(opacityVal, {
            toValue: 0.3,
            duration: 250,
            useNativeDriver: true,
          }),
        ]),
      ]);
    };

    const dotsLoop = Animated.loop(
      Animated.stagger(180, [
        animateDot(dot1Scale, dot1Opacity),
        animateDot(dot2Scale, dot2Opacity),
        animateDot(dot3Scale, dot3Opacity),
      ])
    );
    dotsLoop.start();

    return () => {
      rotationLoop.stop();
      dotsLoop.stop();
    };
  }, [rotateAnim, dot1Scale, dot1Opacity, dot2Scale, dot2Opacity, dot3Scale, dot3Opacity]);

  const spin = rotateAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "360deg"],
  });

  const content = (
    <View style={styles.card}>
      {/* Moving Circle Spinner */}
      {variant !== "dots" && (
        <View style={styles.spinnerContainer}>
          <Animated.View
            style={[
              styles.spinningRing,
              { borderColor: `${color}30`, borderTopColor: color },
              { transform: [{ rotate: spin }] },
            ]}
          />
          <View style={styles.iconCenter}>
            <Ionicons name="medical" size={20} color={color} />
          </View>
        </View>
      )}

      {/* Three Bouncing Dots */}
      {variant !== "circle" && (
        <View style={styles.dotsRow}>
          <Animated.View
            style={[
              styles.dot,
              { backgroundColor: color },
              { transform: [{ scale: dot1Scale }], opacity: dot1Opacity },
            ]}
          />
          <Animated.View
            style={[
              styles.dot,
              { backgroundColor: color },
              { transform: [{ scale: dot2Scale }], opacity: dot2Opacity },
            ]}
          />
          <Animated.View
            style={[
              styles.dot,
              { backgroundColor: color },
              { transform: [{ scale: dot3Scale }], opacity: dot3Opacity },
            ]}
          />
        </View>
      )}

      {/* Status Message */}
      {message ? <Text style={styles.messageText}>{message}</Text> : null}
    </View>
  );

  if (fullScreen) {
    return <View style={styles.fullScreenContainer}>{content}</View>;
  }

  return content;
}

const styles = StyleSheet.create({
  fullScreenContainer: {
    flex: 1,
    backgroundColor: "#F8FAFC",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  card: {
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    borderRadius: 20,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 4,
    ...(Platform.OS === "web" ? ({ boxShadow: "0px 6px 20px rgba(15, 23, 42, 0.08)" } as any) : {}),
    minWidth: 200,
  },
  spinnerContainer: {
    width: 64,
    height: 64,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 16,
    position: "relative",
  },
  spinningRing: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 4,
    position: "absolute",
  },
  iconCenter: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#F1F5F9",
    justifyContent: "center",
    alignItems: "center",
  },
  dotsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginVertical: 10,
    height: 16,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  messageText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#334155",
    marginTop: 10,
    textAlign: "center",
  },
});
