import React from "react";
import ResetPasswordScreen from "./reset-password";

/**
 * Walk-in patient activation screen (/set-password?token=...&email=...).
 * Reuses the hardened ResetPasswordScreen flow which validates the SHA-256
 * activation token, enforces the 8-64 character password policy, and marks
 * the user's email as verified.
 */
export default function SetPasswordScreen() {
  return <ResetPasswordScreen />;
}
