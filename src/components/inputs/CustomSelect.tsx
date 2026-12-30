import React, { useState, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  ScrollView,
  Pressable,
  Platform,
  Dimensions,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

export interface SelectOption {
  label: string;
  value: string;
}

export interface CustomSelectProps {
  label?: string;
  value: string;
  options: SelectOption[];
  onValueChange: (value: string) => void;
  placeholder?: string;
  error?: string;
  style?: any;
  disabled?: boolean;
}

export default function CustomSelect({
  label,
  value,
  options = [],
  onValueChange,
  placeholder = "-- Select --",
  error,
  style,
  disabled = false,
}: CustomSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [dropdownLayout, setDropdownLayout] = useState<{
    top: number;
    left: number;
    width: number;
    maxHeight: number;
  }>({ top: 0, left: 0, width: 200, maxHeight: 220 });

  const triggerRef = useRef<View>(null);

  const selectedOption = options.find((opt) => opt.value === value);

  const toggleDropdown = () => {
    if (disabled) return;

    if (!isOpen && triggerRef.current) {
      triggerRef.current.measureInWindow((x, y, width, height) => {
        const { height: windowHeight, width: windowWidth } = Dimensions.get("window");
        const margin = 12;
        const spaceBelow = windowHeight - (y + height) - margin;
        const spaceAbove = y - margin;

        const dropdownWidth = Math.max(
          120,
          Math.min(width || 200, windowWidth - margin * 2),
        );
        const finalLeft = Math.min(
          Math.max(margin, x),
          windowWidth - dropdownWidth - margin,
        );

        let top = y + height + 6;
        let maxHeight = Math.min(220, Math.max(spaceBelow, 0));

        if (spaceBelow < 160 && spaceAbove > spaceBelow) {
          maxHeight = Math.min(220, Math.max(spaceAbove, 0));
          top = y - maxHeight - 6;
        }

        top = Math.min(Math.max(margin, top), windowHeight - margin - 80);
        maxHeight = Math.min(maxHeight, windowHeight - top - margin);
        if (maxHeight < 80) {
          maxHeight = Math.min(160, windowHeight - margin * 2);
          top = margin;
        }

        setDropdownLayout({ top, left: finalLeft, width: dropdownWidth, maxHeight });
        setIsOpen(true);
      });
    } else {
      setIsOpen(false);
    }
  };

  const handleSelect = (val: string) => {
    onValueChange(val);
    setIsOpen(false);
  };

  return (
    <View style={[styles.container, style]}>
      {label ? <Text style={styles.label}>{label}</Text> : null}

      <TouchableOpacity
        ref={triggerRef}
        style={[
          styles.trigger,
          isOpen ? styles.triggerActive : null,
          disabled ? styles.triggerDisabled : null,
          error ? styles.triggerError : null,
        ]}
        onPress={toggleDropdown}
        activeOpacity={0.8}
      >
        <Text
          style={[
            styles.triggerText,
            !selectedOption ? styles.placeholderText : null,
          ]}
          numberOfLines={1}
        >
          {selectedOption ? selectedOption.label : placeholder}
        </Text>
        <Ionicons
          name={isOpen ? "chevron-up" : "chevron-down"}
          size={18}
          color={isOpen ? "#7C3AED" : "#64748B"}
        />
      </TouchableOpacity>

      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      <Modal
        visible={isOpen}
        transparent={true}
        animationType="none"
        onRequestClose={() => setIsOpen(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setIsOpen(false)}>
          <View
            style={[
              styles.dropdownMenu,
              {
                top: dropdownLayout.top,
                left: dropdownLayout.left,
                width: dropdownLayout.width,
                maxHeight: dropdownLayout.maxHeight,
                maxWidth: Dimensions.get("window").width - 24,
              },
            ]}
          >
            <ScrollView
              nestedScrollEnabled={true}
              showsVerticalScrollIndicator={true}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ paddingVertical: 4 }}
            >
              {options.length === 0 ? (
                <View style={styles.noOptionsContainer}>
                  <Text style={styles.noOptionsText}>No options available</Text>
                </View>
              ) : (
                options.map((option) => {
                  const isSelected = option.value === value;
                  return (
                    <TouchableOpacity
                      key={option.value}
                      style={[
                        styles.optionItem,
                        isSelected ? styles.optionItemSelected : null,
                      ]}
                      onPress={() => handleSelect(option.value)}
                      activeOpacity={0.7}
                    >
                      <Text
                        style={[
                          styles.optionText,
                          isSelected ? styles.optionTextSelected : null,
                        ]}
                        numberOfLines={1}
                      >
                        {option.label}
                      </Text>
                      {isSelected && (
                        <Ionicons
                          name="checkmark"
                          size={16}
                          color="#7C3AED"
                        />
                      )}
                    </TouchableOpacity>
                  );
                })
              )}
            </ScrollView>
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 16,
    width: "100%",
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
    color: "#334155",
    marginBottom: 6,
  },
  trigger: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 48,
    width: "100%",
  },
  triggerActive: {
    borderColor: "#7C3AED",
    backgroundColor: "#FFFFFF",
    shadowColor: "#7C3AED",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  triggerDisabled: {
    backgroundColor: "#F1F5F9",
    opacity: 0.6,
  },
  triggerError: {
    borderColor: "#EF4444",
  },
  triggerText: {
    fontSize: 14,
    color: "#0F172A",
    fontWeight: "500",
    flex: 1,
    marginRight: 8,
  },
  placeholderText: {
    color: "#94A3B8",
  },
  errorText: {
    fontSize: 12,
    color: "#EF4444",
    marginTop: 4,
  },
  backdrop: {
    flex: 1,
    backgroundColor: "transparent",
  },
  dropdownMenu: {
    position: "absolute",
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    paddingHorizontal: 4,
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 8,
  },
  optionItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
    marginVertical: 1,
  },
  optionItemSelected: {
    backgroundColor: "#F3E8FF",
  },
  optionText: {
    fontSize: 14,
    color: "#334155",
    fontWeight: "500",
    flex: 1,
    marginRight: 8,
  },
  optionTextSelected: {
    color: "#7C3AED",
    fontWeight: "600",
  },
  noOptionsContainer: {
    padding: 12,
    alignItems: "center",
  },
  noOptionsText: {
    fontSize: 13,
    color: "#94A3B8",
  },
});

export { CustomSelect };
