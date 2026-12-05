import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
  Modal,
  TextInput,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Toast from "react-native-toast-message";
import { getAllUsers, UserResponse } from "../../services/UserService";
import { toggleUserBlock } from "../../services/AdminService";
import {
  getAllHospitals,
  HospitalResponse,
} from "../../services/HospitalService";
import {
  getDepartmentsByHospital,
  DepartmentResponse,
} from "../../services/DepartmentService";
import {
  getReceptionistByAccountId,
  createReceptionistProfile,
  updateReceptionistProfile,
  ReceptionistResponse,
} from "../../services/ReceptionistService";

import SearchBar from "../ui/SearchBar";
import PaginationControls from "../ui/PaginationControls";
import { AdminTheme, getStatusStyle } from "../../constants/adminTheme";

export default function UsersTab() {
  const [users, setUsers] = useState<UserResponse[]>([]);
  const [loading, setLoading] = useState(true);

  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);

  const [error, setError] = useState(false);

  // Tabs for sub-filtering
  const [activeFilter, setActiveFilter] = useState<
    "ALL" | "PATIENT" | "DOCTOR" | "RECEPTIONIST"
  >("ALL");

  // Receptionist hospital/department assignment modal state
  const [assignModalVisible, setAssignModalVisible] = useState(false);
  const [assignUser, setAssignUser] = useState<UserResponse | null>(null);
  const [assignProfile, setAssignProfile] =
    useState<ReceptionistResponse | null>(null);
  const [assignHospitals, setAssignHospitals] = useState<HospitalResponse[]>(
    [],
  );
  const [assignDepartments, setAssignDepartments] = useState<
    DepartmentResponse[]
  >([]);
  const [assignHospitalId, setAssignHospitalId] = useState("");
  const [assignDepartmentId, setAssignDepartmentId] = useState("");
  const [assignEmployeeCode, setAssignEmployeeCode] = useState("");
  const [assignShift, setAssignShift] = useState("MORNING");
  const [assignJoiningDate, setAssignJoiningDate] = useState("");
  const [assignLoading, setAssignLoading] = useState(false);
  const [assignSaving, setAssignSaving] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<
    "hospital" | "department" | "shift" | null
  >(null);

  const openAssignModal = async (user: UserResponse) => {
    setAssignUser(user);
    setAssignProfile(null);
    setAssignModalVisible(true);
    setAssignLoading(true);
    try {
      const hospData = await getAllHospitals("", 0, 100);
      const hospList = hospData.content || [];
      setAssignHospitals(hospList);

      let existing: ReceptionistResponse | null = null;
      try {
        existing = await getReceptionistByAccountId(user.id);
      } catch {
        existing = null;
      }
      setAssignProfile(existing);

      const initialHospitalId =
        existing?.hospitalId || (hospList.length > 0 ? hospList[0].id : "");
      setAssignHospitalId(initialHospitalId);
      setAssignEmployeeCode(existing?.employeeCode || "");
      setAssignShift(existing?.shift || "MORNING");
      setAssignJoiningDate(
        existing?.joiningDate || new Date().toISOString().slice(0, 10),
      );

      if (initialHospitalId) {
        const depts = await getDepartmentsByHospital(initialHospitalId);
        setAssignDepartments(depts);
        const matchedDept =
          existing?.departmentId &&
          depts.some((d) => d.id === existing?.departmentId)
            ? existing.departmentId
            : depts.length > 0
              ? depts[0].id
              : "";
        setAssignDepartmentId(matchedDept);
      } else {
        setAssignDepartments([]);
        setAssignDepartmentId("");
      }
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: "Failed to load assignment details",
        text2: err?.message || "Please try again.",
      });
    } finally {
      setAssignLoading(false);
    }
  };

  const handleAssignHospitalChange = async (hospitalId: string) => {
    setAssignHospitalId(hospitalId);
    setAssignDepartmentId("");
    if (!hospitalId) {
      setAssignDepartments([]);
      return;
    }
    try {
      const depts = await getDepartmentsByHospital(hospitalId);
      setAssignDepartments(depts);
      if (depts.length > 0) {
        setAssignDepartmentId(depts[0].id);
      }
    } catch {
      setAssignDepartments([]);
    }
  };

  const handleSaveReceptionistAssignment = async () => {
    if (!assignUser) return;
    if (!assignHospitalId) {
      Toast.show({ type: "error", text1: "Please select a hospital" });
      return;
    }
    if (!assignDepartmentId) {
      Toast.show({ type: "error", text1: "Please select a department" });
      return;
    }
    if (!assignEmployeeCode.trim()) {
      Toast.show({ type: "error", text1: "Please enter an employee code" });
      return;
    }
    if (!assignJoiningDate.trim()) {
      Toast.show({ type: "error", text1: "Please enter joining date (YYYY-MM-DD)" });
      return;
    }

    try {
      setAssignSaving(true);
      const payload = {
        accountId: assignUser.id,
        hospitalId: assignHospitalId,
        departmentId: assignDepartmentId,
        employeeCode: assignEmployeeCode.trim(),
        shift: assignShift,
        joiningDate: assignJoiningDate.trim(),
      };
      if (assignProfile?.id) {
        await updateReceptionistProfile(assignProfile.id, payload);
      } else {
        await createReceptionistProfile(payload);
      }
      Toast.show({
        type: "success",
        text1: "Receptionist Assigned",
        text2: "Hospital & department permissions updated.",
      });
      setAssignModalVisible(false);
    } catch (err: any) {
      const data = err?.response?.data;
      let detail = data?.message || err?.message || "Could not save assignment.";
      if (data && typeof data === "object" && !data.message) {
        const fieldErrors = Object.entries(data)
          .map(([k, v]) => `${k}: ${v}`)
          .join(", ");
        if (fieldErrors) detail = fieldErrors;
      }
      Toast.show({
        type: "error",
        text1: "Assignment Failed",
        text2: detail,
      });
    } finally {
      setAssignSaving(false);
    }
  };

  useEffect(() => {
    fetchUsers(searchQuery, page, activeFilter);
  }, [page, activeFilter]);

  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      if (page === 0) fetchUsers(searchQuery, 0, activeFilter);
      else setPage(0);
    }, 500);
    return () => clearTimeout(delayDebounceFn);
  }, [searchQuery]);

  const fetchUsers = async (
    search = "",
    pageNum = 0,
    roleFilter = activeFilter,
  ) => {
    try {
      setLoading(true);
      setError(false);
      const roleParam = roleFilter === "ALL" ? "" : roleFilter;
      const data = await getAllUsers(search, pageNum, 10, roleParam);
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

  const handleFilterChange = (
    nextFilter: "ALL" | "PATIENT" | "DOCTOR" | "RECEPTIONIST",
  ) => {
    if (nextFilter === activeFilter) return;
    setActiveFilter(nextFilter);
    setPage(0);
  };

  const handleToggleBlock = async (user: UserResponse) => {
    const isCurrentlyActive = user.isActive;
    try {
      await toggleUserBlock(user.id, isCurrentlyActive || false);
      Toast.show({
        type: "success",
        text1: "Success",
        text2: `User ${isCurrentlyActive ? "blocked" : "unblocked"}`,
      });
      fetchUsers(searchQuery, page);
    } catch (err: any) {
      Toast.show({ type: "error", text1: "Failed", text2: err.message });
    }
  };

  const filteredUsers = users;

  return (
    <View style={styles.container}>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>User Management</Text>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ marginBottom: 15 }}
        contentContainerStyle={{ gap: 10 }}
      >
        <TouchableOpacity
          style={[
            styles.filterTab,
            activeFilter === "ALL" && styles.filterTabActive,
          ]}
          onPress={() => handleFilterChange("ALL")}
        >
          <Text
            style={[
              styles.filterText,
              activeFilter === "ALL" && styles.filterTextActive,
            ]}
          >
            All
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.filterTab,
            activeFilter === "PATIENT" && styles.filterTabActive,
          ]}
          onPress={() => handleFilterChange("PATIENT")}
        >
          <Text
            style={[
              styles.filterText,
              activeFilter === "PATIENT" && styles.filterTextActive,
            ]}
          >
            Patients
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.filterTab,
            activeFilter === "DOCTOR" && styles.filterTabActive,
          ]}
          onPress={() => handleFilterChange("DOCTOR")}
        >
          <Text
            style={[
              styles.filterText,
              activeFilter === "DOCTOR" && styles.filterTextActive,
            ]}
          >
            Doctors
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.filterTab,
            activeFilter === "RECEPTIONIST" && styles.filterTabActive,
          ]}
          onPress={() => handleFilterChange("RECEPTIONIST")}
        >
          <Text
            style={[
              styles.filterText,
              activeFilter === "RECEPTIONIST" && styles.filterTextActive,
            ]}
          >
            Receptionists
          </Text>
        </TouchableOpacity>
      </ScrollView>

      <SearchBar
        value={searchQuery}
        onChangeText={setSearchQuery}
        placeholder="Search users by name or email..."
      />

      {loading && filteredUsers.length === 0 ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={AdminTheme.primary} />
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Text style={{ color: AdminTheme.danger, marginBottom: 12 }}>
            Failed to load users
          </Text>
          <TouchableOpacity
            onPress={() => fetchUsers(searchQuery, page)}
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
      ) : filteredUsers.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyStateText}>No users found.</Text>
        </View>
      ) : (
        filteredUsers.map((u) => {
          const status = u.isActive ? "ACTIVE" : "INACTIVE";
          const displayName =
            [u.firstName, u.middleName, u.lastName]
              .filter(
                (part) =>
                  part &&
                  part.trim().length > 0 &&
                  part.trim().toLowerCase() !== "none",
              )
              .join(" ") ||
            u.accountName ||
            u.email?.split("@")[0] ||
            "Unnamed User";
          return (
            <View
              key={u.id}
              style={[
                styles.listItem,
                { borderLeftColor: AdminTheme.info, borderLeftWidth: 4 },
              ]}
            >
              <View style={styles.listItemContent}>
                <Text style={styles.listItemTitle}>{displayName}</Text>
                <Text style={styles.listItemSubtitle}>{u.email}</Text>
                <View style={{ marginBottom: 4 }}>
                  <Text style={[styles.listItemSubtitle, { marginBottom: 2 }]}>
                    Role: {(u.role || "UNKNOWN").toUpperCase()}
                  </Text>
                  <Text style={[styles.listItemSubtitle, { marginBottom: 0 }]}>
                    Status: {status}
                  </Text>
                </View>
              </View>
              <View style={styles.listItemActions}>
                {(u.role || "").toUpperCase().includes("RECEPTIONIST") && (
                  <TouchableOpacity
                    onPress={() => openAssignModal(u)}
                    style={[
                      styles.actionBtn,
                      { backgroundColor: AdminTheme.primary, marginBottom: 6 },
                    ]}
                  >
                    <Text style={styles.actionBtnText}>Assign Hospital</Text>
                    <Ionicons name="business" size={16} color="#fff" />
                  </TouchableOpacity>
                )}
                {u.isActive ? (
                  <TouchableOpacity
                    onPress={() => handleToggleBlock(u)}
                    style={[styles.actionBtn, styles.btnBlock]}
                  >
                    <Text style={styles.actionBtnText}>Block</Text>
                    <Ionicons name="ban" size={16} color="#fff" />
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity
                    onPress={() => handleToggleBlock(u)}
                    style={[styles.actionBtn, styles.btnUnblock]}
                  >
                    <Text style={styles.actionBtnText}>Unblock</Text>
                    <Ionicons name="checkmark-circle" size={16} color="#fff" />
                  </TouchableOpacity>
                )}
              </View>
            </View>
          );
        })
      )}

      {!loading && filteredUsers.length > 0 && (
        <PaginationControls
          currentPage={page}
          totalPages={totalPages}
          totalElements={totalElements}
          onPageChange={setPage}
        />
      )}

      <Modal
        visible={assignModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setAssignModalVisible(false)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(15, 23, 42, 0.5)",
            justifyContent: "center",
            padding: 20,
          }}
        >
          <View
            style={{
              backgroundColor: "#FFFFFF",
              borderRadius: 16,
              padding: 20,
              maxWidth: 480,
              width: "100%",
              alignSelf: "center",
            }}
          >
            <Text
              style={{
                fontSize: 18,
                fontWeight: "700",
                color: "#0F172A",
                marginBottom: 4,
              }}
            >
              Assign Hospital & Department
            </Text>
            <Text style={{ fontSize: 13, color: "#64748B", marginBottom: 16 }}>
              {assignUser?.email}
            </Text>

            {assignLoading ? (
              <ActivityIndicator
                size="large"
                color={AdminTheme.primary}
                style={{ marginVertical: 24 }}
              />
            ) : (
              <ScrollView style={{ maxHeight: 420 }}>
                <Text style={{ fontSize: 13, fontWeight: "600", marginBottom: 6 }}>
                  Hospital *
                </Text>
                <View style={{ marginBottom: 12 }}>
                  <TouchableOpacity
                    onPress={() =>
                      setOpenDropdown(
                        openDropdown === "hospital" ? null : "hospital",
                      )
                    }
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between",
                      borderWidth: 1,
                      borderColor: "#CBD5E1",
                      borderRadius: 10,
                      paddingHorizontal: 12,
                      paddingVertical: 11,
                      backgroundColor: "#FFFFFF",
                    }}
                  >
                    <Text
                      numberOfLines={1}
                      style={{
                        flex: 1,
                        fontSize: 14,
                        color: assignHospitalId ? "#0F172A" : "#64748B",
                      }}
                    >
                      {assignHospitals.find((h) => h.id === assignHospitalId)
                        ?.hospitalName ||
                        (
                          assignHospitals.find(
                            (h) => h.id === assignHospitalId,
                          ) as any
                        )?.name ||
                        "-- Select Hospital --"}
                    </Text>
                    <Ionicons
                      name={
                        openDropdown === "hospital"
                          ? "chevron-up"
                          : "chevron-down"
                      }
                      size={18}
                      color="#64748B"
                    />
                  </TouchableOpacity>
                  {openDropdown === "hospital" && (
                    <View
                      style={{
                        marginTop: 4,
                        borderWidth: 1,
                        borderColor: "#CBD5E1",
                        borderRadius: 10,
                        backgroundColor: "#F8FAFC",
                        maxHeight: 160,
                        overflow: "hidden",
                      }}
                    >
                      <ScrollView nestedScrollEnabled>
                        {assignHospitals.map((h) => {
                          const label =
                            h.hospitalName || (h as any).name || "Hospital";
                          const selected = h.id === assignHospitalId;
                          return (
                            <TouchableOpacity
                              key={h.id}
                              onPress={() => {
                                handleAssignHospitalChange(h.id);
                                setOpenDropdown(null);
                              }}
                              style={{
                                paddingHorizontal: 12,
                                paddingVertical: 10,
                                backgroundColor: selected
                                  ? "#E0F2FE"
                                  : "transparent",
                                borderBottomWidth: 1,
                                borderBottomColor: "#E2E8F0",
                              }}
                            >
                              <Text
                                style={{
                                  fontSize: 14,
                                  color: selected ? "#0369A1" : "#0F172A",
                                  fontWeight: selected ? "600" : "400",
                                }}
                              >
                                {label}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </ScrollView>
                    </View>
                  )}
                </View>

                <Text style={{ fontSize: 13, fontWeight: "600", marginBottom: 6 }}>
                  Department *
                </Text>
                <View style={{ marginBottom: 12 }}>
                  <TouchableOpacity
                    onPress={() =>
                      setOpenDropdown(
                        openDropdown === "department" ? null : "department",
                      )
                    }
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between",
                      borderWidth: 1,
                      borderColor: "#CBD5E1",
                      borderRadius: 10,
                      paddingHorizontal: 12,
                      paddingVertical: 11,
                      backgroundColor: "#FFFFFF",
                    }}
                  >
                    <Text
                      numberOfLines={1}
                      style={{
                        flex: 1,
                        fontSize: 14,
                        color: assignDepartmentId ? "#0F172A" : "#64748B",
                      }}
                    >
                      {assignDepartments.find(
                        (d) => d.id === assignDepartmentId,
                      )?.departmentName || "-- Select Department --"}
                    </Text>
                    <Ionicons
                      name={
                        openDropdown === "department"
                          ? "chevron-up"
                          : "chevron-down"
                      }
                      size={18}
                      color="#64748B"
                    />
                  </TouchableOpacity>
                  {openDropdown === "department" && (
                    <View
                      style={{
                        marginTop: 4,
                        borderWidth: 1,
                        borderColor: "#CBD5E1",
                        borderRadius: 10,
                        backgroundColor: "#F8FAFC",
                        maxHeight: 160,
                        overflow: "hidden",
                      }}
                    >
                      <ScrollView nestedScrollEnabled>
                        {assignDepartments.length === 0 ? (
                          <Text
                            style={{
                              padding: 12,
                              fontSize: 13,
                              color: "#64748B",
                            }}
                          >
                            No departments for this hospital
                          </Text>
                        ) : (
                          assignDepartments.map((d) => {
                            const selected = d.id === assignDepartmentId;
                            return (
                              <TouchableOpacity
                                key={d.id}
                                onPress={() => {
                                  setAssignDepartmentId(d.id);
                                  setOpenDropdown(null);
                                }}
                                style={{
                                  paddingHorizontal: 12,
                                  paddingVertical: 10,
                                  backgroundColor: selected
                                    ? "#E0F2FE"
                                    : "transparent",
                                  borderBottomWidth: 1,
                                  borderBottomColor: "#E2E8F0",
                                }}
                              >
                                <Text
                                  style={{
                                    fontSize: 14,
                                    color: selected ? "#0369A1" : "#0F172A",
                                    fontWeight: selected ? "600" : "400",
                                  }}
                                >
                                  {d.departmentName}
                                </Text>
                              </TouchableOpacity>
                            );
                          })
                        )}
                      </ScrollView>
                    </View>
                  )}
                </View>

                <Text style={{ fontSize: 13, fontWeight: "600", marginBottom: 6 }}>
                  Employee Code *
                </Text>
                <TextInput
                  value={assignEmployeeCode}
                  onChangeText={setAssignEmployeeCode}
                  placeholder="e.g. REC-101"
                  style={{
                    borderWidth: 1,
                    borderColor: "#CBD5E1",
                    borderRadius: 10,
                    paddingHorizontal: 12,
                    paddingVertical: 10,
                    marginBottom: 12,
                  }}
                />

                <Text style={{ fontSize: 13, fontWeight: "600", marginBottom: 6 }}>
                  Shift *
                </Text>
                <View style={{ marginBottom: 12 }}>
                  <TouchableOpacity
                    onPress={() =>
                      setOpenDropdown(openDropdown === "shift" ? null : "shift")
                    }
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between",
                      borderWidth: 1,
                      borderColor: "#CBD5E1",
                      borderRadius: 10,
                      paddingHorizontal: 12,
                      paddingVertical: 11,
                      backgroundColor: "#FFFFFF",
                    }}
                  >
                    <Text style={{ fontSize: 14, color: "#0F172A" }}>
                      {assignShift === "MORNING"
                        ? "Morning"
                        : assignShift === "AFTERNOON"
                          ? "Afternoon"
                          : "Night"}
                    </Text>
                    <Ionicons
                      name={
                        openDropdown === "shift"
                          ? "chevron-up"
                          : "chevron-down"
                      }
                      size={18}
                      color="#64748B"
                    />
                  </TouchableOpacity>
                  {openDropdown === "shift" && (
                    <View
                      style={{
                        marginTop: 4,
                        borderWidth: 1,
                        borderColor: "#CBD5E1",
                        borderRadius: 10,
                        backgroundColor: "#F8FAFC",
                        overflow: "hidden",
                      }}
                    >
                      {[
                        { label: "Morning", value: "MORNING" },
                        { label: "Afternoon", value: "AFTERNOON" },
                        { label: "Night", value: "NIGHT" },
                      ].map((item) => {
                        const selected = item.value === assignShift;
                        return (
                          <TouchableOpacity
                            key={item.value}
                            onPress={() => {
                              setAssignShift(item.value);
                              setOpenDropdown(null);
                            }}
                            style={{
                              paddingHorizontal: 12,
                              paddingVertical: 10,
                              backgroundColor: selected
                                ? "#E0F2FE"
                                : "transparent",
                              borderBottomWidth: 1,
                              borderBottomColor: "#E2E8F0",
                            }}
                          >
                            <Text
                              style={{
                                fontSize: 14,
                                color: selected ? "#0369A1" : "#0F172A",
                                fontWeight: selected ? "600" : "400",
                              }}
                            >
                              {item.label}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  )}
                </View>

                <Text style={{ fontSize: 13, fontWeight: "600", marginBottom: 6 }}>
                  Joining Date (YYYY-MM-DD) *
                </Text>
                <TextInput
                  value={assignJoiningDate}
                  onChangeText={setAssignJoiningDate}
                  placeholder="YYYY-MM-DD"
                  style={{
                    borderWidth: 1,
                    borderColor: "#CBD5E1",
                    borderRadius: 10,
                    paddingHorizontal: 12,
                    paddingVertical: 10,
                    marginBottom: 16,
                  }}
                />

                <View
                  style={{
                    flexDirection: "row",
                    justifyContent: "flex-end",
                    gap: 10,
                  }}
                >
                  <TouchableOpacity
                    onPress={() => setAssignModalVisible(false)}
                    disabled={assignSaving}
                    style={{
                      paddingHorizontal: 16,
                      paddingVertical: 10,
                      borderRadius: 10,
                      backgroundColor: "#E2E8F0",
                    }}
                  >
                    <Text style={{ color: "#334155", fontWeight: "600" }}>
                      Cancel
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={handleSaveReceptionistAssignment}
                    disabled={assignSaving}
                    style={{
                      paddingHorizontal: 16,
                      paddingVertical: 10,
                      borderRadius: 10,
                      backgroundColor: AdminTheme.primary,
                    }}
                  >
                    <Text style={{ color: "#FFFFFF", fontWeight: "600" }}>
                      {assignSaving ? "Saving..." : "Save Assignment"}
                    </Text>
                  </TouchableOpacity>
                </View>
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { paddingBottom: 20 },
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
  filterTabs: { flexDirection: "row", marginBottom: 15, gap: 10 },
  filterTab: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 20,
    backgroundColor: AdminTheme.border,
  },
  filterTabActive: { backgroundColor: AdminTheme.primary },
  filterText: {
    fontSize: 13,
    color: AdminTheme.textSecondary,
    fontWeight: "600",
  },
  filterTextActive: { color: "#fff" },
  emptyState: {
    padding: 30,
    alignItems: "center",
    backgroundColor: AdminTheme.surfaceAlt,
    borderRadius: 12,
  },
  emptyStateText: { color: AdminTheme.textSecondary },
  listItem: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 12,
    backgroundColor: AdminTheme.surface,
    padding: 20,
    borderRadius: AdminTheme.borderRadius.lg,
    marginBottom: 16,
    ...AdminTheme.shadows.soft,
    borderWidth: 1,
    borderColor: AdminTheme.border,
  },
  listItemContent: { flex: 1, minWidth: 180 },
  listItemTitle: {
    fontSize: 16,
    fontWeight: "bold",
    color: AdminTheme.textPrimary,
    marginBottom: 4,
  },
  listItemSubtitle: {
    fontSize: 13,
    color: AdminTheme.textSecondary,
    marginBottom: 6,
  },
  badgeRow: { flexDirection: "row", gap: 8 },
  statusBadge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  statusBadgeText: { fontSize: 10, fontWeight: "bold" },
  listItemBadge2: {
    fontSize: 10,
    backgroundColor: "#F3F4F6",
    color: "#4B5563",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    fontWeight: "bold",
    textTransform: "uppercase",
  },
  listItemActions: { flexDirection: "row", alignItems: "center", gap: 10 },
  actionBtn: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: AdminTheme.borderRadius.pill,
    gap: 6,
  },
  btnBlock: { backgroundColor: AdminTheme.danger },
  btnUnblock: { backgroundColor: AdminTheme.success },
  actionBtnText: { color: "#fff", fontSize: 13, fontWeight: "bold" },
});
