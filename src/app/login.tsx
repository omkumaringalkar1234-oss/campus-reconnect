import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

import { useAuth } from '@/context/auth-context';
import { useAppTheme } from '@/context/theme-context';

// ─── Design System Glass Input ─────────────────────────────────────────────
function GlassInput({
  icon,
  placeholder,
  value,
  onChangeText,
  secureTextEntry,
  keyboardType,
  showPasswordToggle,
  isPasswordVisible,
  onTogglePassword,
}: {
  icon: any;
  placeholder: string;
  value: string;
  onChangeText: (v: string) => void;
  secureTextEntry?: boolean;
  keyboardType?: any;
  showPasswordToggle?: boolean;
  isPasswordVisible?: boolean;
  onTogglePassword?: () => void;
}) {
  const [focused, setFocused] = useState(false);
  const { glass } = useAppTheme();

  return (
    <View
      style={[
        styles.glassInputWrap,
        {
          backgroundColor: focused ? glass.purpleDim : glass.bgInput,
          borderColor: focused ? glass.purpleBright : glass.border,
        },
      ]}
    >
      <Ionicons
        name={icon}
        size={20}
        color={focused ? glass.purpleBright : glass.textDim}
        style={{ marginRight: 10 }}
      />
      <TextInput
        style={[styles.glassInput, { color: glass.text }]}
        placeholder={placeholder}
        placeholderTextColor={glass.textDim}
        value={value}
        onChangeText={onChangeText}
        secureTextEntry={secureTextEntry}
        keyboardType={keyboardType}
        autoCapitalize="none"
        autoCorrect={false}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
      />
      {showPasswordToggle && (
        <Pressable
          onPress={onTogglePassword}
          hitSlop={8}
          style={styles.eyeToggleBtn}
          accessibilityLabel={isPasswordVisible ? 'Hide password' : 'Show password'}
        >
          <Ionicons
            name={isPasswordVisible ? 'eye-off-outline' : 'eye-outline'}
            size={20}
            color={glass.textDim}
          />
        </Pressable>
      )}
    </View>
  );
}

