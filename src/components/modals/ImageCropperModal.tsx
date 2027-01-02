import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  Image,
  Dimensions,
  ActivityIndicator,
  Platform,
  ScrollView,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

interface ImageCropperModalProps {
  visible: boolean;
  imageUri: string | null;
  onCancel: () => void;
  onCropComplete: (croppedDataUrl: string) => void;
  aspectRatio?: number; // default 1:1
}

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const CROP_BOX_SIZE = Math.min(SCREEN_WIDTH - 48, 300);

export default function ImageCropperModal({
  visible,
  imageUri,
  onCancel,
  onCropComplete,
  aspectRatio = 1,
}: ImageCropperModalProps) {
  const [imageSize, setImageSize] = useState<{ width: number; height: number } | null>(null);
  const [scale, setScale] = useState(1.0);
  const [translateX, setTranslateX] = useState(0);
  const [translateY, setTranslateY] = useState(0);
  const [processing, setProcessing] = useState(false);

  // Touch gesture tracking state
  const isDraggingRef = useRef(false);
  const startTouchRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const startTranslateRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  // Web mouse tracking state
  const isMouseDownRef = useRef(false);
  const startMouseRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  useEffect(() => {
    if (imageUri && visible) {
      // Reset transformations on new image
      setScale(1.0);
      setTranslateX(0);
      setTranslateY(0);

      // Measure original image dimensions
      if (Platform.OS === "web") {
        const img = new window.Image();
        img.crossOrigin = "anonymous";
        img.src = imageUri;
        img.onload = () => {
          setImageSize({ width: img.naturalWidth || img.width, height: img.naturalHeight || img.height });
        };
        img.onerror = () => {
          setImageSize({ width: 800, height: 800 });
        };
      } else {
        Image.getSize(
          imageUri,
          (width, height) => {
            setImageSize({ width, height });
          },
          () => {
            setImageSize({ width: 800, height: 800 });
          }
        );
      }
    }
  }, [imageUri, visible]);

  if (!visible || !imageUri) return null;

  // Base rendered image size to fit inside crop box while maintaining aspect ratio
  const origW = imageSize?.width || 300;
  const origH = imageSize?.height || 300;
  const imgAspect = origW / origH;

  let baseRenderWidth = CROP_BOX_SIZE;
  let baseRenderHeight = CROP_BOX_SIZE;

  if (imgAspect > 1) {
    // Landscape: match height to crop box, width expands
    baseRenderHeight = CROP_BOX_SIZE;
    baseRenderWidth = CROP_BOX_SIZE * imgAspect;
  } else {
    // Portrait or square: match width to crop box, height expands
    baseRenderWidth = CROP_BOX_SIZE;
    baseRenderHeight = CROP_BOX_SIZE / imgAspect;
  }

  // Clamping translations to keep crop frame filled
  const currentRenderWidth = baseRenderWidth * scale;
  const currentRenderHeight = baseRenderHeight * scale;

  const maxTranslateX = Math.max(0, (currentRenderWidth - CROP_BOX_SIZE) / 2);
  const maxTranslateY = Math.max(0, (currentRenderHeight - CROP_BOX_SIZE) / 2);

  const clampX = (val: number) => Math.min(maxTranslateX, Math.max(-maxTranslateX, val));
  const clampY = (val: number) => Math.min(maxTranslateY, Math.max(-maxTranslateY, val));

  // Touch handlers for Native & Web fallback
  const handleTouchStart = (e: any) => {
    const touch = e.nativeEvent.touches ? e.nativeEvent.touches[0] : e.nativeEvent;
    if (touch) {
      isDraggingRef.current = true;
      startTouchRef.current = { x: touch.pageX, y: touch.pageY };
      startTranslateRef.current = { x: translateX, y: translateY };
    }
  };

  const handleTouchMove = (e: any) => {
    if (!isDraggingRef.current) return;
    const touch = e.nativeEvent.touches ? e.nativeEvent.touches[0] : e.nativeEvent;
    if (touch) {
      const dx = touch.pageX - startTouchRef.current.x;
      const dy = touch.pageY - startTouchRef.current.y;
      setTranslateX(clampX(startTranslateRef.current.x + dx));
      setTranslateY(clampY(startTranslateRef.current.y + dy));
    }
  };

  const handleTouchEnd = () => {
    isDraggingRef.current = false;
  };

  // NATIVE / WEB MOUSE PANNING FOR WEB
  const handleMouseDownWeb = (e: React.MouseEvent) => {
    if (Platform.OS !== "web") return;
    isMouseDownRef.current = true;
    startMouseRef.current = { x: e.clientX, y: e.clientY };
    startTranslateRef.current = { x: translateX, y: translateY };
  };

  const handleMouseMoveWeb = (e: React.MouseEvent) => {
    if (Platform.OS !== "web" || !isMouseDownRef.current) return;
    const dx = e.clientX - startMouseRef.current.x;
    const dy = e.clientY - startMouseRef.current.y;
    setTranslateX(clampX(startTranslateRef.current.x + dx));
    setTranslateY(clampY(startTranslateRef.current.y + dy));
  };

  const handleMouseUpWeb = () => {
    isMouseDownRef.current = false;
  };

  // Direct corner positioning buttons for exact user intent
  const positionTo = (corner: "center" | "top-left" | "top-right" | "bottom-left" | "bottom-right") => {
    if (corner === "center") {
      setTranslateX(0);
      setTranslateY(0);
    } else if (corner === "top-left") {
      setTranslateX(maxTranslateX);
      setTranslateY(maxTranslateY);
    } else if (corner === "top-right") {
      setTranslateX(-maxTranslateX);
      setTranslateY(maxTranslateY);
    } else if (corner === "bottom-left") {
      setTranslateX(maxTranslateX);
      setTranslateY(-maxTranslateY);
    } else if (corner === "bottom-right") {
      setTranslateX(-maxTranslateX);
      setTranslateY(-maxTranslateY);
    }
  };

  const handleZoom = (delta: number) => {
    setScale((prevScale) => {
      const newScale = Math.min(4.0, Math.max(1.0, prevScale + delta));
      // Re-clamp translation with new scale
      const newRenderW = baseRenderWidth * newScale;
      const newRenderH = baseRenderHeight * newScale;
      const newMaxX = Math.max(0, (newRenderW - CROP_BOX_SIZE) / 2);
      const newMaxY = Math.max(0, (newRenderH - CROP_BOX_SIZE) / 2);
      setTranslateX((tx) => Math.min(newMaxX, Math.max(-newMaxX, tx)));
      setTranslateY((ty) => Math.min(newMaxY, Math.max(-newMaxY, ty)));
      return newScale;
    });
  };

  const handleReset = () => {
    setScale(1.0);
    setTranslateX(0);
    setTranslateY(0);
  };

  // ACCURATE CROP GENERATION PIPELINE
  const handleSaveCrop = async () => {
    try {
      setProcessing(true);

      if (Platform.OS === "web") {
        // High-precision HTML5 Canvas crop generation
        const canvas = document.createElement("canvas");
        const TARGET_SIZE = 400; // Crisp output quality
        canvas.width = TARGET_SIZE;
        canvas.height = TARGET_SIZE;
        const ctx = canvas.getContext("2d");

        if (!ctx) {
          throw new Error("Could not initialize 2D canvas context.");
        }

        const img = new window.Image();
        img.crossOrigin = "anonymous";
        img.src = imageUri;

        await new Promise((resolve, reject) => {
          img.onload = resolve;
          img.onerror = reject;
        });

        // Compute source crop rect in original image coordinates
        const displayedW = baseRenderWidth * scale;
        const displayedH = baseRenderHeight * scale;

        // Display center relative to image top-left
        const cropBoxCenterInImageX = displayedW / 2 - translateX;
        const cropBoxCenterInImageY = displayedH / 2 - translateY;

        // Crop box top-left in displayed image space
        const cropLeftInDisplayed = cropBoxCenterInImageX - CROP_BOX_SIZE / 2;
        const cropTopInDisplayed = cropBoxCenterInImageY - CROP_BOX_SIZE / 2;

        // Scale factor from displayed pixels to original image pixels
        const scaleFactorX = origW / displayedW;
        const scaleFactorY = origH / displayedH;

        const srcX = Math.max(0, cropLeftInDisplayed * scaleFactorX);
        const srcY = Math.max(0, cropTopInDisplayed * scaleFactorY);
        const srcW = Math.min(origW - srcX, CROP_BOX_SIZE * scaleFactorX);
        const srcH = Math.min(origH - srcY, CROP_BOX_SIZE * scaleFactorY);

        try {
          ctx.drawImage(img, srcX, srcY, srcW, srcH, 0, 0, TARGET_SIZE, TARGET_SIZE);
          const croppedDataUrl = canvas.toDataURL("image/jpeg", 0.92);
          onCropComplete(croppedDataUrl);
        } catch (canvasErr) {
          console.warn("Canvas toDataURL failed (likely cross-origin/CORS limitation):", canvasErr);
          onCropComplete(imageUri);
        }
      } else {
        // Fallback for native runtime - pass data URL directly if already base64 or original
        onCropComplete(imageUri);
      }
    } catch (err: any) {
      console.error("Error cropping image:", err?.message || err);
      onCropComplete(imageUri);
    } finally {
      setProcessing(false);
    }
  };

  return (
    <Modal visible={visible} animationType="fade" transparent={true} onRequestClose={onCancel}>
      <View style={styles.overlay}>
        <View style={styles.modalCard}>
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.title}>Adjust & Crop Profile Photo</Text>
            <TouchableOpacity onPress={onCancel} style={styles.closeBtn}>
              <Ionicons name="close" size={22} color="#64748B" />
            </TouchableOpacity>
          </View>

          <Text style={styles.instructions}>
            Drag image or use buttons below to position photo inside the crop circle.
          </Text>

          {/* Crop Container View */}
          <View style={styles.cropAreaWrapper}>
            <View
              style={styles.cropBox}
              onTouchStart={handleTouchStart}
              onTouchMove={handleTouchMove}
              onTouchEnd={handleTouchEnd}
              {...({
                onMouseDown: handleMouseDownWeb,
                onMouseMove: handleMouseMoveWeb,
                onMouseUp: handleMouseUpWeb,
              } as any)}
            >
              {/* Image with exact transform */}
              <Image
                source={{ uri: imageUri }}
                style={[
                  styles.sourceImage,
                  {
                    width: baseRenderWidth,
                    height: baseRenderHeight,
                    transform: [
                      { scale: scale },
                      { translateX: translateX / scale },
                      { translateY: translateY / scale },
                    ],
                  },
                ]}
                resizeMode="contain"
              />

              {/* Dimmed Overlay with Circular Hole */}
              <View style={styles.dimmedOverlay} pointerEvents="none">
                <View style={styles.cropCircleMask} />
              </View>
            </View>
          </View>

          {/* Zoom Controls */}
          <View style={styles.controlsRow}>
            <Text style={styles.controlLabel}>Zoom ({scale.toFixed(1)}x):</Text>
            <View style={styles.zoomBtnGroup}>
              <TouchableOpacity
                style={styles.controlBtn}
                onPress={() => handleZoom(-0.2)}
                disabled={scale <= 1.0}
              >
                <Ionicons name="remove" size={18} color={scale <= 1.0 ? "#94A3B8" : "#0284C7"} />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.controlBtn}
                onPress={() => handleZoom(0.2)}
                disabled={scale >= 4.0}
              >
                <Ionicons name="add" size={18} color={scale >= 4.0 ? "#94A3B8" : "#0284C7"} />
              </TouchableOpacity>
            </View>

            <TouchableOpacity style={styles.resetBtn} onPress={handleReset}>
              <Ionicons name="refresh-outline" size={14} color="#0284C7" />
              <Text style={styles.resetText}>Reset</Text>
            </TouchableOpacity>
          </View>

          {/* Corner Quick-Position Pill Buttons */}
          <View style={styles.cornerRow}>
            <Text style={styles.cornerLabel}>Position:</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.cornerPills}>
              <TouchableOpacity style={styles.pill} onPress={() => positionTo("center")}>
                <Text style={styles.pillText}>Center</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.pill} onPress={() => positionTo("top-left")}>
                <Text style={styles.pillText}>Top-Left</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.pill} onPress={() => positionTo("top-right")}>
                <Text style={styles.pillText}>Top-Right</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.pill} onPress={() => positionTo("bottom-left")}>
                <Text style={styles.pillText}>Bottom-Left</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.pill} onPress={() => positionTo("bottom-right")}>
                <Text style={styles.pillText}>Bottom-Right</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>

          {/* Footer Actions */}
          <View style={styles.actionRow}>
            <TouchableOpacity style={styles.cancelBtn} onPress={onCancel} disabled={processing}>
              <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.saveBtn} onPress={handleSaveCrop} disabled={processing}>
              {processing ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <Ionicons name="checkmark-circle" size={18} color="#FFFFFF" />
                  <Text style={styles.saveText}>Save Crop</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.75)",
    justifyContent: "center",
    alignItems: "center",
    padding: 16,
  },
  modalCard: {
    width: "100%",
    maxWidth: 400,
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 15,
    elevation: 10,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  title: {
    fontSize: 17,
    fontWeight: "700",
    color: "#0F172A",
  },
  closeBtn: {
    padding: 4,
  },
  instructions: {
    fontSize: 12,
    color: "#64748B",
    marginBottom: 16,
  },
  cropAreaWrapper: {
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  cropBox: {
    width: CROP_BOX_SIZE,
    height: CROP_BOX_SIZE,
    backgroundColor: "#0F172A",
    borderRadius: 12,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    cursor: "grab",
  },
  sourceImage: {
    position: "absolute",
  },
  dimmedOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0, 0, 0, 0.55)",
    alignItems: "center",
    justifyContent: "center",
  },
  cropCircleMask: {
    width: CROP_BOX_SIZE - 8,
    height: CROP_BOX_SIZE - 8,
    borderRadius: (CROP_BOX_SIZE - 8) / 2,
    borderWidth: 2,
    borderColor: "#0284C7",
    backgroundColor: "transparent",
  } as any,
  controlsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#F8FAFC",
    padding: 10,
    borderRadius: 12,
    marginBottom: 12,
  },
  controlLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: "#334155",
  },
  zoomBtnGroup: {
    flexDirection: "row",
    gap: 8,
  },
  controlBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#CBD5E1",
    alignItems: "center",
    justifyContent: "center",
  },
  resetBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  resetText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#0284C7",
  },
  cornerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 18,
  },
  cornerLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: "#64748B",
  },
  cornerPills: {
    flexDirection: "row",
    gap: 6,
  },
  pill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    backgroundColor: "#E0F2FE",
    borderWidth: 1,
    borderColor: "#BAE6FD",
  },
  pillText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#0369A1",
  },
  actionRow: {
    flexDirection: "row",
    gap: 12,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#CBD5E1",
  },
  cancelText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#475569",
  },
  saveBtn: {
    flex: 1,
    flexDirection: "row",
    gap: 6,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: "#0284C7",
    alignItems: "center",
    justifyContent: "center",
  },
  saveText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#FFFFFF",
  },
});
