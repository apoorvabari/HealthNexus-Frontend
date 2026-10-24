import { Ionicons } from "@expo/vector-icons";
import { Picker } from "@react-native-picker/picker";
import React, { useEffect, useState } from "react";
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
import {
  createDepartment,
  deleteDepartment,
  DepartmentAnalyticsResponse,
  DepartmentDoctorResponse,
  DepartmentResponse,
  getAllDepartments,
  getDepartmentAnalytics,
  getDoctorsByDepartment,
  updateDepartment,
} from "../../services/DepartmentService";
import {
  getAllHospitals,
  HospitalResponse,
} from "../../services/HospitalService";
import PrimaryButton from "../buttons/PrimaryButton";
import CustomInput from "../inputs/CustomInput";
import CustomSelect from "../inputs/CustomSelect";

import { AdminTheme, getStatusStyle } from "../../constants/adminTheme";
import PaginationControls from "../ui/PaginationControls";
import SearchBar from "../ui/SearchBar";
import LoadingIndicator from "../ui/LoadingIndicator";
interface AnimatedDepartmentCardProps {
  department: DepartmentResponse;
  index: number;
  hospital?: HospitalResponse;
  openDoctors: (dept: DepartmentResponse) => void;
  openAnalytics: (dept: DepartmentResponse) => void;
  openEdit: (dept: DepartmentResponse) => void;
  handleDelete: (id: string) => void;
}

function AnimatedDepartmentCard({
  department,
  index,
  hospital,
  openDoctors,
  openAnalytics,
  openEdit,
  handleDelete,
}: AnimatedDepartmentCardProps) {
  const [animValue] = useState(() => new Animated.Value(0));

  useEffect(() => {
    animValue.setValue(0);
    Animated.timing(animValue, {
      toValue: 1,
      duration: 380,
      delay: index * 120, // staggered left-to-right slide one by one!
      useNativeDriver: Platform.OS !== "web",
    }).start();
  }, [animValue, department.id, index]);

  const translateX = animValue.interpolate({
    inputRange: [0, 1],
    outputRange: [-60, 0], // slide from left to right!
  });

  const opacity = animValue.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
  });

  const deptName: string = department.departmentName || "";
  const status: string = (department.status || "ACTIVE").toUpperCase();
  const isActive = status === "ACTIVE";

  const deptLower = deptName.toLowerCase();
  let iconName: any = "medical";
  let iconColor = "#059669";
  let iconBg = "#D1FAE5";
  let watermarkColor = "#059669";
  if (deptLower.includes("cardio") || deptLower.includes("heart")) {
    iconName = "heart"; iconColor = "#2563EB"; iconBg = "#DBEAFE"; watermarkColor = "#2563EB";
  } else if (deptLower.includes("ortho") || deptLower.includes("bone")) {
    iconName = "body"; iconColor = "#059669"; iconBg = "#D1FAE5"; watermarkColor = "#059669";
  } else if (deptLower.includes("neuro") || deptLower.includes("brain")) {
    iconName = "flash"; iconColor = "#7C3AED"; iconBg = "#EDE9FE"; watermarkColor = "#7C3AED";
  } else if (deptLower.includes("eye") || deptLower.includes("ophthal")) {
    iconName = "eye"; iconColor = "#0891B2"; iconBg = "#CFFAFE"; watermarkColor = "#0891B2";
  } else if (deptLower.includes("dental") || deptLower.includes("teeth")) {
    iconName = "happy"; iconColor = "#DB2777"; iconBg = "#FCE7F3"; watermarkColor = "#DB2777";
  } else if (deptLower.includes("paediat") || deptLower.includes("child") || deptLower.includes("pedia")) {
    iconName = "people"; iconColor = "#D97706"; iconBg = "#FEF3C7"; watermarkColor = "#D97706";
  } else if (deptLower.includes("oncol") || deptLower.includes("cancer")) {
    iconName = "nuclear"; iconColor = "#DC2626"; iconBg = "#FEE2E2"; watermarkColor = "#DC2626";
  } else if (deptLower.includes("gyne") || deptLower.includes("obst")) {
    iconName = "rose"; iconColor = "#EC4899"; iconBg = "#FCE7F3"; watermarkColor = "#EC4899";
  } else if (deptLower.includes("radiol") || deptLower.includes("imaging")) {
    iconName = "scan"; iconColor = "#0284C7"; iconBg = "#E0F2FE"; watermarkColor = "#0284C7";
  } else if (deptLower.includes("emergency") || deptLower.includes("icu")) {
    iconName = "warning"; iconColor = "#DC2626"; iconBg = "#FEE2E2"; watermarkColor = "#DC2626";
  } else if (deptLower.includes("surg")) {
    iconName = "cut"; iconColor = "#0891B2"; iconBg = "#CFFAFE"; watermarkColor = "#0891B2";
  }

  return (
    <Animated.View
      style={[
        styles.richCard,
        {
          opacity,
          transform: [{ translateX }],
        },
      ]}
    >
      {/* Card Body */}
      <View style={styles.richCardBody}>
        {/* Left Icon */}
        <View style={[styles.deptIconBox, { backgroundColor: iconBg }]}>
          <Ionicons name={iconName} size={36} color={iconColor} />
        </View>

        {/* Middle Content */}
        <View style={styles.richCardContent}>
          {/* Status Badge */}
          <View style={[styles.statusPill, { backgroundColor: isActive ? "#D1FAE5" : "#FEE2E2" }]}>
            <View style={[styles.statusDot, { backgroundColor: isActive ? "#10B981" : "#EF4444" }]} />
            <Text style={[styles.statusPillText, { color: isActive ? "#065F46" : "#991B1B" }]}>
              {status}
            </Text>
          </View>

          {/* Name */}
          <Text style={styles.richCardTitle} numberOfLines={1}>
            {deptName}
          </Text>

          {/* Code row */}
          <View style={styles.richCardMetaRow}>
            <Ionicons name="document-text-outline" size={13} color="#64748B" />
            <Text style={styles.richCardMetaText}>
              Code: <Text style={{ fontWeight: "700", color: "#1E293B" }}>{department.departmentCode || "—"}</Text>
            </Text>
          </View>

          {/* Hospital row */}
          <View style={styles.richCardMetaRow}>
            <Ionicons name="business-outline" size={13} color="#64748B" />
            <Text style={styles.richCardMetaText} numberOfLines={1}>
              Hospital:{" "}
              <Text style={{ fontWeight: "700", color: "#1E293B" }}>
                {hospital?.hospitalName || department.hospitalName || "Unknown"}
              </Text>
            </Text>
          </View>

          {/* Description */}
          {department.description ? (
            <Text style={styles.richCardDesc} numberOfLines={2}>
              {department.description}
            </Text>
          ) : null}
        </View>

        {/* Watermark icon top-right */}
        <View style={styles.richCardWatermark}>
          <Ionicons name={iconName} size={72} color={watermarkColor} style={{ opacity: 0.08 }} />
        </View>
      </View>

      {/* Divider */}
      <View style={styles.richCardDivider} />

      {/* Action Buttons */}
      <View style={styles.richCardActions}>
        <TouchableOpacity
          onPress={() => openDoctors(department)}
          style={[styles.richActionBtn, { backgroundColor: "#ECFDF5" }]}
        >
          <Ionicons name="people" size={15} color="#059669" />
          <Text style={[styles.richActionText, { color: "#059669" }]}>Doctors</Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => openAnalytics(department)}
          style={[styles.richActionBtn, { backgroundColor: "#EFF6FF" }]}
        >
          <Ionicons name="stats-chart" size={15} color="#2563EB" />
          <Text style={[styles.richActionText, { color: "#2563EB" }]}>Stats</Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => openEdit(department)}
          style={[styles.richActionBtn, { backgroundColor: "#F5F3FF" }]}
        >
          <Ionicons name="create" size={15} color="#7C3AED" />
          <Text style={[styles.richActionText, { color: "#7C3AED" }]}>Edit</Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => handleDelete(department.id)}
          style={[styles.richActionBtn, { backgroundColor: "#FEF2F2" }]}
        >
          <Ionicons name="trash" size={15} color="#EF4444" />
          <Text style={[styles.richActionText, { color: "#EF4444" }]}>Delete</Text>
        </TouchableOpacity>
      </View>
    </Animated.View>
  );
}

