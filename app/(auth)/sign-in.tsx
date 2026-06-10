import { Ionicons } from '@expo/vector-icons';
import auth from '@react-native-firebase/auth';
import firestore from '@react-native-firebase/firestore';
import messaging from '@react-native-firebase/messaging';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

export default function SignIn() {
  const router = useRouter();
  const [email,    setEmail]    = useState('');
  const [password, setPassword] = useState('');
  const [showPw,   setShowPw]   = useState(false);
  const [loading,  setLoading]  = useState(false);

  const [forgotEmail,   setForgotEmail]   = useState('');
  const [forgotModal,   setForgotModal]   = useState(false);
  const [resetLoading,  setResetLoading]  = useState(false);

  const registerFcm = async (uid: string) => {
    try {
      const status = await messaging().requestPermission();
      const ok =
        status === messaging.AuthorizationStatus.AUTHORIZED ||
        status === messaging.AuthorizationStatus.PROVISIONAL;
      if (!ok) return;
      const token = await messaging().getToken();
      if (token) await firestore().collection('users').doc(uid).set({ fcmToken: token }, { merge: true });
    } catch (e) {
      console.warn('FCM token error:', e);
    }
  };

  const handleLogin = async () => {
    if (!email.trim() || !password) {
      Alert.alert('Missing Fields', 'Please enter email and password.');
      return;
    }
    setLoading(true);
    try {
      const { user } = await auth().signInWithEmailAndPassword(email.trim(), password);
      await registerFcm(user.uid);
      router.replace('/dashboard');
    } catch (e: any) {
      const msg =
        e.code === 'auth/user-not-found'  ? 'No account found with this email.' :
        e.code === 'auth/wrong-password'  ? 'Incorrect password.' :
        e.code === 'auth/invalid-email'   ? 'Invalid email format.' :
        e.message ?? 'Login failed.';
      Alert.alert('Login Failed', msg);
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async () => {
    if (!forgotEmail.trim()) { Alert.alert('Enter your email first.'); return; }
    setResetLoading(true);
    try {
      await auth().sendPasswordResetEmail(forgotEmail.trim());
      Alert.alert('Email sent', 'Check your inbox for a reset link.');
      setForgotModal(false);
      setForgotEmail('');
    } catch (e: any) {
      Alert.alert('Error', e.message ?? 'Could not send reset email.');
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.inner} keyboardShouldPersistTaps="handled">
        <Text style={styles.heading}>Welcome Back 🍹</Text>
        <Text style={styles.sub}>Sign in to continue</Text>

        {/* Email */}
        <View style={styles.inputBox}>
          <Ionicons name="mail-outline" size={20} color="#6b7a58" style={styles.icon} />
          <TextInput
            style={styles.input}
            placeholder="Email address"
            placeholderTextColor="#a0aa94"
            keyboardType="email-address"
            autoCapitalize="none"
            value={email}
            onChangeText={setEmail}
          />
        </View>

        {/* Password */}
        <View style={styles.inputBox}>
          <Ionicons name="lock-closed-outline" size={20} color="#6b7a58" style={styles.icon} />
          <TextInput
            style={styles.input}
            placeholder="Password"
            placeholderTextColor="#a0aa94"
            secureTextEntry={!showPw}
            value={password}
            onChangeText={setPassword}
          />
          <TouchableOpacity onPress={() => setShowPw((p) => !p)}>
            <Ionicons name={showPw ? 'eye-off-outline' : 'eye-outline'} size={20} color="#9ca3af" />
          </TouchableOpacity>
        </View>

        <TouchableOpacity onPress={() => setForgotModal(true)} style={styles.forgotLink}>
          <Text style={styles.link}>Forgot password?</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.button, loading && { opacity: 0.7 }]}
          onPress={handleLogin}
          disabled={loading}
        >
          {loading
            ? <ActivityIndicator color="#fff" />
            : <Text style={styles.buttonText}>Sign In</Text>
          }
        </TouchableOpacity>

        <View style={styles.row}>
          <Text style={styles.muted}>Don't have an account? </Text>
          <TouchableOpacity onPress={() => router.push('/(auth)/sign-up')}>
            <Text style={styles.link}>Sign up</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity onPress={() => router.push('/admin/login')} style={{ marginTop: 12 }}>
          <Text style={[styles.link, { fontSize: 13 }]}>Login as Admin</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Forgot-password modal */}
      <Modal animationType="slide" transparent visible={forgotModal} onRequestClose={() => setForgotModal(false)}>
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Reset Password</Text>
            <View style={styles.inputBox}>
              <Ionicons name="mail-outline" size={20} color="#6b7a58" style={styles.icon} />
              <TextInput
                style={styles.input}
                placeholder="Enter your email"
                placeholderTextColor="#a0aa94"
                keyboardType="email-address"
                autoCapitalize="none"
                value={forgotEmail}
                onChangeText={setForgotEmail}
              />
            </View>
            <TouchableOpacity
              style={[styles.button, resetLoading && { opacity: 0.7 }]}
              onPress={handleReset}
              disabled={resetLoading}
            >
              {resetLoading
                ? <ActivityIndicator color="#fff" />
                : <Text style={styles.buttonText}>Send Reset Email</Text>
              }
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setForgotModal(false)} style={{ marginTop: 12, alignItems: 'center' }}>
              <Text style={styles.link}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f6f5f3' },
  inner: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 28, paddingVertical: 48 },
  heading: { fontSize: 28, fontFamily: 'outfit-bold', color: '#3e4e3e', textAlign: 'center', marginBottom: 6 },
  sub: { fontSize: 15, fontFamily: 'outfit', color: '#6b7a58', textAlign: 'center', marginBottom: 36 },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#dde5d0',
    paddingHorizontal: 14,
    height: 52,
    marginBottom: 14,
    elevation: 1,
  },
  icon: { marginRight: 10 },
  input: { flex: 1, fontSize: 16, fontFamily: 'outfit', color: '#3e4e3e' },
  forgotLink: { alignSelf: 'flex-end', marginBottom: 24 },
  button: {
    backgroundColor: '#a8cf45',
    borderRadius: 14,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 3,
    shadowColor: '#3e4e3e',
    shadowOpacity: 0.12,
    shadowOffset: { width: 0, height: 3 },
    shadowRadius: 6,
  },
  buttonText: { color: '#fff', fontSize: 17, fontFamily: 'outfit-bold' },
  row: { flexDirection: 'row', justifyContent: 'center', marginTop: 24 },
  muted: { fontSize: 14, color: '#6b7280', fontFamily: 'outfit' },
  link: { fontSize: 14, color: '#4a7c59', fontFamily: 'outfit-semibold' },
  modalBg: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  modalCard: { backgroundColor: '#fff', borderRadius: 20, padding: 28 },
  modalTitle: {
    fontSize: 20,
    fontFamily: 'outfit-bold',
    color: '#3e4e3e',
    textAlign: 'center',
    marginBottom: 20,
  },
});
