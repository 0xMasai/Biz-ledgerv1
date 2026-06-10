import { Ionicons } from '@expo/vector-icons';
import auth from '@react-native-firebase/auth';
import firestore from '@react-native-firebase/firestore';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function AdminLogin() {
  const router = useRouter();
  const [email,    setEmail]    = useState('');
  const [password, setPassword] = useState('');
  const [showPw,   setShowPw]   = useState(false);
  const [loading,  setLoading]  = useState(false);

  const handleLogin = async () => {
    if (!email.trim() || !password) {
      Alert.alert('Missing Fields', 'Enter both email and password.');
      return;
    }
    setLoading(true);
    try {
      const { user } = await auth().signInWithEmailAndPassword(email.trim(), password);
      const doc = await firestore().collection('users').doc(user.uid).get();
      if (!doc.exists || doc.data()?.role !== 'admin') {
        await auth().signOut();
        Alert.alert('Access Denied', 'This account does not have admin privileges.');
        return;
      }
      router.replace('/admin/admin-dashboard');
    } catch (e: any) {
      const msg =
        e.code === 'auth/user-not-found'  ? 'No account found with this email.' :
        e.code === 'auth/wrong-password'  ? 'Incorrect password.'                :
        e.code === 'auth/invalid-email'   ? 'Invalid email format.'              :
        'Login failed. Please try again.';
      Alert.alert('Login Error', msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* Logo mark */}
        <View style={styles.logoWrap}>
          <View style={styles.logo}>
            <Ionicons name="shield-checkmark" size={36} color="#fff" />
          </View>
          <Text style={styles.logoTitle}>Admin Portal</Text>
          <Text style={styles.logoSub}>Akamwanyi Drink · Bijami Co.</Text>
        </View>

        {/* Email */}
        <View style={styles.inputBox}>
          <Ionicons name="mail-outline" size={20} color="#6b7a58" style={styles.inputIcon} />
          <TextInput
            style={styles.input}
            placeholder="Admin email"
            placeholderTextColor="#a0aa94"
            keyboardType="email-address"
            autoCapitalize="none"
            value={email}
            onChangeText={setEmail}
          />
        </View>

        {/* Password */}
        <View style={styles.inputBox}>
          <Ionicons name="lock-closed-outline" size={20} color="#6b7a58" style={styles.inputIcon} />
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

        <TouchableOpacity
          style={[styles.btn, loading && { opacity: 0.7 }]}
          onPress={handleLogin}
          disabled={loading}
        >
          {loading
            ? <ActivityIndicator color="#fff" />
            : <Text style={styles.btnText}>Login as Admin</Text>
          }
        </TouchableOpacity>

        <TouchableOpacity onPress={() => router.back()} style={{ marginTop: 20, alignItems: 'center' }}>
          <Text style={styles.backLink}>← Back to user login</Text>
        </TouchableOpacity>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe:        { flex: 1, backgroundColor: '#f6f5f3' },
  container:   { flex: 1, justifyContent: 'center', paddingHorizontal: 28 },
  logoWrap:    { alignItems: 'center', marginBottom: 40 },
  logo:        { width: 80, height: 80, borderRadius: 24, backgroundColor: '#3e4e3e', alignItems: 'center', justifyContent: 'center', marginBottom: 14, elevation: 4 },
  logoTitle:   { fontSize: 24, fontFamily: 'outfit-bold', color: '#3e4e3e' },
  logoSub:     { fontSize: 13, fontFamily: 'outfit', color: '#9ca3af', marginTop: 4 },
  inputBox:    { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: '#dde5d0', paddingHorizontal: 14, height: 52, marginBottom: 14, elevation: 1 },
  inputIcon:   { marginRight: 10 },
  input:       { flex: 1, fontSize: 16, fontFamily: 'outfit', color: '#3e4e3e' },
  btn:         { backgroundColor: '#3e4e3e', borderRadius: 14, height: 52, alignItems: 'center', justifyContent: 'center', marginTop: 6, elevation: 3 },
  btnText:     { color: '#fff', fontSize: 17, fontFamily: 'outfit-bold' },
  backLink:    { fontSize: 14, fontFamily: 'outfit-medium', color: '#7ab85c' },
});
