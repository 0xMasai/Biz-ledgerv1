import { Ionicons } from '@expo/vector-icons';
import auth from '@react-native-firebase/auth';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  Alert,
  BackHandler,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function Profile() {
  const router = useRouter();
  const [user, setUser] = useState(auth().currentUser);

  // Disable Android hardware back on this root-tab screen
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const handler = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => handler.remove();
  }, []);

  useEffect(() => {
    const unsub = auth().onAuthStateChanged((u) => {
      if (u) setUser(u);
      else router.replace('/(auth)/sign-in');
    });
    return unsub;
  }, []);

  const confirmLogout = () =>
    Alert.alert('Logout', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Logout', style: 'destructive',
        onPress: async () => {
          await auth().signOut();
          router.replace('/(auth)/sign-in');
        },
      },
    ]);

  const initials = user?.displayName
    ? user.displayName.split(' ').map((n) => n[0]).slice(0, 2).join('').toUpperCase()
    : '??';

  const MENU_ITEMS = [
    { label: 'Notifications', icon: 'notifications-outline', color: '#7ab85c', onPress: () => router.push('/profile/notifications') },
    { label: 'Logout',        icon: 'log-out-outline',       color: '#dc2626', onPress: confirmLogout },
  ];

  return (
    <SafeAreaView style={styles.safe}>
      {/* Avatar + name */}
      <View style={styles.header}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initials}</Text>
        </View>
        <Text style={styles.name}>{user?.displayName ?? 'User'}</Text>
        <Text style={styles.email}>{user?.email}</Text>
      </View>

      {/* Info cards */}
      <View style={styles.infoRow}>
        {[
          { label: 'Role',   value: 'Field Seller' },
          { label: 'Status', value: 'Active'       },
        ].map(({ label, value }) => (
          <View key={label} style={styles.infoCard}>
            <Text style={styles.infoLabel}>{label}</Text>
            <Text style={styles.infoValue}>{value}</Text>
          </View>
        ))}
      </View>

      {/* Menu */}
      <View style={styles.menu}>
        {MENU_ITEMS.map(({ label, icon, color, onPress }) => (
          <TouchableOpacity key={label} style={styles.menuItem} onPress={onPress} activeOpacity={0.7}>
            <View style={[styles.menuIcon, { backgroundColor: color + '22' }]}>
              <Ionicons name={icon as any} size={22} color={color} />
            </View>
            <Text style={styles.menuLabel}>{label}</Text>
            <Ionicons name="chevron-forward" size={18} color="#d1d5db" />
          </TouchableOpacity>
        ))}
      </View>

      <Text style={styles.footer}>Akamwanyi Drink · Bijami Company SMC LTD</Text>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe:        { flex: 1, backgroundColor: '#f6f5f3', paddingHorizontal: 20 },
  header:      { alignItems: 'center', paddingTop: 40, paddingBottom: 28 },
  avatar:      { width: 84, height: 84, borderRadius: 42, backgroundColor: '#a8cf45', alignItems: 'center', justifyContent: 'center', marginBottom: 14, elevation: 4 },
  avatarText:  { fontSize: 30, fontFamily: 'outfit-bold', color: '#fff' },
  name:        { fontSize: 22, fontFamily: 'outfit-bold', color: '#3e4e3e', marginBottom: 4 },
  email:       { fontSize: 14, fontFamily: 'outfit', color: '#9ca3af' },
  infoRow:     { flexDirection: 'row', gap: 12, marginBottom: 28 },
  infoCard:    { flex: 1, backgroundColor: '#fff', borderRadius: 16, padding: 16, alignItems: 'center', elevation: 1, borderWidth: 1, borderColor: '#e9ecee' },
  infoLabel:   { fontSize: 11, fontFamily: 'outfit-medium', color: '#9ca3af', marginBottom: 4, textTransform: 'uppercase', letterSpacing: 0.5 },
  infoValue:   { fontSize: 15, fontFamily: 'outfit-bold', color: '#3e4e3e' },
  menu:        { gap: 10 },
  menuItem:    { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 16, padding: 16, elevation: 1, borderWidth: 1, borderColor: '#e9ecee' },
  menuIcon:    { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginRight: 14 },
  menuLabel:   { flex: 1, fontSize: 16, fontFamily: 'outfit-medium', color: '#3e4e3e' },
  footer:      { textAlign: 'center', fontSize: 12, fontFamily: 'outfit', color: '#c0c8b8', position: 'absolute', bottom: 24, alignSelf: 'center' },
});