interface DepartmentsTabProps {
  selectedHospitalId?: string;
}

export default function DepartmentsTab({ selectedHospitalId }: DepartmentsTabProps = {}) {
  // =========================================================
  // DEPARTMENT DATA
  // =========================================================

  const [departments, setDepartments] = useState<DepartmentResponse[]>([]);
  const [hospitals, setHospitals] = useState<HospitalResponse[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);

  // =========================================================
  // DEPARTMENT PAGINATION + SEARCH
  // =========================================================

  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);

  // =========================================================
  // DOCTORS MODAL
  // =========================================================

  const [showDoctorsModal, setShowDoctorsModal] = useState(false);

  const [selectedDepartment, setSelectedDepartment] =
    useState<DepartmentResponse | null>(null);

  const [doctors, setDoctors] = useState<DepartmentDoctorResponse[]>([]);
  const [doctorPage, setDoctorPage] = useState(0);
  const [doctorTotalPages, setDoctorTotalPages] = useState(0);
  const [doctorTotalElements, setDoctorTotalElements] = useState(0);
  const [doctorsLoading, setDoctorsLoading] = useState(false);

  // =========================================================
  // ANALYTICS MODAL
  // =========================================================

  const [showAnalyticsModal, setShowAnalyticsModal] = useState(false);

  const [departmentAnalytics, setDepartmentAnalytics] =
    useState<DepartmentAnalyticsResponse | null>(null);

  const [analyticsLoading, setAnalyticsLoading] = useState(false);

  // =========================================================
  // ADD / EDIT DEPARTMENT MODAL
  // =========================================================

  const [showModal, setShowModal] = useState(false);

  const [dId, setDId] = useState("");
  const [dHospitalId, setDHospitalId] = useState("");
  const [dCode, setDCode] = useState("");
  const [dName, setDName] = useState("");
  const [dDesc, setDDesc] = useState("");
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  const PAGE_SIZE = 3;



  // =========================================================
  // INITIAL / PAGE LOAD
  // =========================================================

  const fetchData = async (search = "", pageNum = 0) => {
    try {
      setLoading(true);
      setError(false);

      const [deptData, hospData] = await Promise.all([
        getAllDepartments(search, pageNum, PAGE_SIZE, selectedHospitalId),
        getAllHospitals("", 0, 1000),
      ]);

      setDepartments(deptData?.content || []);
      setTotalPages(deptData?.totalPages || 0);
      setTotalElements(deptData?.totalElements || 0);

      const hospitalList = hospData?.content || hospData || [];

      setHospitals(hospitalList as HospitalResponse[]);

      if (selectedHospitalId) {
        setDHospitalId(selectedHospitalId);
      } else if (
        hospitalList.length > 0 &&
        !dHospitalId
      ) {
        setDHospitalId(hospitalList[0].id);
      }
    } catch (err) {
      console.log("Error fetching department data", err);
      setError(true);

      Toast.show({
        type: "error",
        text1: "Failed to Load Data",
        text2: "Unable to fetch departments or hospitals.",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      void fetchData(searchQuery, page);
    }, 500);

    return () => clearTimeout(delayDebounceFn);
  // fetchData intentionally remains outside useCallback; the timeout provides debounce behavior.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchQuery, page, selectedHospitalId]);

  // =========================================================
  // FETCH DEPARTMENTS + HOSPITALS
  // =========================================================


  // =========================================================
  // ADD DEPARTMENT
  // =========================================================

  const openAdd = () => {
    setDId("");
    setDCode("");
    setDName("");
    setDDesc("");

    if (hospitals.length > 0) {
      setDHospitalId(hospitals[0].id);
    } else {
      setDHospitalId("");
    }

    setShowModal(true);
  };

  // =========================================================
  // EDIT DEPARTMENT
  // =========================================================

  const openEdit = (department: DepartmentResponse) => {
    setDId(department.id);
    setDHospitalId(department.hospitalId || "");
    setDCode(department.departmentCode || "");
    setDName(department.departmentName || "");
    setDDesc(department.description || "");

    setShowModal(true);
  };

  // =========================================================
  // SAVE DEPARTMENT
  // =========================================================

  const handleSave = async () => {
    const newErrors: Record<string, string> = {};

    if (!dHospitalId) {
      newErrors.hospital = "Please select a hospital.";
    }
    if (!dCode.trim()) {
      newErrors.code = "Department code is required.";
    }
    if (!dName.trim()) {
      newErrors.name = "Department name is required.";
    }

    setFormErrors(newErrors);

    if (Object.keys(newErrors).length > 0) {
      Toast.show({
        type: "error",
        text1: "Validation Error",
        text2: "Please fill in all mandatory department fields.",
      });
      return;
    }

    try {
      setSaving(true);

      const data = {
        hospitalId: dHospitalId,
        departmentCode: dCode.trim(),
        departmentName: dName.trim(),
        description: dDesc.trim(),
      };

      if (dId) {
        await updateDepartment(dId, data);

        Toast.show({
          type: "success",
          text1: "Department Updated",
          text2: "Department updated successfully.",
        });
      } else {
        await createDepartment(data);

        Toast.show({
          type: "success",
          text1: "Department Created",
          text2: "Department created successfully.",
        });
      }

      setShowModal(false);

      await fetchData(searchQuery, page);
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: "Error",
        text2:
          err?.response?.data?.message ||
          err?.message ||
          "Unable to save department.",
      });
    } finally {
      setSaving(false);
    }
  };

  // =========================================================
  // DELETE / DEACTIVATE DEPARTMENT
  // =========================================================

  const handleDelete = async (id: string) => {
    try {
      await deleteDepartment(id);

      Toast.show({
        type: "success",
        text1: "Department Deleted",
        text2: "Department deactivated successfully.",
      });

      await fetchData(searchQuery, page);
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: "Delete Failed",
        text2:
          err?.response?.data?.message ||
          err?.message ||
          "Unable to delete department.",
      });
    }
  };

  // =========================================================
  // OPEN DOCTORS MODAL
  // =========================================================

  const openDoctors = async (department: DepartmentResponse) => {
    try {
      setSelectedDepartment(department);
      setDoctors([]);
      setDoctorPage(0);
      setDoctorTotalPages(0);
      setDoctorTotalElements(0);

      setShowDoctorsModal(true);
      setDoctorsLoading(true);

      const data = await getDoctorsByDepartment(
        department.id,
        0,
        10
      );

      setDoctors(data.content);
      setDoctorPage(data.pageNumber);
      setDoctorTotalPages(data.totalPages);
      setDoctorTotalElements(data.totalElements);
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: "Failed to Load Doctors",
        text2:
          err?.response?.data?.message ||
          err?.message ||
          "Unable to fetch doctors.",
      });
    } finally {
      setDoctorsLoading(false);
    }
  };

  // =========================================================
  // DOCTOR PAGINATION
  // =========================================================

  const loadDoctorPage = async (newPage: number) => {
    if (!selectedDepartment) {
      return;
    }

    try {
      setDoctorsLoading(true);

      const data = await getDoctorsByDepartment(
        selectedDepartment.id,
        newPage,
        10
      );

      setDoctors(data.content);
      setDoctorPage(data.pageNumber);
      setDoctorTotalPages(data.totalPages);
      setDoctorTotalElements(data.totalElements);
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: "Failed to Load Doctors",
        text2:
          err?.response?.data?.message ||
          err?.message ||
          "Unable to fetch doctors.",
      });
    } finally {
      setDoctorsLoading(false);
    }
  };

  // =========================================================
  // OPEN ANALYTICS MODAL
  // =========================================================

  const openAnalytics = async (department: DepartmentResponse) => {
    try {
      setSelectedDepartment(department);
      setDepartmentAnalytics(null);

      setShowAnalyticsModal(true);
      setAnalyticsLoading(true);

      const data = await getDepartmentAnalytics(department.id);

      setDepartmentAnalytics(data);
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: "Failed to Load Analytics",
        text2:
          err?.response?.data?.message ||
          err?.message ||
          "Unable to fetch department analytics.",
      });
    } finally {
      setAnalyticsLoading(false);
    }
  };

  // =========================================================
  // CLOSE DOCTORS MODAL
  // =========================================================

  const closeDoctorsModal = () => {
    setShowDoctorsModal(false);
    setDoctors([]);
    setSelectedDepartment(null);
  };

  // =========================================================
  // CLOSE ANALYTICS MODAL
  // =========================================================

  const closeAnalyticsModal = () => {
    setShowAnalyticsModal(false);
    setDepartmentAnalytics(null);
    setSelectedDepartment(null);
  };

  // =========================================================
  // UI
  // =========================================================

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 120 }} showsVerticalScrollIndicator={false}>

      {/* =====================================================
          SECTION HEADER
      ===================================================== */}

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>
          Manage Departments
        </Text>

        <TouchableOpacity
          onPress={openAdd}
          style={styles.addBtn}
        >
          <Text style={styles.addBtnText}>
            Add Dept
          </Text>

          <Ionicons
            name="add"
            size={16}
            color="#fff"
          />
        </TouchableOpacity>
      </View>

      {/* =====================================================
          SEARCH
      ===================================================== */}

      <SearchBar
        value={searchQuery}
        onChangeText={(text) => {
          setSearchQuery(text);
          setPage(0);
        }}
        placeholder="Search departments..."
      />

      {/* =====================================================
          DEPARTMENT LIST
      ===================================================== */}

      {loading && departments.length === 0 ? (
        <LoadingIndicator
          message="Loading Clinical Departments..."
          color={AdminTheme.primary}
          variant="all"
        />
      ) : error ? (
        <View style={styles.center}>
          <Text style={{color: AdminTheme.danger, marginBottom: 12}}>Failed to load departments</Text>
          <TouchableOpacity onPress={() => fetchData(searchQuery, page)} style={{backgroundColor: AdminTheme.primary, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 8}}>
            <Text style={{color: "#FFF", fontWeight: "600"}}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : departments.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyStateText}>
            No departments found.
          </Text>
        </View>
      ) : (
        <View style={{ gap: 16, paddingBottom: 16 }}>
          {departments.map((department, index) => {
            const hospital = hospitals.find((h) => h.id === department.hospitalId);
            return (
              <AnimatedDepartmentCard
                key={department.id}
                department={department}
                index={index}
                hospital={hospital}
                openDoctors={openDoctors}
                openAnalytics={openAnalytics}
                openEdit={openEdit}
                handleDelete={handleDelete}
              />
            );
          })}
        </View>
      )}

      {/* =====================================================
          DEPARTMENT PAGINATION
      ===================================================== */}

      {!loading && departments.length > 0 && (
        <PaginationControls
          currentPage={page}
          totalPages={totalPages}
          totalElements={totalElements}
          onPageChange={setPage}
        />
      )}

      {/* =====================================================
          ADD / EDIT DEPARTMENT MODAL
          IMPORTANT: THIS MODAL IS INDEPENDENT
      ===================================================== */}

      <Modal
        visible={showModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>

            <View style={styles.modalHeaderRow}>
              <Text style={styles.modalTitle}>
                {dId
                  ? "Edit Department"
                  : "Add Department"}
              </Text>

              <TouchableOpacity
                onPress={() => setShowModal(false)}
              >
                <Ionicons
                  name="close"
                  size={24}
                  color="#64748B"
                />
              </TouchableOpacity>
            </View>

            <ScrollView
              style={{
                maxHeight: 400,
                marginTop: 10,
              }}
              showsVerticalScrollIndicator={false}
            >
              <CustomSelect
                label="Select Hospital *"
                value={dHospitalId}
                onValueChange={(val) => {
                  setDHospitalId(val);
                  if (formErrors.hospital) setFormErrors((prev) => ({ ...prev, hospital: "" }));
                }}
                error={formErrors.hospital}
                options={hospitals.map((hospital) => ({
                  label: hospital.hospitalName,
                  value: hospital.id,
                }))}
                placeholder="-- Choose Hospital --"
              />

              <CustomInput
                label="Department Code *"
                value={dCode}
                onChangeText={(t) => {
                  setDCode(t);
                  if (formErrors.code) setFormErrors((prev) => ({ ...prev, code: "" }));
                }}
                error={formErrors.code}
                placeholder="e.g. CARD-01"
              />

              <CustomInput
                label="Department Name *"
                value={dName}
                onChangeText={(t) => {
                  setDName(t);
                  if (formErrors.name) setFormErrors((prev) => ({ ...prev, name: "" }));
                }}
                error={formErrors.name}
                placeholder="e.g. Cardiology"
              />

              <CustomInput
                label="Description"
                value={dDesc}
                onChangeText={setDDesc}
                placeholder="Brief description of department"
              />

              <View style={styles.modalActionRow}>
                <TouchableOpacity
                  onPress={() => setShowModal(false)}
                  style={styles.modalCancelBtn}
                >
                  <Text style={styles.modalCancelText}>
                    Cancel
                  </Text>
                </TouchableOpacity>

                <PrimaryButton
                  title="Save"
                  onPress={handleSave}
                  loading={saving}
                  style={{
                    paddingHorizontal: 30,
                  }}
                />
              </View>
            </ScrollView>

          </View>
        </View>
      </Modal>

      {/* =====================================================
          DOCTORS MODAL
          IMPORTANT: SIBLING OF DEPARTMENT MODAL
      ===================================================== */}

      <Modal
        visible={showDoctorsModal}
        transparent
        animationType="slide"
        onRequestClose={closeDoctorsModal}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>

            <View style={styles.modalHeaderRow}>

              <View>
                <Text style={styles.modalTitle}>
                  Doctors
                </Text>

                <Text style={styles.modalSubtitle}>
                  {selectedDepartment?.departmentName ||
                    "Department"}
                </Text>
              </View>

              <TouchableOpacity
                onPress={closeDoctorsModal}
              >
                <Ionicons
                  name="close"
                  size={24}
                  color="#64748B"
                />
              </TouchableOpacity>

            </View>

            {doctorsLoading ? (
              <View style={styles.center}>
                <ActivityIndicator
                  size="large"
                  color={AdminTheme.primary}
                />
              </View>
            ) : doctors.length === 0 ? (
              <View style={styles.emptyState}>

                <Ionicons
                  name="people-outline"
                  size={40}
                  color={AdminTheme.textSecondary}
                />

                <Text style={styles.emptyStateText}>
                  No doctors assigned to this department.
                </Text>

              </View>
            ) : (
              <ScrollView
                style={{ maxHeight: 400 }}
                showsVerticalScrollIndicator={false}
              >
                {doctors.map((doctor) => (
                  <View
                    key={doctor.id}
                    style={styles.doctorCard}
                  >
                    <View style={styles.doctorInfo}>

                      <Text style={styles.doctorName}>
                        {doctor.accountName || "Doctor"}
                      </Text>

                      <Text style={styles.doctorDetail}>
                        Specialization:{" "}
                        {doctor.specialization || "N/A"}
                      </Text>

                      <Text style={styles.doctorDetail}>
                        Qualification:{" "}
                        {doctor.qualification || "N/A"}
                      </Text>

                      <Text style={styles.doctorDetail}>
                        Experience:{" "}
                        {doctor.experience ?? 0} years
                      </Text>

                      <Text style={styles.doctorDetail}>
                        License:{" "}
                        {doctor.licenseNumber || "N/A"}
                      </Text>

                      <View style={{ flexDirection: "row", gap: 8, marginTop: 8 }}>
                        <View style={styles.statusBadge}>
                          <Text style={styles.statusText}>
                            {doctor.status || "N/A"}
                          </Text>
                        </View>

                        {(() => {
                          const vStatus = doctor.verificationStatus || "PENDING";
                          const vStyle = getStatusStyle(vStatus);
                          return (
                            <View style={[styles.statusBadge, { backgroundColor: vStyle.bg }]}>
                              <Text style={[styles.statusText, { color: vStyle.text }]}>
                                {vStatus}
                              </Text>
                            </View>
                          );
                        })()}
                      </View>

                    </View>
                  </View>
                ))}
              </ScrollView>
            )}

            {/* Doctor Pagination */}

            {!doctorsLoading &&
              doctors.length > 0 && (
                <PaginationControls
                  currentPage={doctorPage}
                  totalPages={doctorTotalPages}
                  totalElements={doctorTotalElements}
                  onPageChange={loadDoctorPage}
                />
              )}

          </View>
        </View>
      </Modal>

      {/* =====================================================
          ANALYTICS MODAL
      {/* =====================================================
          ANALYTICS MODAL
          IMPORTANT: SIBLING OF OTHER MODALS
      ===================================================== */}

      <Modal
        visible={showAnalyticsModal}
        transparent
        animationType="fade"
        onRequestClose={closeAnalyticsModal}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.analyticsModalCard}>

            {/* Header */}
            <View style={styles.analyticsHeaderRow}>
              <View style={styles.analyticsHeaderLeft}>
                <View style={styles.analyticsHeaderIconBox}>
                  <Ionicons name="stats-chart" size={20} color="#0284C7" />
                </View>
                <View>
                  <Text style={styles.analyticsHeaderTitle}>
                    Department Analytics
                  </Text>
                  <Text style={styles.analyticsHeaderSubtitle}>
                    {selectedDepartment?.departmentName || "Department"}
                  </Text>
                </View>
              </View>

              <View style={styles.analyticsHeaderRight}>
                <View style={styles.analyticsHeartBadge}>
                  <Ionicons name="pulse" size={22} color="#38BDF8" />
                </View>
                <TouchableOpacity
                  onPress={closeAnalyticsModal}
                  style={styles.analyticsCloseBtn}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  <Ionicons name="close" size={22} color="#64748B" />
                </TouchableOpacity>
              </View>
            </View>

            {analyticsLoading ? (
              <View style={styles.center}>
                <ActivityIndicator
                  size="large"
                  color={AdminTheme.primary}
                />
              </View>
            ) : departmentAnalytics ? (
              <View style={styles.analyticsCardsGrid}>

                {/* Total Doctors */}
                <TouchableOpacity
                  style={[styles.pastelCard, styles.pastelCardMint]}
                  activeOpacity={0.8}
                  onPress={() => {
                    closeAnalyticsModal();
                    if (selectedDepartment) openDoctors(selectedDepartment);
                  }}
                >
                  <View style={styles.pastelCardTopRow}>
                    <View style={[styles.pastelIconBadge, { backgroundColor: "#CCFBF1" }]}>
                      <Ionicons name="people" size={20} color="#059669" />
                    </View>
                    <View style={[styles.pastelArrowBtn, { backgroundColor: "#D1FAE5" }]}>
                      <Ionicons name="arrow-forward" size={14} color="#059669" />
                    </View>
                  </View>

                  <Text style={styles.pastelCardValue}>
                    {departmentAnalytics.totalDoctors ?? 0}
                  </Text>

                  <Text style={styles.pastelCardLabel}>
                    Total Doctors
                  </Text>

                  <View style={[styles.pastelAccentBar, { backgroundColor: "#10B981" }]} />
                </TouchableOpacity>

                {/* Active Doctors */}
                <TouchableOpacity
                  style={[styles.pastelCard, styles.pastelCardBlue]}
                  activeOpacity={0.8}
                  onPress={() => {
                    closeAnalyticsModal();
                    if (selectedDepartment) openDoctors(selectedDepartment);
                  }}
                >
                  <View style={styles.pastelCardTopRow}>
                    <View style={[styles.pastelIconBadge, { backgroundColor: "#DBEAFE" }]}>
                      <Ionicons name="shield-checkmark" size={20} color="#2563EB" />
                    </View>
                    <View style={[styles.pastelArrowBtn, { backgroundColor: "#DBEAFE" }]}>
                      <Ionicons name="arrow-forward" size={14} color="#2563EB" />
                    </View>
                  </View>

                  <Text style={styles.pastelCardValue}>
                    {departmentAnalytics.activeDoctors ?? 0}
                  </Text>

                  <Text style={styles.pastelCardLabel}>
                    Active Doctors
                  </Text>

                  <View style={[styles.pastelAccentBar, { backgroundColor: "#3B82F6" }]} />
                </TouchableOpacity>

                {/* Inactive Doctors */}
                <TouchableOpacity
                  style={[styles.pastelCard, styles.pastelCardAmber]}
                  activeOpacity={0.8}
                >
                  <View style={styles.pastelCardTopRow}>
                    <View style={[styles.pastelIconBadge, { backgroundColor: "#FEF3C7" }]}>
                      <Ionicons name="pause" size={18} color="#D97706" />
                    </View>
                    <View style={[styles.pastelArrowBtn, { backgroundColor: "#FEF3C7" }]}>
                      <Ionicons name="arrow-forward" size={14} color="#D97706" />
                    </View>
                  </View>

                  <Text style={styles.pastelCardValue}>
                    {departmentAnalytics.inactiveDoctors ?? 0}
                  </Text>

                  <Text style={styles.pastelCardLabel}>
                    Inactive Doctors
                  </Text>

                  <View style={[styles.pastelAccentBar, { backgroundColor: "#F59E0B" }]} />
                </TouchableOpacity>

                {/* Suspended Doctors */}
                <TouchableOpacity
                  style={[styles.pastelCard, styles.pastelCardRose]}
                  activeOpacity={0.8}
                >
                  <View style={styles.pastelCardTopRow}>
                    <View style={[styles.pastelIconBadge, { backgroundColor: "#FFE4E6" }]}>
                      <Ionicons name="alert-circle" size={20} color="#E11D48" />
                    </View>
                    <View style={[styles.pastelArrowBtn, { backgroundColor: "#FFE4E6" }]}>
                      <Ionicons name="arrow-forward" size={14} color="#E11D48" />
                    </View>
                  </View>

                  <Text style={styles.pastelCardValue}>
                    {departmentAnalytics.suspendedDoctors ?? 0}
                  </Text>

                  <Text style={styles.pastelCardLabel}>
                    Suspended Doctors
                  </Text>

                  <View style={[styles.pastelAccentBar, { backgroundColor: "#F43F5E" }]} />
                </TouchableOpacity>

              </View>
            ) : (
              <View style={styles.emptyState}>
                <Text style={styles.emptyStateText}>
                  Analytics unavailable.
                </Text>
              </View>
            )}

          </View>
        </View>
      </Modal>

    </ScrollView>
  );
}

