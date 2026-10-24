import React, { useState } from "react";
import {
  ScrollView,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
  Platform,
  Modal,
} from "react-native";
import { SafeAreaView } from 'react-native-safe-area-context';
import LoadingIndicator from "../../src/components/ui/LoadingIndicator";
import { useRouter } from "expo-router";
import Toast from "react-native-toast-message";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";


import CustomInput from "../../src/components/inputs/CustomInput";
import CustomSelect from "../../src/components/inputs/CustomSelect";
import PrimaryButton from "../../src/components/buttons/PrimaryButton";
import CustomDatePicker from "../../src/components/inputs/CustomDatePicker";
import { registerWalkInPatient } from "../../src/services/ReceptionistService";

export default function RegisterWalkInPatientScreen() {
  const router = useRouter();
  const [saving, setSaving] = useState(false);

  const [firstName, setFirstName] = useState("");
  const [middleName, setMiddleName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [password, setPassword] = useState("");

  const [dateOfBirth, setDateOfBirth] = useState("");
  const [gender, setGender] = useState("");
  const [bloodGroup, setBloodGroup] = useState("");
  const [emergencyContactName, setEmergencyContactName] = useState("");
  const [emergencyContactPhone, setEmergencyContactPhone] = useState("");
  const [relationship, setRelationship] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [postalCode, setPostalCode] = useState("");

  const [errors, setErrors] = useState<Record<string, string>>({});

  const validate = () => {
    const newErrors: Record<string, string> = {};

    if (!firstName.trim()) newErrors.firstName = "First name is required.";
    if (!lastName.trim()) newErrors.lastName = "Last name is required.";
    if (!email.trim()) {
      newErrors.email = "Email is required.";
    } else if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      newErrors.email = "Enter a valid email.";
    }
    if (!phoneNumber.trim()) {
      newErrors.phoneNumber = "Phone number is required.";
    } else if (!/^\d{10}$/.test(phoneNumber.trim())) {
      newErrors.phoneNumber = "Phone must be exactly 10 digits.";
    }
    if (!password) {
      newErrors.password = "Password is required.";
    } else if (password.length < 4) {
      newErrors.password = "Password must contain at least 4 characters.";
    }
    if (!dateOfBirth.trim()) newErrors.dateOfBirth = "Date of birth is required.";
    if (!gender) newErrors.gender = "Select gender.";
    if (!bloodGroup) newErrors.bloodGroup = "Select blood group.";
    if (!emergencyContactName.trim()) newErrors.emergencyContactName = "Emergency contact name is required.";
    if (!emergencyContactPhone.trim()) {
      newErrors.emergencyContactPhone = "Emergency contact phone is required.";
    } else if (!/^\d{10}$/.test(emergencyContactPhone.trim())) {
      newErrors.emergencyContactPhone = "Emergency contact phone must be 10 digits.";
    }
    if (!relationship.trim()) newErrors.relationship = "Emergency contact relationship is required.";
    if (!address.trim()) newErrors.address = "Address is required.";
    if (!city.trim()) newErrors.city = "City is required.";
    if (!state.trim()) newErrors.state = "State is required.";
    if (!postalCode.trim()) {
      newErrors.postalCode = "Postal code is required.";
    } else if (!/^\d{6}$/.test(postalCode.trim())) {
      newErrors.postalCode = "Postal code must be 6 digits.";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleRegister = async () => {
    const isValid = validate();
    if (!isValid) {
      Toast.show({ type: "error", text1: "Validation Error", text2: "Please fill in all required fields marked in red." });
      return;
    }

    try {
      setSaving(true);

      const patient = await registerWalkInPatient({
        firstName: firstName.trim(),
        middleName: middleName.trim() || undefined,
        lastName: lastName.trim(),
        email: email.trim().toLowerCase(),
        password,
        phoneNumber: phoneNumber.trim(),
        bloodGroup,
        gender,
        dateOfBirth: dateOfBirth.trim(),
        emergencyContactName: emergencyContactName.trim(),
        emergencyContactPhone: emergencyContactPhone.trim(),
        relationship: relationship.trim(),
        address: address.trim(),
        city: city.trim(),
        state: state.trim(),
        postalCode: postalCode.trim(),
      });

      Toast.show({
        type: "success",
        text1: "Patient Registered",
        text2: `${patient.accountName || firstName} is now registered in your hospital.`,
      });
      if (router.canGoBack()) {
        router.back();
      } else {
        router.replace("/receptionist/patients");
      }
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: "Registration Failed",
        text2:
          err?.response?.data?.message ||
          err?.response?.data?.error ||
          err?.message ||
          "Unable to register patient.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/receptionist/home");
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#F8FAFC" />
      <LinearGradient
        colors={["#F8FAFC", "#F1F5F9", "#F3E8FF"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.gradient}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <TouchableOpacity onPress={handleBack} style={styles.backBtn}>
              <Ionicons name="arrow-back" size={20} color="#64748B" />
            </TouchableOpacity>
            <View style={{ flex: 1 }}>
              <Text style={styles.badge}>RECEPTION DESK</Text>
              <Text style={styles.title}>Register Walk-in Patient</Text>
              <Text style={styles.subtitle}>
                Creates a patient account and patient profile under your hospital.
              </Text>
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Account Information</Text>
            <CustomInput
              label="First Name *"
              value={firstName}
              onChangeText={(t) => {
                setFirstName(t);
                if (errors.firstName) setErrors((prev) => ({ ...prev, firstName: "" }));
              }}
              placeholder="First name"
              error={errors.firstName}
              darkTheme
            />
            <CustomInput
              label="Middle Name"
              value={middleName}
              onChangeText={setMiddleName}
              placeholder="Middle name (optional)"
              darkTheme
            />
            <CustomInput
              label="Last Name *"
              value={lastName}
              onChangeText={(t) => {
                setLastName(t);
                if (errors.lastName) setErrors((prev) => ({ ...prev, lastName: "" }));
              }}
              placeholder="Last name"
              error={errors.lastName}
              darkTheme
            />
            <CustomInput
              label="Email *"
              value={email}
              onChangeText={(t) => {
                setEmail(t);
                if (errors.email) setErrors((prev) => ({ ...prev, email: "" }));
              }}
              placeholder="patient@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
              error={errors.email}
              darkTheme
            />
            <CustomInput
              label="Phone Number *"
              value={phoneNumber}
              onChangeText={(t) => {
                setPhoneNumber(t);
                if (errors.phoneNumber) setErrors((prev) => ({ ...prev, phoneNumber: "" }));
              }}
              placeholder="10 digit phone number"
              keyboardType="phone-pad"
              maxLength={10}
              error={errors.phoneNumber}
              darkTheme
            />
            <CustomInput
              label="Initial Password *"
              value={password}
              onChangeText={(t) => {
                setPassword(t);
                if (errors.password) setErrors((prev) => ({ ...prev, password: "" }));
              }}
              placeholder="Minimum 4 characters"
              secureTextEntry
              error={errors.password}
              darkTheme
            />

            <Text style={styles.sectionTitle}>Patient Information</Text>
            <CustomDatePicker
              label="Date of Birth *"
              value={dateOfBirth}
              onChange={(d) => {
                setDateOfBirth(d);
                if (errors.dateOfBirth) setErrors((prev) => ({ ...prev, dateOfBirth: "" }));
              }}
              placeholder="YYYY-MM-DD"
              error={errors.dateOfBirth}
            />

            <CustomSelect
              label="Gender *"
              value={gender}
              onValueChange={(g) => {
                setGender(g);
                if (errors.gender) setErrors((prev) => ({ ...prev, gender: "" }));
              }}
              placeholder="-- Select Gender --"
              error={errors.gender}
              options={[
                { label: "Male", value: "MALE" },
                { label: "Female", value: "FEMALE" },
                { label: "Other", value: "OTHER" },
              ]}
            />

            <CustomSelect
              label="Blood Group *"
              value={bloodGroup}
              onValueChange={(b) => {
                setBloodGroup(b);
                if (errors.bloodGroup) setErrors((prev) => ({ ...prev, bloodGroup: "" }));
              }}
              placeholder="-- Select Blood Group --"
              error={errors.bloodGroup}
              options={[
                { label: "A+", value: "A_POSITIVE" },
                { label: "A-", value: "A_NEGATIVE" },
                { label: "B+", value: "B_POSITIVE" },
                { label: "B-", value: "B_NEGATIVE" },
                { label: "AB+", value: "AB_POSITIVE" },
                { label: "AB-", value: "AB_NEGATIVE" },
                { label: "O+", value: "O_POSITIVE" },
                { label: "O-", value: "O_NEGATIVE" },
              ]}
            />

            <Text style={styles.sectionTitle}>Emergency Contact</Text>
            <CustomInput
              label="Contact Name *"
              value={emergencyContactName}
              onChangeText={(t) => {
                setEmergencyContactName(t);
                if (errors.emergencyContactName) setErrors((prev) => ({ ...prev, emergencyContactName: "" }));
              }}
              placeholder="Emergency contact name"
              error={errors.emergencyContactName}
              darkTheme
            />
            <CustomInput
              label="Contact Phone *"
              value={emergencyContactPhone}
              onChangeText={(t) => {
                setEmergencyContactPhone(t);
                if (errors.emergencyContactPhone) setErrors((prev) => ({ ...prev, emergencyContactPhone: "" }));
              }}
              placeholder="10 digit phone number"
              keyboardType="phone-pad"
              maxLength={10}
              error={errors.emergencyContactPhone}
              darkTheme
            />
            <CustomInput
              label="Relationship *"
              value={relationship}
              onChangeText={(t) => {
                setRelationship(t);
                if (errors.relationship) setErrors((prev) => ({ ...prev, relationship: "" }));
              }}
              placeholder="e.g. Father, Mother, Spouse"
              error={errors.relationship}
              darkTheme
            />

            <Text style={styles.sectionTitle}>Address</Text>
            <CustomInput
              label="Address *"
              value={address}
              onChangeText={(t) => {
                setAddress(t);
                if (errors.address) setErrors((prev) => ({ ...prev, address: "" }));
              }}
              placeholder="House / Street / Area"
              multiline
              error={errors.address}
              darkTheme
            />
            <CustomInput
              label="City *"
              value={city}
              onChangeText={(t) => {
                setCity(t);
                if (errors.city) setErrors((prev) => ({ ...prev, city: "" }));
              }}
              placeholder="City"
              error={errors.city}
              darkTheme
            />
            <CustomInput
              label="State *"
              value={state}
              onChangeText={(t) => {
                setState(t);
                if (errors.state) setErrors((prev) => ({ ...prev, state: "" }));
              }}
              placeholder="State"
              error={errors.state}
              darkTheme
            />
            <CustomInput
              label="Postal Code *"
              value={postalCode}
              onChangeText={(t) => {
                setPostalCode(t);
                if (errors.postalCode) setErrors((prev) => ({ ...prev, postalCode: "" }));
              }}
              placeholder="6 digit postal code"
              keyboardType="number-pad"
              maxLength={6}
              error={errors.postalCode}
              darkTheme
            />

            <View style={styles.securityNote}>
              <Ionicons name="shield-checkmark-outline" size={18} color="#7C3AED" />
              <Text style={styles.securityText}>
                Hospital assignment is controlled by the backend tenant context. The receptionist cannot choose another hospital.
              </Text>
            </View>

            <PrimaryButton title="Register Patient" onPress={handleRegister} loading={saving} style={{ backgroundColor: "#8B5CF6", marginTop: 8 }} />
          </View>
        </ScrollView>
      </LinearGradient>

      <Modal visible={saving} transparent animationType="fade">
        <LoadingIndicator
          message="Registering Walk-in Patient..."
          color="#7C3AED"
          fullScreen
          variant="all"
        />
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F8FAFC" },
  gradient: { flex: 1 },
  content: { padding: 20, maxWidth: 640, width: "100%", alignSelf: "center" },
  header: { flexDirection: "row", gap: 14, alignItems: "center", marginBottom: 18 },
  backBtn: { padding: 9, borderRadius: 10, backgroundColor: "rgba(255,255,255,.7)", borderWidth: 1, borderColor: "rgba(0,0,0,.08)" },
  badge: { fontSize: 11, fontWeight: "800", color: "#7C3AED", marginBottom: 3, letterSpacing: .6 },
  title: { fontSize: 25, fontWeight: "800", color: "#0F172A" },
  subtitle: { fontSize: 13, color: "#64748B", marginTop: 3 },
  card: { backgroundColor: "rgba(255,255,255,.78)", borderRadius: 22, padding: 20, borderWidth: 1, borderColor: "rgba(167,139,250,.45)" },
  sectionTitle: { fontSize: 17, fontWeight: "800", color: "#0F172A", marginTop: 8, marginBottom: 14 },
  label: { fontSize: 13, fontWeight: "600", color: "#334155", marginBottom: 6 },

  securityNote: { flexDirection: "row", gap: 9, padding: 12, borderRadius: 12, backgroundColor: "rgba(124,58,237,.08)", borderWidth: 1, borderColor: "rgba(124,58,237,.18)", marginBottom: 14 },
  securityText: { flex: 1, fontSize: 12, lineHeight: 18, color: "#5B21B6" },
});
