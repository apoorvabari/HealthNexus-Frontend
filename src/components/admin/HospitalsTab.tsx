import React, { useEffect, useMemo, useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import { Picker } from "@react-native-picker/picker";
import {
  ActivityIndicator,
  Animated,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import Toast from "react-native-toast-message";
import { createHospital, deleteHospital, getAllHospitals, HospitalResponse, updateHospital } from "../../services/HospitalService";
import { getDepartmentsByHospital, DepartmentResponse } from "../../services/DepartmentService";
import PrimaryButton from "../buttons/PrimaryButton";
import CustomInput from "../inputs/CustomInput";
import CustomSelect from "../inputs/CustomSelect";

import { AdminTheme, getStatusStyle } from "../../constants/adminTheme";
import PaginationControls from "../ui/PaginationControls";
import SearchBar from "../ui/SearchBar";
import VerifyClinicScreen from "./VerifyClinicScreen";
import LoadingIndicator from "../ui/LoadingIndicator";

const PAGE_SIZE = 3;

/* ── Departments Dropdown inside each hospital card ── */
function HospitalDepartmentsDropdown({ hospitalId }: { hospitalId: string }) {
  const [expanded, setExpanded] = useState(false);
  const [departments, setDepartments] = useState<DepartmentResponse[]>([]);
  const [loading, setLoading] = useState(false);
  const [fetched, setFetched] = useState(false);

  const toggle = async () => {
    const willExpand = !expanded;
    setExpanded(willExpand);

    if (willExpand && !fetched) {
      try {
        setLoading(true);
        const deps = await getDepartmentsByHospital(hospitalId);
        setDepartments(deps);
        setFetched(true);
      } catch {
        setDepartments([]);
      } finally {
        setLoading(false);
      }
    }
  };

  return (
    <View style={styles.deptDropdownContainer}>
      <TouchableOpacity
        onPress={toggle}
        style={styles.deptDropdownHeader}
        activeOpacity={0.7}
      >
        <View style={styles.deptDropdownLabel}>
          <Ionicons name="medical-outline" size={14} color="#6366F1" />
          <Text style={styles.deptDropdownLabelText}>Departments</Text>
          {fetched && (
            <View style={styles.deptCountBadge}>
              <Text style={styles.deptCountText}>{departments.length}</Text>
            </View>
          )}
        </View>
        <Ionicons
          name={expanded ? "chevron-up" : "chevron-down"}
          size={16}
          color={AdminTheme.textSecondary}
        />
      </TouchableOpacity>

      {expanded && (
        <View style={styles.deptListContainer}>
          {loading ? (
            <View style={styles.deptLoadingContainer}>
              <ActivityIndicator size="small" color="#6366F1" />
            </View>
          ) : departments.length === 0 ? (
            <Text style={styles.deptEmptyText}>No departments added yet</Text>
          ) : (
            departments.map((d) => (
              <View key={d.id} style={styles.deptChip}>
                <Ionicons name="ellipse" size={6} color="#6366F1" />
                <Text style={styles.deptChipText}>{d.departmentName}</Text>
              </View>
            ))
          )}
        </View>
      )}
    </View>
  );
}

interface AnimatedHospitalCardProps {
  hospital: HospitalResponse;
  index: number;
  direction: "next" | "prev";
  onVerify: (h: HospitalResponse) => void;
  onEdit: (h: HospitalResponse) => void;
  onDelete: (id: string, name: string) => void;
}

function AnimatedHospitalCard({
  hospital,
  index,
  direction,
  onVerify,
  onEdit,
  onDelete,
}: AnimatedHospitalCardProps) {
  const [animValue] = useState(() => new Animated.Value(0));

  useEffect(() => {
    animValue.setValue(0);
    Animated.timing(animValue, {
      toValue: 1,
      duration: 320,
      delay: index * 100,
      useNativeDriver: Platform.OS !== "web",
    }).start();
  }, [animValue, hospital.id, direction, index]);

  const initialTranslateX = direction === "next" ? 40 : -40;

  const translateX = animValue.interpolate({
    inputRange: [0, 1],
    outputRange: [initialTranslateX, 0],
  });

  const translateY = animValue.interpolate({
    inputRange: [0, 1],
    outputRange: [12, 0],
  });

  const opacity = animValue.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
  });

  const statusStyle = getStatusStyle(hospital.verificationStatus || "PENDING");

  return (
    <Animated.View
      style={[
        styles.verticalCard,
        {
          borderTopColor: statusStyle.bg,
          borderTopWidth: 4,
          opacity,
          transform: [{ translateX }, { translateY }],
        },
      ]}
    >
      {/* Subsection 1: Hospital Header info */}
      <View style={styles.horizontalCardContent}>
        <Text style={[styles.tableRowTitle, { flex: 1 }]} numberOfLines={1}>
          {hospital.hospitalName}
        </Text>
        <Text style={styles.tableRowSubtitle} numberOfLines={1}>
          {hospital.city}, {hospital.state}
        </Text>
      </View>

      {/* Subsection 2: Badges & status info */}
      <View style={styles.cardBadgeRow}>
        <View style={styles.pillBadgeNeutral}>
          <Text style={styles.pillBadgeNeutralText}>{hospital.hospitalType}</Text>
        </View>
        <View style={[styles.statusBadgeDot, { backgroundColor: statusStyle.bg }]}>
          <View style={[styles.statusDot, { backgroundColor: statusStyle.text }]} />
          <Text style={[styles.statusBadgeText, { color: statusStyle.text }]}>
            {hospital.verificationStatus === "APPROVED" || hospital.status === "ACTIVE"
              ? "ACTIVE"
              : hospital.verificationStatus || "PENDING"}
          </Text>
        </View>
      </View>

      {/* Subsection 3: Departments Dropdown */}
      <HospitalDepartmentsDropdown hospitalId={hospital.id} />

      {/* Subsection 4: Actions */}
      <View style={styles.horizontalCardActions}>
        <TouchableOpacity
          onPress={() => onVerify(hospital)}
          style={styles.cardActionBtn}
          activeOpacity={0.7}
        >
          <Ionicons name="shield-checkmark-outline" size={16} color={AdminTheme.success} />
          <Text style={{ color: AdminTheme.success, fontSize: 13, fontWeight: "600" }}>Verify</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => onEdit(hospital)}
          style={styles.cardActionBtn}
          activeOpacity={0.7}
        >
          <Ionicons name="create-outline" size={16} color={AdminTheme.info} />
          <Text style={{ color: AdminTheme.info, fontSize: 13, fontWeight: "600" }}>Edit</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => onDelete(hospital.id, hospital.hospitalName || "Hospital")}
          style={styles.cardActionBtn}
          activeOpacity={0.7}
        >
          <Ionicons name="trash-outline" size={16} color={AdminTheme.danger} />
          <Text style={{ color: AdminTheme.danger, fontSize: 13, fontWeight: "600" }}>Delete</Text>
        </TouchableOpacity>
      </View>
    </Animated.View>
  );
}

