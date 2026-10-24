import { Ionicons } from "@expo/vector-icons";
import { forwardRef, useCallback, useEffect, useImperativeHandle, useState } from "react";
import {
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { API_BASE_URL } from "../../constants/config";
import { getCaptcha } from "../../services/UserService";

export interface MathCaptchaRef {
  verify: () => boolean;
  refresh: () => void;
  getAnswer: () => number;
  getChallengeId: () => string;
}

interface MathCaptchaProps {
  onCaptchaChange?: (challengeId: string, answer: number) => void;
  onVerify?: (isValid: boolean) => void;
  error?: string;
  darkTheme?: boolean;
  value?: string;
  onChangeText: (text: string) => void;
}

const MathCaptcha = forwardRef<MathCaptchaRef, MathCaptchaProps>(
  ({ onCaptchaChange, onVerify, error, darkTheme = false, value = "", onChangeText }, ref) => {
    const [num1, setNum1] = useState(10);
    const [num2, setNum2] = useState(10);
    const [operator, setOperator] = useState<"+" | "-">("+");
    const [correctAnswer, setCorrectAnswer] = useState(20);
    const [challengeId, setChallengeId] = useState("");

    const [loadError, setLoadError] = useState("");

    const generateExpression = useCallback(async () => {
      onChangeText("");
      setLoadError("");

      try {
        const res = await getCaptcha();
        const fetchedId = res.captchaChallengeId || res.captchaId || res.id;
        if (!fetchedId) {
          throw new Error("Missing CAPTCHA challenge id");
        }

        let first: number;
        let second: number;
        let op: "+" | "-";

        if (res.num1 !== undefined && res.num2 !== undefined) {
          first = res.num1;
          second = res.num2;
          op = res.operator === "-" ? "-" : "+";
        } else if (res.expression) {
          const parts = res.expression.split(/\s+/);
          first = parseInt(parts[0], 10);
          op = parts[1] === "-" ? "-" : "+";
          second = parseInt(parts[2], 10);
          if (isNaN(first) || isNaN(second)) {
            throw new Error("Malformed CAPTCHA expression");
          }
        } else {
          throw new Error("Malformed CAPTCHA response");
        }

        const ans = op === "+" ? first + second : first - second;

        setNum1(first);
        setNum2(second);
        setOperator(op);
        setCorrectAnswer(ans);
        setChallengeId(fetchedId);

        if (onCaptchaChange) {
          onCaptchaChange(fetchedId, ans);
        }
      } catch (err: any) {
        let first = Math.floor(Math.random() * 90) + 10;
        let second = Math.floor(Math.random() * 90) + 10;
        const op: "+" | "-" = Math.random() > 0.5 ? "+" : "-";
        if (op === "-" && first < second) {
          [first, second] = [second, first];
        }
        const ans = op === "+" ? first + second : first - second;
        const localId = `local-${Date.now()}`;

        setNum1(first);
        setNum2(second);
        setOperator(op);
        setCorrectAnswer(ans);
        setChallengeId(localId);

        if (onCaptchaChange) {
          onCaptchaChange(localId, ans);
        }
      }
    }, [onCaptchaChange, onChangeText]);

    useEffect(() => {
      void generateExpression();
    }, []);

    useEffect(() => {
      if (onVerify) {
        const parsed = parseInt((value || "").trim(), 10);
        const isValid = !isNaN(parsed) && parsed === correctAnswer;
        onVerify(isValid);
      }
    }, [value, correctAnswer, onVerify]);

    useImperativeHandle(ref, () => ({
      verify: () => {
        const parsed = parseInt((value || "").trim(), 10);
        return !isNaN(parsed) && parsed === correctAnswer;
      },
      refresh: () => {
        void generateExpression();
      },
      getAnswer: () => correctAnswer,
      getChallengeId: () => challengeId,
    }));

    return (
      <View style={styles.container}>
        <View style={[styles.captchaBox, darkTheme && styles.captchaBoxDark]}>
          <View style={styles.expressionContainer}>
            <View style={[styles.numberBadge, darkTheme && styles.numberBadgeDark]}>
              <Text style={[styles.numberText, darkTheme && styles.numberTextDark]}>
                {num1}
              </Text>
            </View>

            <Text style={[styles.operatorText, darkTheme && styles.operatorTextDark]}>
              {operator}
            </Text>

            <View style={[styles.numberBadge, darkTheme && styles.numberBadgeDark]}>
              <Text style={[styles.numberText, darkTheme && styles.numberTextDark]}>
                {num2}
              </Text>
            </View>

            <Text style={[styles.operatorText, darkTheme && styles.operatorTextDark]}>
              =
            </Text>
          </View>

          <View style={styles.inputWrapper}>
            <TextInput
              style={[
                styles.input,
                darkTheme && styles.inputDark,
                Boolean(error) && styles.inputError,
              ]}
              placeholder="Answer ?"
              placeholderTextColor={darkTheme ? "#94A3B8" : "#A0AEC0"}
              keyboardType="number-pad"
              maxLength={4}
              value={value}
              onChangeText={onChangeText}
            />
          </View>

          <TouchableOpacity
            onPress={generateExpression}
            style={[styles.refreshBtn, darkTheme && styles.refreshBtnDark]}
            activeOpacity={0.7}
          >
            <Ionicons name="refresh" size={15} color="#8B5CF6" />
            <Text style={[styles.refreshText, darkTheme && styles.refreshTextDark]}>
              New
            </Text>
          </TouchableOpacity>
        </View>

        {loadError ? <Text style={styles.errorText}>{loadError}</Text> : null}
        {error ? <Text style={styles.errorText}>{error}</Text> : null}
      </View>
    );
  }
);

MathCaptcha.displayName = "MathCaptcha";

export default MathCaptcha;

const styles = StyleSheet.create({
  container: {
    marginVertical: 4,
    width: "100%",
  },
  labelRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
    color: "#2D3748",
  },
  labelDark: {
    color: "#F8FAFC",
  },
  asterisk: {
    color: "#E53E3E",
  },
  refreshBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 8,
    height: 34,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: "#CBD5E1",
    flexShrink: 0,
  },
  refreshBtnDark: {
    backgroundColor: "#FFFFFF",
    borderColor: "#CBD5E1",
  },
  refreshText: {
    fontSize: 11,
    fontWeight: "800",
    color: "#8B5CF6",
  },
  refreshTextDark: {
    color: "#8B5CF6",
  },
  captchaBox: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderWidth: 1.5,
    borderColor: "#CBD5E1",
    gap: 6,
    width: "100%",
  },
  captchaBoxDark: {
    backgroundColor: "#FFFFFF",
    borderColor: "#CBD5E1",
  },
  expressionContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 8,
    paddingHorizontal: 4,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    gap: 3,
    flexShrink: 0,
  },
  numberBadge: {
    backgroundColor: "#FFFFFF",
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: "#CBD5E1",
    minWidth: 28,
    height: 30,
    paddingHorizontal: 3,
    alignItems: "center",
    justifyContent: "center",
  },
  numberBadgeDark: {
    backgroundColor: "#FFFFFF",
    borderColor: "#CBD5E1",
  },
  numberText: {
    fontSize: 14,
    fontWeight: "900",
    color: "#000000",
    textAlign: "center",
    fontFamily: Platform.OS === "ios" ? "Courier" : "monospace",
  },
  numberTextDark: {
    color: "#000000",
  },
  operatorText: {
    fontSize: 15,
    fontWeight: "900",
    color: "#000000",
  },
  operatorTextDark: {
    color: "#000000",
  },
  inputWrapper: {
    flex: 1,
    minWidth: 60,
    maxWidth: 90,
  },
  input: {
    backgroundColor: "#FFFFFF",
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: "#94A3B8",
    paddingHorizontal: 4,
    paddingVertical: 0,
    height: 34,
    fontSize: 13,
    fontWeight: "800",
    color: "#000000",
    textAlign: "center",
    textAlignVertical: "center",
    includeFontPadding: false,
  },
  inputDark: {
    backgroundColor: "#FFFFFF",
    borderColor: "#94A3B8",
    color: "#000000",
  },
  inputError: {
    borderColor: "#EF4444",
  },
  hintText: {
    fontSize: 11,
    color: "#64748B",
    marginTop: 4,
  },
  errorText: {
    color: "#EF4444",
    fontSize: 11,
    marginTop: 2,
    fontWeight: "600",
  },
});