import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, ScrollView, FlatList } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Toast from "react-native-toast-message";
import { getAllUsers, UserResponse } from "../../services/UserService";
import { toggleUserBlock } from "../../services/AdminService";

import SearchBar from "../ui/SearchBar";
import PaginationControls from "../ui/PaginationControls";
import { AdminTheme } from "../../constants/adminTheme";

const PAGE_SIZE = 4;

export default function UsersTab() {
  const [users, setUsers] = useState<UserResponse[]>([]);
  const [loading, setLoading] = useState(true);

  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);

  const [error, setError] = useState(false);

  const [activeFilter, setActiveFilter] = useState<
    "ALL" | "PATIENT" | "DOCTOR" | "ADMIN" | "RECEPTIONIST"
  >("ALL");

  const fetchUsers = async (search = "", pageNum = 0, filter = "ALL") => {
    try {
      setLoading(true);
      setError(false);

      const requestSize = PAGE_SIZE;
      const requestPage = pageNum;
      const role = filter === "ALL" ? undefined : filter;

      const data = await getAllUsers(search, requestPage, requestSize, role);

      setUsers(data.content || []);
      setTotalPages(data.totalPages || 0);
      setTotalElements(data.totalElements || 0);
    } catch (err) {
      console.log("Error fetching users", err);
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      void fetchUsers(searchQuery, page, activeFilter);
    }, 400);

    return () => clearTimeout(delayDebounceFn);
  }, [page, activeFilter, searchQuery]);

  const handleToggleBlock = async (user: UserResponse) => {
    const isCurrentlyActive = user.isActive;

    try {
      await toggleUserBlock(user.id, isCurrentlyActive || false);

      Toast.show({
        type: "success",
        text1: "Success",
        text2: `User ${isCurrentlyActive ? "blocked" : "unblocked"}`,
      });

      void fetchUsers(searchQuery, page, activeFilter);
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: "Failed",
        text2: err.message,
      });
    }
  };

  const displayedUsers = users;
  const computedTotalPages = totalPages;
  const computedTotalElements = totalElements;

  const getInitials = (firstName?: string, lastName?: string) => {
    const f = firstName ? firstName.charAt(0).toUpperCase() : "";
    const l = lastName ? lastName.charAt(0).toUpperCase() : "";
    return f + l || "U";
  };

  const renderHeader = () => (
    <>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>User Management</Text>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ marginBottom: 15 }}
        contentContainerStyle={{ gap: 10 }}
      >
        {["ALL", "PATIENT", "DOCTOR", "RECEPTIONIST"].map((filter) => (
          <TouchableOpacity
            key={filter}
            style={[styles.filterTab, activeFilter === filter && styles.filterTabActive]}
            onPress={() => {
              setActiveFilter(filter as any);
              setPage(0);
            }}
          >
            <Text style={[styles.filterText, activeFilter === filter && styles.filterTextActive]}>
              {filter === "ALL" ? "All Users" : filter.charAt(0) + filter.slice(1).toLowerCase() + "s"}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <SearchBar
        value={searchQuery}
        onChangeText={(text) => {
          setSearchQuery(text);
          setPage(0);
        }}
        placeholder="Search users by name or email..."
      />
    </>
  );

  const renderEmptyState = () => {
    if (loading) {
      return (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={AdminTheme.primary} />
        </View>
      );
    }
    if (error) {
      return (
        <View style={styles.center}>
          <Text style={{ color: AdminTheme.danger, marginBottom: 12 }}>
            Failed to load users
          </Text>
          <TouchableOpacity
            onPress={() => void fetchUsers(searchQuery, page, activeFilter)}
            style={{
              backgroundColor: AdminTheme.primary,
              paddingHorizontal: 16,
              paddingVertical: 8,
              borderRadius: 8,
            }}
          >
            <Text style={{ color: "#FFF", fontWeight: "600" }}>Retry</Text>
          </TouchableOpacity>
        </View>
      );
    }
    return (
      <View style={styles.emptyState}>
        <Text style={styles.emptyStateText}>No users found matching criteria.</Text>
      </View>
    );
  };

  const renderFooter = () => {
    if (loading || displayedUsers.length === 0) return null;
    return (
      <PaginationControls
        currentPage={page}
        totalPages={computedTotalPages}
        totalElements={computedTotalElements}
        onPageChange={setPage}
      />
    );
  };

  const renderItem = ({ item: u }: { item: UserResponse }) => {
    const roleUpper = (u.role || "UNKNOWN").toUpperCase();
    const isActive = u.isActive !== false;
    const statusText = isActive ? "ACTIVE" : "BLOCKED";
    const fullName = [u.firstName, u.middleName, u.lastName]
      .filter((value) => value && value.trim())
      .join(" ") || "User Account";
    const initials = getInitials(u.firstName, u.lastName);

    let roleBg = "#F1F5F9";
    let roleColor = "#475569";
    let roleIcon = "person-outline";

    if (roleUpper === "PATIENT") {
      roleBg = "#E0F2FE";
      roleColor = "#0284C7";
      roleIcon = "heart-outline";
    } else if (roleUpper === "DOCTOR") {
      roleBg = "#F5F3FF";
      roleColor = "#7C3AED";
      roleIcon = "medkit-outline";
    } else if (roleUpper === "RECEPTIONIST") {
      roleBg = "#ECFDF5";
      roleColor = "#059669";
      roleIcon = "briefcase-outline";
    } else if (roleUpper.includes("ADMIN")) {
      roleBg = "#FEF2F2";
      roleColor = "#EF4444";
      roleIcon = "shield-checkmark-outline";
    }

    return (
      <View
        style={[
          styles.listItem,
          {
            borderLeftColor: roleColor,
            borderLeftWidth: 4,
          },
        ]}
      >
        <View style={styles.listItemMainRow}>
          {/* Avatar Icon Circle */}
          <View style={[styles.avatarBox, { backgroundColor: roleBg }]}>
            <Text style={[styles.avatarText, { color: roleColor }]}>{initials}</Text>
          </View>

          {/* User Details */}
          <View style={styles.listItemContent}>
            <View style={styles.titleRoleRow}>
              <Text style={styles.listItemTitle} numberOfLines={1}>
                {fullName}
              </Text>
              <View style={[styles.roleBadge, { backgroundColor: roleBg }]}>
                <Ionicons name={roleIcon as any} size={11} color={roleColor} />
                <Text style={[styles.roleBadgeText, { color: roleColor }]}>{roleUpper}</Text>
              </View>
            </View>

            <View style={styles.infoRow}>
              <Ionicons name="mail-outline" size={13} color="#64748B" />
              <Text style={styles.listItemSubtitle} numberOfLines={1}>{u.email}</Text>
            </View>

            {u.phoneNumber ? (
              <View style={styles.infoRow}>
                <Ionicons name="call-outline" size={13} color="#64748B" />
                <Text style={styles.listItemSubtitle}>{u.phoneNumber}</Text>
              </View>
            ) : null}

            <View style={{ flexDirection: "row", alignItems: "center", marginTop: 4 }}>
              <View style={[styles.statusBadge, { backgroundColor: isActive ? "#D1FAE5" : "#FEE2E2" }]}>
                <View style={[styles.statusDot, { backgroundColor: isActive ? "#059669" : "#DC2626" }]} />
                <Text style={[styles.statusBadgeText, { color: isActive ? "#065F46" : "#991B1B" }]}>
                  {statusText}
                </Text>
              </View>
            </View>
          </View>

          {/* Block / Unblock Action Button */}
          <View style={styles.listItemActions}>
            <TouchableOpacity
              onPress={() => void handleToggleBlock(u)}
              style={[styles.actionBtn, isActive ? styles.btnBlock : styles.btnUnblock]}
              activeOpacity={0.8}
            >
              <Ionicons name={isActive ? "ban" : "checkmark-circle"} size={14} color="#fff" />
              <Text style={styles.actionBtnText}>{isActive ? "Block" : "Unblock"}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <FlatList
        data={displayedUsers}
        keyExtractor={(item) => String(item.id)}
        renderItem={renderItem}
        ListHeaderComponent={renderHeader}
        ListFooterComponent={renderFooter}
        ListEmptyComponent={renderEmptyState}
        contentContainerStyle={{ paddingBottom: 120, flexGrow: 1 }}
        showsVerticalScrollIndicator={false}
        initialNumToRender={10}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 16,
  },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    minHeight: 200,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 15,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: AdminTheme.textPrimary,
  },
  filterTab: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: AdminTheme.surfaceAlt,
    borderWidth: 1,
    borderColor: AdminTheme.border,
  },
  filterTabActive: {
    backgroundColor: AdminTheme.primary,
    borderColor: AdminTheme.primary,
  },
  filterText: {
    fontSize: 13,
    color: AdminTheme.textSecondary,
    fontWeight: "600",
  },
  filterTextActive: {
    color: "#fff",
    fontWeight: "bold",
  },
  emptyState: {
    padding: 30,
    alignItems: "center",
    backgroundColor: AdminTheme.surfaceAlt,
    borderRadius: 12,
    marginTop: 10,
  },
  emptyStateText: {
    color: AdminTheme.textSecondary,
    fontSize: 14,
  },
  listItem: {
    backgroundColor: AdminTheme.surface,
    padding: 16,
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
    borderWidth: 1,
    borderColor: AdminTheme.border,
  },
  listItemMainRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  avatarBox: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: "center",
    alignItems: "center",
  },
  avatarText: {
    fontSize: 15,
    fontWeight: "bold",
  },
  listItemContent: {
    flex: 1,
  },
  titleRoleRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 4,
  },
  listItemTitle: {
    fontSize: 15,
    fontWeight: "bold",
    color: AdminTheme.textPrimary,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 2,
  },
  listItemSubtitle: {
    fontSize: 13,
    color: AdminTheme.textSecondary,
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
  roleBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  roleBadgeText: {
    fontSize: 11,
    fontWeight: "700",
  },
  listItemActions: {
    justifyContent: "center",
    alignItems: "flex-end",
  },
  actionBtn: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: AdminTheme.borderRadius.pill,
    gap: 6,
  },
  btnBlock: {
    backgroundColor: AdminTheme.danger,
  },
  btnUnblock: {
    backgroundColor: AdminTheme.success,
  },
  actionBtnText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "bold",
  },
});