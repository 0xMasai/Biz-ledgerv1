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
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

export default function SignUp() {
  const router = useRouter();
  const [form, setForm] = useState({ firstName: '', lastName: '', email: '', password: '' });
  const [showPw,  setShowPw]  = useState(false);
  const [loading, setLoading] = useState(false);

  const update = (k: keyof typeof form, v: string) =>
    setForm((p) => ({ ...p, [k]: v }));

  const validate = () => {
    if (!form.firstName || !form.lastName || !form.email || !form.password) {
      Alert.alert('Missing Fields', 'Please fill in all fields.'); return false;
    }
    if (!/\S+@\S+\.\S+/.test(form.email)) {
      Alert.alert('Invalid Email', 'Enter a valid email address.'); return false;
    }
    if (form.password.length < 6) {
      Alert.alert('Weak Password', 'Password must be at least 6 characters.'); return false;
    }
    return true;
  };

  const handleSignUp = async () => {
    if (!validate()) return;
    setLoading(true);
    try {
      const { user } = await auth().createUserWithEmailAndPassword(form.email.trim(), form.password);
      await user.updateProfile({ displayName: `${form.firstName} ${form.lastName}` });
      await firestore().collection('users').doc(user.uid).set({
        uid: user.uid,
        email: user.email,
        firstName: form.firstName,
        lastName: form.lastName,
        displayName: `${form.firstName} ${form.lastName}`,
        createdAt: firestore.FieldValue.serverTimestamp(),
        role: 'user',
      });
      Alert.alert('Success', 'Account created! Please sign in.', [
        { text: 'OK', onPress: () => router.replace('/(auth)/sign-in') },
      ]);
    } catch (e: any) {
      const msg =
        e.code === 'auth/email-already-in-use' ? 'This email is already in use.'  :
        e.code === 'auth/invalid-email'         ? 'Invalid email format.'           :
        e.code === 'auth/weak-password'         ? 'Password is too weak.'           :
        e.message ?? 'Sign-up failed.';
      Alert.alert('Sign Up Failed', msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.inner} keyboardShouldPersistTaps="handled">
        <Text style={styles.heading}>Join Akamwanyi 🍹</Text>
        <Text style={styles.sub}>Create your account</Text>

        {[
          { key: 'firstName', label: 'First name',      icon: 'person-outline'  },
          { key: 'lastName',  label: 'Last name',       icon: 'person-outline'  },
          { key: 'email',     label: 'Email',           icon: 'mail-outline'    },
        ].map(({ key, label, icon }) => (
          <View key={key} style={styles.inputBox}>
            <Ionicons name={icon as any} size={20} color="#6b7a58" style={styles.icon} />
            <TextInput
              style={styles.input}
              placeholder={label}
              placeholderTextColor="#a0aa94"
              autoCapitalize={key === 'email' ? 'none' : 'words'}
              keyboardType={key === 'email' ? 'email-address' : 'default'}
              value={form[key as keyof typeof form]}
              onChangeText={(v) => update(key as keyof typeof form, v)}
            />
          </View>
        ))}

        <View style={styles.inputBox}>
          <Ionicons name="lock-closed-outline" size={20} color="#6b7a58" style={styles.icon} />
          <TextInput
            style={styles.input}
            placeholder="Password (min 6 chars)"
            placeholderTextColor="#a0aa94"
            secureTextEntry={!showPw}
            value={form.password}
            onChangeText={(v) => update('password', v)}
          />
          <TouchableOpacity onPress={() => setShowPw((p) => !p)}>
            <Ionicons name={showPw ? 'eye-off-outline' : 'eye-outline'} size={20} color="#9ca3af" />
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={[styles.button, loading && { opacity: 0.7 }]}
          onPress={handleSignUp}
          disabled={loading}
        >
          {loading
            ? <ActivityIndicator color="#fff" />
            : <Text style={styles.buttonText}>Create Account</Text>
          }
        </TouchableOpacity>

        <View style={styles.row}>
          <Text style={styles.muted}>Already have an account? </Text>
          <TouchableOpacity onPress={() => router.replace('/(auth)/sign-in')}>
            <Text style={styles.link}>Sign in</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f6f5f3' },
  inner: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 28, paddingVertical: 48 },
  heading: { fontSize: 28, fontFamily: 'outfit-bold', color: '#3e4e3e', textAlign: 'center', marginBottom: 6 },
  sub: { fontSize: 15, fontFamily: 'outfit', color: '#6b7a58', textAlign: 'center', marginBottom: 32 },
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
  button: {
    backgroundColor: '#a8cf45',
    borderRadius: 14,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 3,
    marginTop: 6,
    shadowColor: '#3e4e3e',
    shadowOpacity: 0.12,
    shadowOffset: { width: 0, height: 3 },
    shadowRadius: 6,
  },
  buttonText: { color: '#fff', fontSize: 17, fontFamily: 'outfit-bold' },
  row: { flexDirection: 'row', justifyContent: 'center', marginTop: 24 },
  muted: { fontSize: 14, color: '#6b7280', fontFamily: 'outfit' },
  link: { fontSize: 14, color: '#4a7c59', fontFamily: 'outfit-semibold' },
});