// =========================================================
// STYLES
// =========================================================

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

  addBtn: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: AdminTheme.primary,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    gap: 4,
  },

  addBtnText: {
    color: "#fff",
    fontSize: 13,
    fontWeight: "bold",
  },

  emptyState: {
    padding: 30,
    alignItems: "center",
    backgroundColor: AdminTheme.surfaceAlt,
    borderRadius: 12,
  },

  emptyStateText: {
    color: AdminTheme.textSecondary,
    textAlign: "center",
    marginTop: 8,
  },

  verticalCard: { backgroundColor: AdminTheme.surface, width: "100%", padding: 16, borderRadius: AdminTheme.borderRadius.xl, ...AdminTheme.shadows.medium, marginBottom: 16 },
  verticalCardContent: { flex: 1 },
  tableRowTitle: { fontSize: 16, fontWeight: "bold", color: AdminTheme.textPrimary, marginBottom: 4 },
  tableRowSubtitle: { fontSize: 13, color: AdminTheme.textSecondary },
  verticalCardActions: { flexDirection: "row", alignItems: "center", justifyContent: "flex-start", gap: 16, marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: AdminTheme.border },
  cardActionBtn: { flexDirection: "row", alignItems: "center", gap: 4, paddingVertical: 4, backgroundColor: AdminTheme.surfaceAlt, paddingHorizontal: 12, borderRadius: 8 },

  // ── Rich Department Card ────────────────────────────────────
  richCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    overflow: "hidden",
    shadowColor: "#94A3B8",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 12,
    elevation: 5,
    marginBottom: 4,
  },
  richCardBody: {
    flexDirection: "row",
    alignItems: "flex-start",
    padding: 16,
    gap: 14,
    overflow: "hidden",
  },
  deptIconBox: {
    width: 68,
    height: 68,
    borderRadius: 18,
    justifyContent: "center",
    alignItems: "center",
    flexShrink: 0,
  },
  richCardContent: {
    flex: 1,
    gap: 4,
  },
  statusPill: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 20,
    gap: 5,
    marginBottom: 4,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusPillText: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.8,
  },
  richCardTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: "#dee1e8ff",
    letterSpacing: -0.3,
    marginBottom: 2,
  },
  richCardMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  richCardMetaText: {
    fontSize: 12,
    color: "#64748B",
    flex: 1,
  },
  richCardDesc: {
    fontSize: 12,
    color: "#64748B",
    fontStyle: "italic",
    marginTop: 4,
    lineHeight: 17,
  },
  richCardWatermark: {
    position: "absolute",
    right: 10,
    top: 10,
    pointerEvents: "none" as any,
  },
  richCardDivider: {
    height: 1,
    backgroundColor: "#F1F5F9",
    marginHorizontal: 16,
  },
  richCardActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 12,
    flexWrap: "wrap",
  },
  richActionBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
  },
  richActionText: {
    fontSize: 13,
    fontWeight: "700",
  },

  hospitalStatusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: AdminTheme.borderRadius.pill,
  },

  hospitalStatusText: {
    fontSize: 10,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },

  listItemActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },

  iconBtn: {
    padding: 8,
    backgroundColor: AdminTheme.surfaceAlt,
    borderRadius: 8,
  },

  label: {
    fontSize: 14,
    color: AdminTheme.textSecondary,
    fontWeight: "600",
    marginBottom: 6,
    marginTop: 10,
  },

  pickerContainer: {
    backgroundColor: "#F1F5F9",
    borderRadius: 12,
    overflow: "hidden",
    marginBottom: 15,
    borderWidth: 1,
    borderColor: AdminTheme.border,
    minHeight: 48,
    justifyContent: "center",
    width: "100%",
  },

  picker: {
    minHeight: 48,
    color: AdminTheme.textPrimary,
    borderWidth: 0,
    width: "100%",
    outlineStyle: "none" as any,
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15,23,42,0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },

  modalContainer: {
    backgroundColor: AdminTheme.surface,
    width: "100%",
    maxWidth: 460,
    borderRadius: AdminTheme.borderRadius.xl,
    padding: 20,
    overflow: "hidden",
    ...AdminTheme.shadows.medium,
  },

  modalHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 15,
  },

  modalTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: AdminTheme.textPrimary,
  },

  modalSubtitle: {
    fontSize: 13,
    color: AdminTheme.textSecondary,
    marginTop: 2,
  },

  modalActionRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
    alignItems: "center",
    gap: 12,
    marginTop: 20,
  },

  modalCancelBtn: {
    padding: 12,
  },

  modalCancelText: {
    color: AdminTheme.textSecondary,
    fontWeight: "bold",
  },

  doctorCard: {
    backgroundColor: AdminTheme.surfaceAlt,
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: AdminTheme.border,
  },

  doctorInfo: {
    flex: 1,
  },

  doctorName: {
    fontSize: 16,
    fontWeight: "bold",
    color: AdminTheme.textPrimary,
    marginBottom: 6,
  },

  doctorDetail: {
    fontSize: 13,
    color: AdminTheme.textSecondary,
    marginBottom: 3,
  },

  statusBadge: {
    alignSelf: "flex-start",
    marginTop: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: AdminTheme.surface,
  },

  statusText: {
    fontSize: 11,
    fontWeight: "bold",
    color: AdminTheme.textPrimary,
  },

  analyticsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    marginTop: 10,
  },

  analyticsCard: {
    width: "48%",
    backgroundColor: AdminTheme.surfaceAlt,
    borderRadius: 14,
    padding: 18,
    marginBottom: 12,
    alignItems: "center",
    borderWidth: 1,
    borderColor: AdminTheme.border,
  },

  analyticsValue: {
    fontSize: 26,
    fontWeight: "bold",
    color: AdminTheme.textPrimary,
    marginTop: 8,
  },

  analyticsLabel: {
    fontSize: 12,
    color: AdminTheme.textSecondary,
    marginTop: 4,
    textAlign: "center",
  },

  // ── Analytics Modal Card ──────────────────────────────────
  analyticsModalCard: {
    backgroundColor: "#FFFFFF",
    width: "100%",
    maxWidth: 420,
    borderRadius: 24,
    padding: 24,
    shadowColor: "#dcdfe6ff",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.15,
    shadowRadius: 24,
    elevation: 10,
  },

  analyticsHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
  },

  analyticsHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },

  analyticsHeaderIconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: "#E0F2FE",
    justifyContent: "center",
    alignItems: "center",
  },

  analyticsHeaderTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#0F172A",
    letterSpacing: -0.3,
  },

  analyticsHeaderSubtitle: {
    fontSize: 12,
    color: "#0284C7",
    fontWeight: "600",
    marginTop: 2,
  },

  analyticsHeaderRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },

  analyticsHeartBadge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#E0F2FE",
    justifyContent: "center",
    alignItems: "center",
  },

  analyticsCloseBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#F1F5F9",
    justifyContent: "center",
    alignItems: "center",
  },

  analyticsCardsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },

  // ── Pastel Stat Cards ─────────────────────────────────────
  pastelCard: {
    width: "47%",
    borderRadius: 18,
    padding: 16,
    minHeight: 140,
    justifyContent: "space-between",
    overflow: "hidden",
  },

  pastelCardMint: {
    backgroundColor: "#F0FDF9",
  },

  pastelCardBlue: {
    backgroundColor: "#EFF6FF",
  },

  pastelCardAmber: {
    backgroundColor: "#FFFBEB",
  },

  pastelCardRose: {
    backgroundColor: "#FFF1F2",
  },

  pastelCardTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },

  pastelIconBadge: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: "center",
    alignItems: "center",
  },

  pastelArrowBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
  },

  pastelCardValue: {
    fontSize: 32,
    fontWeight: "900",
    color: "#0F172A",
    letterSpacing: -1,
    marginBottom: 4,
  },

  pastelCardLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: "#475569",
    letterSpacing: 0.2,
    marginBottom: 10,
  },

  pastelAccentBar: {
    height: 3,
    borderRadius: 2,
    width: 36,
  },
});