// ─── Main Login Screen ────────────────────────────────────────────────────────
export default function LoginScreen() {
  const router = useRouter();
  const { login } = useAuth();
  const { isDark, glass, toggleTheme } = useAppTheme();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Card entrance animation (smooth spring)
  const cardAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(cardAnim, {
      toValue: 1,
      duration: 350,
      easing: Easing.out(Easing.ease),
      useNativeDriver: true,
    }).start();
  }, []);

  const getFriendlyError = (err: any): string => {
    const rawMsg = err?.message || (typeof err === 'string' ? err : '');
    if (rawMsg.includes('Student account')) return '❌ ' + rawMsg;
    if (rawMsg.includes('Super Admin account')) return '❌ ' + rawMsg;
    if (rawMsg.includes('College Admin account')) return '❌ ' + rawMsg;
    if (rawMsg.includes('Food Court Staff account') || rawMsg.includes('Canteen Owner')) return '❌ ' + rawMsg;
    const code = err?.code || '';
    const extracted = code || (rawMsg.match(/\((auth\/[^)]+)\)/)?.[1] || '');
    if (extracted === 'auth/too-many-requests') return '🔒 Account temporarily locked. Try again in a few minutes.';
    if (['auth/user-not-found', 'auth/wrong-password', 'auth/invalid-credential'].includes(extracted))
      return '❌ Incorrect email/ID or password. Please check and try again.';
    if (extracted === 'auth/invalid-email') return '⚠️ Please enter a valid email address.';
    if (extracted === 'auth/network-request-failed') return '📡 Network error. Check your connection.';
    if (['auth/popup-closed-by-user', 'auth/cancelled-popup-request'].includes(extracted)) return '';
    if (extracted === 'auth/popup-blocked') return '🚫 Popup blocked. Allow popups and try again.';
    const cleaned = rawMsg.replace(/^(FirebaseError|Firebase|Error):\s*/gi, '').replace(/\(auth\/[^)]+\)\.?/g, '').trim();
    if (cleaned && cleaned.toLowerCase() !== 'error') return cleaned;
    return '❌ Sign in failed. Please check your credentials.';
  };

  const handleLogin = async () => {
    setErrorMsg('');
    const cleanId = identifier.trim();
    const cleanPass = password.trim();
    if (!cleanId || !cleanPass) {
      setErrorMsg('Please enter your email / ID and password.');
      return;
    }
    if (cleanPass.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }
    try {
      setSubmitting(true);
      await login(cleanId, cleanPass);
      router.replace('/' as any);
    } catch (err: any) {
      const msg = getFriendlyError(err);
      if (msg) setErrorMsg(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: glass.bg }]}>
      {/* ── High-performance static gradient backdrop ───────────────────── */}
      <LinearGradient
        colors={
          isDark
            ? ['rgba(124, 77, 255, 0.15)', 'rgba(10, 12, 20, 0.5)', 'transparent']
            : ['rgba(108, 92, 231, 0.10)', 'rgba(240, 242, 248, 0.6)', 'transparent']
        }
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0.9 }}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Brand Header */}
          <Animated.View
            style={[
              styles.brandRow,
              {
                width: '100%',
                maxWidth: 440,
                justifyContent: 'space-between',
                opacity: cardAnim,
                transform: [
                  {
                    translateY: cardAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [-16, 0],
                    }),
                  },
                ],
              },
            ]}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <View
                style={[
                  styles.brandIconRing,
                  {
                    backgroundColor: glass.purpleDim,
                    borderColor: glass.borderPurple,
                  },
                ]}
              >
                <Ionicons name="school" size={26} color={glass.purpleBright} />
              </View>
              <View>
                <Text style={[styles.brandName, { color: glass.text }]}>
                  CAMPUS CONNECT
                </Text>
                <Text style={[styles.brandTagline, { color: glass.textDim }]}>
                  Your Campus. Connected.
                </Text>
              </View>
            </View>
            <Pressable
              accessibilityLabel={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              onPress={toggleTheme}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 5,
                paddingHorizontal: 10,
                paddingVertical: 7,
                borderRadius: 12,
                backgroundColor: glass.bgCard,
                borderWidth: 1,
                borderColor: glass.borderPurple,
              }}
            >
              <Ionicons
                name={isDark ? 'sunny-outline' : 'moon-outline'}
                size={15}
                color={isDark ? glass.gold : glass.purpleBright}
              />
              <Text style={{ fontSize: 12, fontWeight: '700', color: glass.text }}>
                {isDark ? 'Light' : 'Dark'}
              </Text>
            </Pressable>
          </Animated.View>

          {/* Glass Card */}
          <Animated.View
            style={[
              styles.glassCard,
              {
                opacity: cardAnim,
                backgroundColor: glass.bgCard,
                borderColor: glass.border,
                transform: [
                  {
                    translateY: cardAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [16, 0],
                    }),
                  },
                ],
              },
            ]}
          >
            <View style={styles.glassCardInner}>
              {/* Error Banner */}
              {!!errorMsg && (
                <View
                  style={[
                    styles.errorBanner,
                    {
                      backgroundColor: glass.dangerDim,
                      borderColor: glass.dangerBorder,
                    },
                  ]}
                >
                  <Text style={[styles.errorBannerText, { color: glass.danger }]}>
                    {errorMsg}
                  </Text>
                </View>
              )}

              {/* Identifier Input */}
              <GlassInput
                icon="person-outline"
                placeholder="PRN, email, student ID, or username"
                value={identifier}
                onChangeText={setIdentifier}
                keyboardType="email-address"
              />

              <Text style={[styles.helperText, { color: glass.textDim }]}>
                Use a PRN like RBT26IT18 to auto-detect your section and timetable.
              </Text>

              {/* Password Input */}
              <GlassInput
                icon="lock-closed-outline"
                placeholder="Password"
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
                showPasswordToggle
                isPasswordVisible={showPassword}
                onTogglePassword={() => setShowPassword((prev) => !prev)}
              />

              {/* Sign In Button */}
              <Pressable
                style={({ pressed }) => [
                  styles.signInBtn,
                  { backgroundColor: glass.purpleBright },
                  (submitting || pressed) && { opacity: 0.85 },
                ]}
                onPress={handleLogin}
                disabled={submitting}
              >
                {submitting ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <>
                    <Text style={styles.signInBtnText}>Sign In</Text>
                    <Ionicons
                      name="arrow-forward"
                      size={16}
                      color="#fff"
                      style={{ marginLeft: 8 }}
                    />
                  </>
                )}
              </Pressable>
            </View>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 40,
  },
  // Brand
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 24,
    alignSelf: 'center',
  },
  brandIconRing: {
    width: 50,
    height: 50,
    borderRadius: 16,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandName: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
  brandTagline: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 2,
    letterSpacing: 0.4,
  },
  // Glass Card
  glassCard: {
    width: '100%',
    maxWidth: 440,
    borderRadius: 24,
    borderWidth: 1,
    overflow: 'hidden',
    ...Platform.select({
      web: {
        boxShadow: '0 12px 32px rgba(0,0,0,0.22)',
      } as any,
      default: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.25,
        shadowRadius: 16,
        elevation: 8,
      },
    }),
  },
  glassCardInner: {
    padding: 24,
  },
  // Error
  errorBanner: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 16,
  },
  errorBannerText: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500',
  },
  // Glass Input
  glassInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderRadius: 14,
    paddingHorizontal: 14,
    minHeight: 52,
    marginBottom: 14,
  },
  glassInput: {
    flex: 1,
    fontSize: 15,
    fontWeight: '500',
    paddingVertical: Platform.OS === 'android' ? 10 : 12,
  },
  eyeToggleBtn: {
    padding: 6,
    marginLeft: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  helperText: {
    fontSize: 12,
    fontWeight: '500',
    marginBottom: 14,
    marginTop: -4,
  },
  // Sign In Button
  signInBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    paddingVertical: 15,
    marginTop: 6,
    marginBottom: 8,
    ...Platform.select({
      web: {
        boxShadow: '0 6px 20px rgba(124, 77, 255, 0.35)',
      } as any,
      default: {
        shadowColor: '#7C4DFF',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.35,
        shadowRadius: 12,
        elevation: 6,
      },
    }),
  },
  signInBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
});
