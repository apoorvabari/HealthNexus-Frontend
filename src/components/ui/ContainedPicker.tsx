import React, { useState, useMemo } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleProp,
  ViewStyle,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

export interface PickerItemProps {
  label: string;
  value: any;
  color?: string;
  enabled?: boolean;
}

const PickerItem: React.FC<PickerItemProps> = () => null;

export interface PickerProps {
  selectedValue?: any;
  onValueChange?: (itemValue: any, itemIndex: number) => void;
  enabled?: boolean;
  style?: StyleProp<ViewStyle>;
  dropdownIconColor?: string;
  children?: React.ReactNode;
  mode?: "dialog" | "dropdown";
  prompt?: string;
  testID?: string;
}

function extractItems(children: React.ReactNode): PickerItemProps[] {
  const items: PickerItemProps[] = [];
  React.Children.forEach(children, (child) => {
    if (!child) return;
    if (Array.isArray(child)) {
      items.push(...extractItems(child));
    } else if (React.isValidElement(child)) {
      const props = child.props as any;
      if (props && "label" in props && "value" in props) {
        items.push({
          label: String(props.label ?? ""),
          value: props.value,
          color: props.color,
          enabled: props.enabled !== false,
        });
      } else if (props?.children) {
        items.push(...extractItems(props.children));
      }
    }
  });
  return items;
}

function ContainedPickerComponent({
  selectedValue,
  onValueChange,
  enabled = true,
  dropdownIconColor = "#64748B",
  children,
}: PickerProps) {
  const [open, setOpen] = useState(false);

  const items = useMemo(() => extractItems(children), [children]);

  const selectedItem = items.find(
    (item) => String(item.value ?? "") === String(selectedValue ?? ""),
  );
  const displayLabel = selectedItem?.label || items[0]?.label || "-- Select --";
  const hasValue =
    selectedValue !== undefined &&
    selectedValue !== null &&
    String(selectedValue) !== "";

  return (
    <View style={{ width: "100%" }}>
      <TouchableOpacity
        disabled={!enabled}
        onPress={() => setOpen((prev) => !prev)}
        activeOpacity={0.75}
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          paddingHorizontal: 12,
          paddingVertical: 12,
          minHeight: 46,
          width: "100%",
          opacity: enabled ? 1 : 0.55,
        }}
      >
        <Text
          numberOfLines={1}
          style={{
            flex: 1,
            fontSize: 14,
            color: hasValue ? "#0F172A" : "#64748B",
            marginRight: 8,
          }}
        >
          {displayLabel}
        </Text>
        <Ionicons
          name={open ? "chevron-up" : "chevron-down"}
          size={18}
          color={dropdownIconColor}
        />
      </TouchableOpacity>

      {open && (
        <View
          style={{
            borderTopWidth: 1,
            borderTopColor: "#E2E8F0",
            backgroundColor: "#F8FAFC",
            maxHeight: 190,
            width: "100%",
            overflow: "hidden",
          }}
        >
          <ScrollView nestedScrollEnabled showsVerticalScrollIndicator={true}>
            {items.length === 0 ? (
              <Text style={{ padding: 12, fontSize: 13, color: "#64748B" }}>
                No options available
              </Text>
            ) : (
              items.map((item, idx) => {
                const isSelected =
                  String(item.value ?? "") === String(selectedValue ?? "");
                return (
                  <TouchableOpacity
                    key={`${String(item.value)}-${idx}`}
                    disabled={item.enabled === false}
                    onPress={() => {
                      setOpen(false);
                      onValueChange?.(item.value, idx);
                    }}
                    style={{
                      paddingHorizontal: 12,
                      paddingVertical: 10,
                      backgroundColor: isSelected ? "#E0F2FE" : "transparent",
                      borderBottomWidth: 1,
                      borderBottomColor: "#E2E8F0",
                      opacity: item.enabled === false ? 0.5 : 1,
                    }}
                  >
                    <Text
                      numberOfLines={2}
                      style={{
                        fontSize: 14,
                        color: isSelected ? "#0369A1" : "#0F172A",
                        fontWeight: isSelected ? "600" : "400",
                      }}
                    >
                      {item.label}
                    </Text>
                  </TouchableOpacity>
                );
              })
            )}
          </ScrollView>
        </View>
      )}
    </View>
  );
}

export const Picker = Object.assign(ContainedPickerComponent, {
  Item: PickerItem,
});

export default Picker;