interface HospitalsTabProps {
  selectedHospitalId?: string;
  onHospitalChange?: (hospitalId: string) => void | Promise<void>;
  onHospitalListMutated?: () => void | Promise<void>;
}

export default function HospitalsTab({
  selectedHospitalId,
  onHospitalChange,
  onHospitalListMutated,
}: HospitalsTabProps = {}) {
  const [allHospitals, setAllHospitals] = useState<HospitalResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedFilter, setSelectedFilter] = useState<"PENDING" | "ACTIVE" | "REJECTED" | null>(null);
  const [selectedHospitalFilter, setSelectedHospitalFilter] = useState<string>("");
  const [page, setPage] = useState(0);
  const [slideDirection, setSlideDirection] = useState<"next" | "prev">("next");

  const blurActiveFocus = () => {
    if (Platform.OS === "web" && typeof document !== "undefined" && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  };

  // Manage Hospital Modal
  const [showManageModal, setShowManageModal] = useState(false);
  const [hId, setHId] = useState("");
  const [hName, setHName] = useState("");
  const [hEmail, setHEmail] = useState("");
  const [hPhone, setHPhone] = useState("");
  const [hAddress, setHAddress] = useState("");
  const [hCity, setHCity] = useState("");
  const [hState, setHState] = useState("");
  const [hPin, setHPin] = useState("");
  const [hLatitude, setHLatitude] = useState("");
  const [hLongitude, setHLongitude] = useState("");
  const [hType, setHType] = useState("CLINIC");
  const [hRegNo, setHRegNo] = useState("");
  const [saving, setSaving] = useState(false);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  const clearError = (field: string) => {
    if (formErrors[field]) {
      setFormErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const validateHospitalForm = () => {
    const newErrors: Record<string, string> = {};

    // Hospital Name
    if (!hName.trim()) {
      newErrors.name = "Hospital name is required";
    } else if (hName.trim().length < 3) {
      newErrors.name = "Name must be at least 3 characters";
    } else if (hName.trim().length > 100) {
      newErrors.name = "Name cannot exceed 100 characters";
    }

    // Email
    const emailRegex = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
    if (!hEmail.trim()) {
      newErrors.email = "Email address is required";
    } else if (!emailRegex.test(hEmail.trim())) {
      newErrors.email = "Please enter a valid email address";
    } else if (hEmail.trim().length > 100) {
      newErrors.email = "Email cannot exceed 100 characters";
    }

    // Phone Number (10 digits)
    const cleanPhone = hPhone.trim().replace(/\D/g, "");
    if (!hPhone.trim()) {
      newErrors.phone = "Phone number is required";
    } else if (cleanPhone.length !== 10) {
      newErrors.phone = "Phone number must be exactly 10 digits";
    }

    // Address
    if (!hAddress.trim()) {
      newErrors.address = "Address is required";
    } else if (hAddress.trim().length < 5) {
      newErrors.address = "Address must be at least 5 characters";
    } else if (hAddress.trim().length > 255) {
      newErrors.address = "Address cannot exceed 255 characters";
    }

    // City
    if (!hCity.trim()) {
      newErrors.city = "City is required";
    } else if (hCity.trim().length < 2 || hCity.trim().length > 50) {
      newErrors.city = "City must be between 2 and 50 characters";
    } else if (!/^[a-zA-Z\s]+$/.test(hCity.trim())) {
      newErrors.city = "City must contain only letters";
    }

    // State
    if (!hState.trim()) {
      newErrors.state = "State is required";
    } else if (hState.trim().length < 2 || hState.trim().length > 50) {
      newErrors.state = "State must be between 2 and 50 characters";
    } else if (!/^[a-zA-Z\s]+$/.test(hState.trim())) {
      newErrors.state = "State must contain only letters";
    }

    // PIN Code (6 digits)
    const cleanPin = hPin.trim().replace(/\D/g, "");
    if (!hPin.trim()) {
      newErrors.pin = "PIN code is required";
    } else if (!/^[1-9][0-9]{5}$/.test(cleanPin)) {
      newErrors.pin = "PIN code must be a valid 6-digit code";
    }

    // Registration Number (exactly 8 characters)
    if (!hRegNo.trim()) {
      newErrors.regNo = "Registration number is required";
    } else if (hRegNo.trim().length !== 8) {
      newErrors.regNo = "Registration number must be exactly 8 characters";
    } else if (!/^[a-zA-Z0-9/_\-]+$/.test(hRegNo.trim())) {
      newErrors.regNo = "Registration number must be alphanumeric";
    }

    // Hospital Type
    if (!hType) {
      newErrors.type = "Hospital type is required";
    }

    setFormErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Verify Modal
  const [showVerifyModal, setShowVerifyModal] = useState(false);
  const [selectedHospital, setSelectedHospital] = useState<HospitalResponse | null>(null);

  const fetchHospitals = async (search = "") => {
    try {
      setLoading(true);
      setError(false);
      // Fetch up to 100 items to support responsive 3-tab filtering and page size 3
      const data = await getAllHospitals(search, 0, 100);
      setAllHospitals(data.content || []);
    } catch (err) {
      console.log("Error fetching hospitals", err);
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      void fetchHospitals(searchQuery);
    }, 400);

    return () => clearTimeout(delayDebounceFn);
  }, [searchQuery]);

  // Counts for the 3 filters
  const counts = useMemo(() => {
    return {
      pending: allHospitals.filter(
        (h) => (h.verificationStatus || "PENDING").toUpperCase() === "PENDING"
      ).length,
      active: allHospitals.filter(
        (h) =>
          (h.verificationStatus || "").toUpperCase() === "APPROVED" ||
          (h.status || "").toUpperCase() === "ACTIVE"
      ).length,
      rejected: allHospitals.filter(
        (h) => (h.verificationStatus || "").toUpperCase() === "REJECTED"
      ).length,
    };
  }, [allHospitals]);

  // Filtered by selected tab and dropdown filter
  const filteredHospitals = useMemo(() => {
    let list = allHospitals;

    if (selectedHospitalFilter) {
      list = list.filter((h) => h.id === selectedHospitalFilter);
    }

    if (!selectedFilter) return list;
    if (selectedFilter === "PENDING") {
      return list.filter(
        (h) => (h.verificationStatus || "PENDING").toUpperCase() === "PENDING"
      );
    }
    if (selectedFilter === "ACTIVE") {
      return list.filter(
        (h) =>
          (h.verificationStatus || "").toUpperCase() === "APPROVED" ||
          (h.status || "").toUpperCase() === "ACTIVE"
      );
    }
    if (selectedFilter === "REJECTED") {
      return list.filter(
        (h) => (h.verificationStatus || "").toUpperCase() === "REJECTED"
      );
    }
    return list;
  }, [allHospitals, selectedHospitalFilter, selectedFilter]);

  const totalPages = Math.ceil(filteredHospitals.length / PAGE_SIZE) || 0;
  const totalElements = filteredHospitals.length;

  const displayedHospitals = useMemo(() => {
    const start = page * PAGE_SIZE;
    return filteredHospitals.slice(start, start + PAGE_SIZE);
  }, [filteredHospitals, page]);

  const handleFilterSelect = (filter: "PENDING" | "ACTIVE" | "REJECTED") => {
    setSlideDirection("next");
    setPage(0);
    setSelectedFilter((prev) => (prev === filter ? null : filter));
  };

  const handleHospitalFilterChange = (val: string) => {
    setSlideDirection("next");
    setPage(0);
    setSelectedHospitalFilter(val);
  };

  const hospitalFilterOptions = useMemo(() => {
    const options: { label: string; value: string }[] = [
      { label: "All Hospitals", value: "" },
    ];
    allHospitals.forEach((h) => {
      options.push({
        label: h.hospitalName || "Hospital",
        value: h.id,
      });
    });
    return options;
  }, [allHospitals]);

  const handlePageChange = (newPage: number) => {
    if (newPage === page) return;
    setSlideDirection(newPage > page ? "next" : "prev");
    setPage(newPage);
  };

  const openAdd = () => {
    setHId(""); setHName(""); setHEmail(""); setHPhone(""); setHAddress("");
    setHCity(""); setHState(""); setHPin(""); setHRegNo(""); setHType("CLINIC");
    setHLatitude("");
    setHLongitude("");
    setFormErrors({});
    setShowManageModal(true);
  };

  const openEdit = (h: HospitalResponse) => {
    setHId(h.id); setHName(h.hospitalName || ""); setHEmail(h.email || ""); setHPhone(h.phoneNumber || "");
    setHAddress(h.address || ""); setHCity(h.city || ""); setHState(h.state || "");
    setHPin(h.postalCode || ""); setHRegNo(h.registrationNumber || ""); setHType(h.hospitalType || "CLINIC");
    setHLatitude(
      h.latitude !== undefined && h.latitude !== null
        ? String(h.latitude)
        : ""
    );
    setHLongitude(
      h.longitude !== undefined && h.longitude !== null
        ? String(h.longitude)
        : ""
    );
    setFormErrors({});
    setShowManageModal(true);
  };

  const openVerify = (h: HospitalResponse) => {
    setSelectedHospital(h);


    setShowVerifyModal(true);
  };

  const handleSaveHospital = async () => {
    if (!validateHospitalForm()) {
      Toast.show({
        type: "error",
        text1: "Validation Error",
        text2: "Please check the highlighted fields",
      });
      return;
    }

    try {
      setSaving(true);
      const data = {
        hospitalName: hName.trim(),
        email: hEmail.trim().toLowerCase(),
        phoneNumber: hPhone.trim(),
        address: hAddress.trim(),
        city: hCity.trim(),
        state: hState.trim(),
        postalCode: hPin.trim(),
        hospitalType: hType,
        registrationNumber: hRegNo.trim(),
        latitude: hLatitude.trim()
          ? Number(hLatitude)
          : undefined,
        longitude: hLongitude.trim()
          ? Number(hLongitude)
          : undefined,
      };
      if (hId) {
        await updateHospital(hId, data);
        Toast.show({ type: "success", text1: "Hospital Updated" });
      } else {
        await createHospital(data);
        Toast.show({ type: "success", text1: "Hospital Created" });
      }
      blurActiveFocus();
      setShowManageModal(false);
      await fetchHospitals(searchQuery);
      if (onHospitalListMutated) {
        await onHospitalListMutated();
      }
    } catch (err: any) {
      const backendErrors = err?.response?.data?.errors;
      if (backendErrors && typeof backendErrors === "object") {
        const mappedErrors: Record<string, string> = {};
        if (backendErrors.hospitalName) mappedErrors.name = backendErrors.hospitalName;
        if (backendErrors.email) mappedErrors.email = backendErrors.email;
        if (backendErrors.phoneNumber) mappedErrors.phone = backendErrors.phoneNumber;
        if (backendErrors.address) mappedErrors.address = backendErrors.address;
        if (backendErrors.city) mappedErrors.city = backendErrors.city;
        if (backendErrors.state) mappedErrors.state = backendErrors.state;
        if (backendErrors.postalCode) mappedErrors.pin = backendErrors.postalCode;
        if (backendErrors.registrationNumber) mappedErrors.regNo = backendErrors.registrationNumber;
        if (backendErrors.hospitalType) mappedErrors.type = backendErrors.hospitalType;
        setFormErrors(mappedErrors);
      }

      const message = err?.response?.data?.message || err?.message || "Unable to save hospital";
      if (message.toLowerCase().includes("email")) {
        setFormErrors((prev) => ({ ...prev, email: message }));
      } else if (message.toLowerCase().includes("registration")) {
        setFormErrors((prev) => ({ ...prev, regNo: message }));
      }

      Toast.show({ type: "error", text1: "Validation Error", text2: message });
    } finally {
      setSaving(false);
    }
  };

  // Delete State
  const [deletingHospitalId, setDeletingHospitalId] = useState<string | null>(null);
  const [deletingHospitalName, setDeletingHospitalName] = useState("");
  const [deleteLoading, setDeleteLoading] = useState(false);

  const confirmDelete = (id: string, name: string) => {
    setDeletingHospitalId(id);
    setDeletingHospitalName(name);
  };

  const handleConfirmDelete = async () => {
    if (!deletingHospitalId) return;
    try {
      setDeleteLoading(true);
      await deleteHospital(deletingHospitalId);
      Toast.show({ type: "success", text1: "Hospital Deactivated", text2: `${deletingHospitalName} has been deactivated.` });
      setDeletingHospitalId(null);
      setDeletingHospitalName("");
      await fetchHospitals(searchQuery);
      if (onHospitalListMutated) {
        await onHospitalListMutated();
      }
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: "Delete Failed",
        text2: err?.response?.data?.message || err?.message || "Unable to deactivate hospital",
      });
    } finally {
      setDeleteLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      {/* Pinned / Frozen Controls Section */}
      <View style={styles.frozenHeaderSection}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Manage Hospitals</Text>
          <TouchableOpacity onPress={openAdd} style={styles.addBtn}>
            <Text style={styles.addBtnText}>Add Hospital</Text>
            <Ionicons name="add" size={16} color="#fff" />
          </TouchableOpacity>
        </View>

        <SearchBar
          value={searchQuery}
          onChangeText={(text) => {
            setSearchQuery(text);
            setPage(0);
          }}
          placeholder="Search hospitals by name, city, or state..."
        />

        {/* 3 Status Filters */}
        <View style={styles.filterRow}>
          <TouchableOpacity
            style={[
              styles.filterChip,
              selectedFilter === "PENDING" && styles.filterChipPendingActive,
            ]}
            onPress={() => handleFilterSelect("PENDING")}
            activeOpacity={0.7}
          >
            <View style={[styles.filterDot, { backgroundColor: "#F59E0B" }]} />
            <Text
              style={[
                styles.filterChipText,
                selectedFilter === "PENDING" && styles.filterChipTextPendingActive,
              ]}
            >
              Pending
            </Text>
            <View
              style={[
                styles.filterCountBadge,
                selectedFilter === "PENDING" && styles.filterCountBadgePending,
              ]}
            >
              <Text
                style={[
                  styles.filterCountText,
                  selectedFilter === "PENDING" && styles.filterCountTextPending,
                ]}
              >
                {counts.pending}
              </Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.filterChip,
              selectedFilter === "ACTIVE" && styles.filterChipActiveActive,
            ]}
            onPress={() => handleFilterSelect("ACTIVE")}
            activeOpacity={0.7}
          >
            <View style={[styles.filterDot, { backgroundColor: "#10B981" }]} />
            <Text
              style={[
                styles.filterChipText,
                selectedFilter === "ACTIVE" && styles.filterChipTextActiveActive,
              ]}
            >
              Active
            </Text>
            <View
              style={[
                styles.filterCountBadge,
                selectedFilter === "ACTIVE" && styles.filterCountBadgeActive,
              ]}
            >
              <Text
                style={[
                  styles.filterCountText,
                  selectedFilter === "ACTIVE" && styles.filterCountTextActive,
                ]}
              >
                {counts.active}
              </Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.filterChip,
              selectedFilter === "REJECTED" && styles.filterChipRejectedActive,
            ]}
            onPress={() => handleFilterSelect("REJECTED")}
            activeOpacity={0.7}
          >
            <View style={[styles.filterDot, { backgroundColor: "#EF4444" }]} />
            <Text
              style={[
                styles.filterChipText,
                selectedFilter === "REJECTED" && styles.filterChipTextRejectedActive,
              ]}
            >
              Rejected
            </Text>
            <View
              style={[
                styles.filterCountBadge,
                selectedFilter === "REJECTED" && styles.filterCountBadgeRejected,
              ]}
            >
              <Text
                style={[
                  styles.filterCountText,
                  selectedFilter === "REJECTED" && styles.filterCountTextRejected,
                ]}
              >
                {counts.rejected}
              </Text>
            </View>
          </TouchableOpacity>
        </View>
      </View>

      {/* Scrollable Hospitals List */}
      <ScrollView
        style={styles.scrollList}
        contentContainerStyle={{ paddingBottom: 120 }}
        showsVerticalScrollIndicator={false}
      >


      {loading && allHospitals.length === 0 ? (
        <LoadingIndicator
          message="Loading Hospitals & Facilities..."
          color={AdminTheme.primary}
          variant="all"
        />
      ) : error ? (
        <View style={styles.center}>
          <Text style={{ color: AdminTheme.danger, marginBottom: 12 }}>Failed to load hospitals</Text>
          <TouchableOpacity onPress={() => fetchHospitals(searchQuery)} style={{ backgroundColor: AdminTheme.primary, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 8 }}>
            <Text style={{ color: "#FFF", fontWeight: "600" }}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : filteredHospitals.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyStateText}>
            {selectedFilter ? `No ${selectedFilter.toLowerCase()} hospitals found.` : "No hospitals found."}
          </Text>
        </View>
      ) : (
        <View>
          <View style={styles.hospitalListContainer}>
            {displayedHospitals.map((h, index) => (
              <AnimatedHospitalCard
                key={h.id}
                hospital={h}
                index={index}
                direction={slideDirection}
                onVerify={openVerify}
                onEdit={openEdit}
                onDelete={confirmDelete}
              />
            ))}
          </View>

          {totalElements > 0 && (
            <PaginationControls
              currentPage={page}
              totalPages={totalPages}
              totalElements={totalElements}
              onPageChange={handlePageChange}
            />
          )}
        </View>
      )}

      {/* VERIFY CLINIC MODAL */}
      {showVerifyModal && (
        <Modal
          visible={showVerifyModal}
          transparent={false}
          animationType="slide"
          onRequestClose={() => {
            blurActiveFocus();
            setShowVerifyModal(false);
          }}
        >
          <VerifyClinicScreen
            hospitalData={selectedHospital}
            onBack={() => {
              blurActiveFocus();
              setShowVerifyModal(false);
            }}
            onSaveSuccess={() => {
              blurActiveFocus();
              setShowVerifyModal(false);
              void fetchHospitals(searchQuery);
            }}
          />
        </Modal>
      )}

      {/* MANAGE MODAL */}
      {showManageModal && (
        <Modal
          visible={showManageModal}
          transparent
          animationType="slide"
          onRequestClose={() => {
            blurActiveFocus();
            setShowManageModal(false);
          }}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContainer}>
              <View style={styles.modalHeaderRow}>
                <Text style={styles.modalTitle}>{hId ? "Edit Hospital" : "Add Hospital"}</Text>
                <TouchableOpacity onPress={() => { blurActiveFocus(); setShowManageModal(false); }}><Ionicons name="close" size={24} color="#64748B" /></TouchableOpacity>
              </View>
              <ScrollView style={{ maxHeight: 500, marginTop: 10 }} showsVerticalScrollIndicator={false}>
              <CustomInput
                label="Hospital Name *"
                value={hName}
                onChangeText={(text) => {
                  setHName(text);
                  clearError("name");
                }}
                error={formErrors.name}
                placeholder="e.g. City General Hospital"
              />

              <CustomInput
                label="Official Email *"
                value={hEmail}
                onChangeText={(text) => {
                  setHEmail(text);
                  clearError("email");
                }}
                error={formErrors.email}
                keyboardType="email-address"
                autoCapitalize="none"
                placeholder="e.g. contact@cityhospital.com"
              />

              <CustomInput
                label="Phone Number *"
                value={hPhone}
                onChangeText={(text) => {
                  setHPhone(text.replace(/\D/g, "").slice(0, 10));
                  clearError("phone");
                }}
                error={formErrors.phone}
                keyboardType="phone-pad"
                maxLength={10}
                placeholder="10-digit phone number"
              />

              <CustomInput
                label="Address *"
                value={hAddress}
                onChangeText={(text) => {
                  setHAddress(text);
                  clearError("address");
                }}
                error={formErrors.address}
                placeholder="Building, street, landmark"
              />

              <CustomInput
                label="City *"
                value={hCity}
                onChangeText={(text) => {
                  setHCity(text);
                  clearError("city");
                }}
                error={formErrors.city}
                placeholder="e.g. Pune"
              />

              <CustomInput
                label="State *"
                value={hState}
                onChangeText={(text) => {
                  setHState(text);
                  clearError("state");
                }}
                error={formErrors.state}
                placeholder="e.g. Maharashtra"
              />

              <CustomInput
                label="PIN Code *"
                value={hPin}
                onChangeText={(text) => {
                  setHPin(text.replace(/\D/g, "").slice(0, 6));
                  clearError("pin");
                }}
                error={formErrors.pin}
                keyboardType="number-pad"
                maxLength={6}
                placeholder="6-digit PIN code"
              />

              <CustomInput
                label="Registration Number *"
                value={hRegNo}
                onChangeText={(text) => {
                  setHRegNo(text.slice(0, 8));
                  clearError("regNo");
                }}
                error={formErrors.regNo}
                maxLength={8}
                autoCapitalize="characters"
                placeholder="e.g. REG12345"
              />

              <CustomInput
                label="Latitude"
                value={hLatitude}
                onChangeText={(text) =>
                  setHLatitude(
                    text.replace(/[^0-9.-]/g, ""),
                  )
                }
                keyboardType="numbers-and-punctuation"
                placeholder="e.g. 19.7665"
              />

              <CustomInput
                label="Longitude"
                value={hLongitude}
                onChangeText={(text) =>
                  setHLongitude(
                    text.replace(/[^0-9.-]/g, ""),
                  )
                }
                keyboardType="numbers-and-punctuation"
                placeholder="e.g. 74.4776"
              />

              <CustomSelect
                label="Hospital Type *"
                value={hType}
                onValueChange={(val) => {
                  setHType(val);
                  clearError("type");
                }}
                error={formErrors.type}
                options={[
                  { label: "Clinic", value: "CLINIC" },
                  { label: "Government", value: "GOVERNMENT" },
                  { label: "Private", value: "PRIVATE" },
                  { label: "Trust", value: "TRUST" },
                ]}
              />

              <View style={styles.modalActionRow}>
                <TouchableOpacity onPress={() => { blurActiveFocus(); setShowManageModal(false); }} style={styles.modalCancelBtn}><Text style={styles.modalCancelText}>Cancel</Text></TouchableOpacity>
                <PrimaryButton title="Save" onPress={handleSaveHospital} loading={saving} style={{ paddingHorizontal: 30 }} />
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
      )}

      {/* DELETE CONFIRMATION MODAL */}
      {Boolean(deletingHospitalId) && (
        <Modal
          visible={Boolean(deletingHospitalId)}
          transparent={true}
          animationType="fade"
          onRequestClose={() => setDeletingHospitalId(null)}
        >
          <View style={styles.modalOverlay}>
            <View style={[styles.modalContainer, { maxWidth: 400 }]}>
              <View style={{ alignItems: "center", marginBottom: 16 }}>
                <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: "#FEE2E2", alignItems: "center", justifyContent: "center", marginBottom: 12 }}>
                  <Ionicons name="warning-outline" size={26} color="#DC2626" />
                </View>
                <Text style={[styles.modalTitle, { textAlign: "center" }]}>Deactivate Hospital?</Text>
                <Text style={{ fontSize: 14, color: "#64748B", textAlign: "center", marginTop: 8, lineHeight: 20 }}>
                  Are you sure you want to deactivate <Text style={{ fontWeight: "700", color: "#0F172A" }}>{deletingHospitalName}</Text>?
                  This hospital will be marked as inactive and will no longer appear for patient appointments.
                </Text>
              </View>

              <View style={styles.modalActionRow}>
                <TouchableOpacity
                  onPress={() => setDeletingHospitalId(null)}
                  style={styles.modalCancelBtn}
                  disabled={deleteLoading}
                >
                  <Text style={styles.modalCancelText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={handleConfirmDelete}
                  disabled={deleteLoading}
                  style={{
                    backgroundColor: "#DC2626",
                    paddingHorizontal: 20,
                    paddingVertical: 12,
                    borderRadius: 10,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 6,
                  }}
                >
                  {deleteLoading ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <>
                      <Ionicons name="trash-outline" size={16} color="#fff" />
                      <Text style={{ color: "#fff", fontWeight: "700", fontSize: 14 }}>Deactivate</Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 16 },
  frozenHeaderSection: {
    backgroundColor: "#F8FAFC",
    paddingTop: 4,
    zIndex: 10,
  },
  scrollList: {
    flex: 1,
  },
  center: { flex: 1, justifyContent: "center", alignItems: "center", minHeight: 200 },
  sectionHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 15 },
  sectionTitle: { fontSize: 18, fontWeight: "bold", color: "#334155" },
  addBtn: { flexDirection: "row", alignItems: "center", backgroundColor: "#8B5CF6", paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, gap: 4 },
  addBtnText: { color: "#fff", fontSize: 13, fontWeight: "bold" },
  emptyState: { padding: 30, alignItems: "center", backgroundColor: "rgba(255,255,255,0.5)", borderRadius: 12 },
  emptyStateText: { color: "#64748B" },
  filterRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 10,
    marginBottom: 16,
  },
  filterChip: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 9,
    paddingHorizontal: 8,
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    borderWidth: 1.5,
    borderColor: "#E2E8F0",
    gap: 6,
    ...AdminTheme.shadows.soft,
  },
  filterChipPendingActive: {
    backgroundColor: "#FEF3C7",
    borderColor: "#F59E0B",
  },
  filterChipActiveActive: {
    backgroundColor: "#D1FAE5",
    borderColor: "#10B981",
  },
  filterChipRejectedActive: {
    backgroundColor: "#FEE2E2",
    borderColor: "#EF4444",
  },
  filterDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  filterChipText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#64748B",
  },
  filterChipTextPendingActive: {
    color: "#92400E",
    fontWeight: "700",
  },
  filterChipTextActiveActive: {
    color: "#065F46",
    fontWeight: "700",
  },
  filterChipTextRejectedActive: {
    color: "#991B1B",
    fontWeight: "700",
  },
  filterCountBadge: {
    backgroundColor: "#F1F5F9",
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 10,
    minWidth: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  filterCountBadgePending: {
    backgroundColor: "#FDE68A",
  },
  filterCountBadgeActive: {
    backgroundColor: "#A7F3D0",
  },
  filterCountBadgeRejected: {
    backgroundColor: "#FECACA",
  },
  filterCountText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#475569",
  },
  filterCountTextPending: {
    color: "#92400E",
  },
  filterCountTextActive: {
    color: "#065F46",
  },
  filterCountTextRejected: {
    color: "#991B1B",
  },
  hospitalListContainer: {
    minHeight: 460,
    justifyContent: "flex-start",
  },
  cardBadgeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginVertical: 12,
    flexWrap: "wrap",
  },
  verticalCard: { backgroundColor: AdminTheme.surface, width: "100%", padding: 16, borderRadius: AdminTheme.borderRadius.xl, ...AdminTheme.shadows.medium, marginBottom: 16 },
  horizontalCardContent: { flex: 1 },
  tableRowTitle: { fontSize: 16, fontWeight: "bold", color: AdminTheme.textPrimary, marginBottom: 4 },
  tableRowSubtitle: { fontSize: 13, color: AdminTheme.textSecondary },
  pillBadgeNeutral: { backgroundColor: "#F1F5F9", paddingHorizontal: 8, paddingVertical: 4, borderRadius: AdminTheme.borderRadius.pill, alignSelf: "flex-start" },
  pillBadgeNeutralText: { fontSize: 10, fontWeight: "bold", color: "#475569" },
  statusBadgeDot: { flexDirection: "row", alignItems: "center", paddingHorizontal: 10, paddingVertical: 6, borderRadius: AdminTheme.borderRadius.pill, alignSelf: "flex-start", gap: 6 },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  horizontalCardActions: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: AdminTheme.border },
  cardActionBtn: { flexDirection: "row", alignItems: "center", gap: 4, paddingVertical: 4 },
  modalOverlay: { flex: 1, backgroundColor: "rgba(15,23,42,0.5)", justifyContent: "center", alignItems: "center", padding: 16 },
  modalContainer: { backgroundColor: AdminTheme.surface, width: "100%", maxWidth: 460, borderRadius: AdminTheme.borderRadius.xl, padding: 20, overflow: "hidden", ...AdminTheme.shadows.medium },
  modalHeaderRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 15 },
  modalTitle: { fontSize: 20, fontWeight: "bold", color: AdminTheme.textPrimary },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: AdminTheme.borderRadius.pill },
  statusBadgeText: { fontSize: 11, fontWeight: "800", textTransform: "uppercase", letterSpacing: 0.5 },
  detailsCard: { backgroundColor: AdminTheme.surfaceAlt, padding: 15, borderRadius: 12, marginBottom: 15, borderWidth: 1, borderColor: AdminTheme.border },
  detailText: { fontSize: 14, color: AdminTheme.textPrimary, marginBottom: 4 },
  sectionLabel: { fontSize: 15, fontWeight: "bold", color: AdminTheme.textPrimary, marginTop: 10, marginBottom: 10 },
  checkboxRow: { flexDirection: "row", alignItems: "center", marginBottom: 12, gap: 10, backgroundColor: AdminTheme.surfaceAlt, padding: 15, borderRadius: 12, borderWidth: 1, borderColor: AdminTheme.border },
  checkboxLabel: { fontSize: 15, color: AdminTheme.textPrimary, fontWeight: "600" },
  statusButtonsRow: { flexDirection: "row", gap: 10, marginBottom: 20 },
  bigActionBtn: { flex: 1, paddingVertical: 16, borderRadius: 12, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 8 },
  bigActionBtnText: { fontSize: 16, fontWeight: "bold" },
  pickerContainer: { backgroundColor: "#F1F5F9", borderRadius: 12, overflow: "hidden", marginBottom: 15, borderWidth: 1, borderColor: "rgba(0,0,0,0.05)", minHeight: 48, justifyContent: "center", width: "100%", maxWidth: "100%" as any },
  pickerContainerError: {
    borderColor: "#EF4444",
    borderWidth: 1.5,
  },
  pickerErrorText: {
    fontSize: 12,
    color: "#EF4444",
    marginTop: -10,
    marginBottom: 12,
    marginLeft: 4,
  },
  picker: { height: 50, color: "#1E293B", borderWidth: 0, outlineStyle: "none" as any, width: "100%", maxWidth: "100%" as any },
  modalActionRow: { flexDirection: "row", justifyContent: "flex-end", alignItems: "center", gap: 12, marginTop: 20 },
  modalCancelBtn: { padding: 12 },
  modalCancelText: { color: "#64748B", fontWeight: "bold" },
  label: { fontSize: 14, color: "#64748B", fontWeight: "600", marginBottom: 6, marginTop: 10 },
  detailTitle: {
    fontSize: 16, fontWeight: "bold", color: AdminTheme.textPrimary, marginBottom: 10,
  },

  checkboxHint: {
    fontSize: 12, color: AdminTheme.textSecondary, marginTop: 3,
  },

  remarksInput: {
    borderWidth: 1,
    borderColor: AdminTheme.border,
    backgroundColor: AdminTheme.surfaceAlt,
    borderRadius: 12,
    padding: 12,
    minHeight: 100,
    fontSize: 14,
    color: AdminTheme.textPrimary,
    marginBottom: 15,
  },

  verificationSummaryCard: {
    backgroundColor: AdminTheme.primaryBg,
    borderWidth: 1,
    borderColor: AdminTheme.border,
    borderRadius: 12,
    padding: 15,
    marginTop: 5,
  },

  summaryTitle: {
    fontSize: 14,
    fontWeight: "bold",
    color: AdminTheme.textPrimary,
    marginBottom: 8,
  },

  summaryItem: {
    fontSize: 13,
    color: AdminTheme.textSecondary,
    marginBottom: 5,
  },
  deptDropdownContainer: {
    marginTop: 8,
    borderTopWidth: 1,
    borderTopColor: AdminTheme.border,
    paddingTop: 8,
  },
  deptDropdownHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 4,
    paddingHorizontal: 2,
  },
  deptDropdownLabel: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  deptDropdownLabelText: {
    fontSize: 12,
    fontWeight: "700",
    color: AdminTheme.textSecondary,
  },
  deptCountBadge: {
    backgroundColor: "rgba(99, 102, 241, 0.1)",
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 10,
    marginLeft: 4,
  },
  deptCountText: {
    fontSize: 10,
    fontWeight: "700",
    color: "#6366F1",
  },
  deptListContainer: {
    marginTop: 6,
    gap: 4,
  },
  deptChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(99, 102, 241, 0.06)",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: "rgba(99, 102, 241, 0.12)",
  },
  deptChipText: {
    fontSize: 12,
    fontWeight: "500",
    color: AdminTheme.textPrimary,
  },
  deptEmptyText: {
    fontSize: 12,
    color: AdminTheme.textSecondary,
    fontStyle: "italic",
    paddingVertical: 4,
    paddingHorizontal: 2,
  },
  deptLoadingContainer: {
    paddingVertical: 8,
    alignItems: "center",
  },
});
