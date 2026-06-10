import { Ionicons } from '@expo/vector-icons';
import auth from '@react-native-firebase/auth';
import firestore, { FirebaseFirestoreTypes } from '@react-native-firebase/firestore';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { formatDateTime } from '../../../utils/formatting';

type Notif = {
  id: string;
  message: string;
  read?: boolean;
  timestamp?: FirebaseFirestoreTypes.Timestamp;
};

export default function NotificationsScreen() {
  const router = useRouter();
  const user   = auth().currentUser;

  const [notifs,     setNotifs]     = useState<Notif[]>([]);
  const [loading,    setLoading]    = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // Real-time listener
  useEffect(() => {
    if (!user) return;
    const unsub = firestore()
      .collection('users')
      .doc(user.uid)
      .collection('notifications')
      .orderBy('timestamp', 'desc')
      .onSnapshot(
        (snap) => {
          setNotifs(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Notif, 'id'>) })));
          setLoading(false);
        },
        (err) => { console.error('Notif listener error:', err); setLoading(false); }
      );
    return unsub;
  }, [user]);

  const handlePress = async (n: Notif) => {
    if (!user) return;
    if (!n.read) {
      await firestore()
        .collection('users').doc(user.uid)
        .collection('notifications').doc(n.id)
        .update({ read: true });
    }
    setExpandedId(expandedId === n.id ? null : n.id);
  };

  const markAllRead = async () => {
    if (!user) return;
    const batch = firestore().batch();
    notifs.filter((n) => !n.read).forEach((n) => {
      const ref = firestore()
        .collection('users').doc(user.uid)
        .collection('notifications').doc(n.id);
      batch.update(ref, { read: true });
    });
    await batch.commit();
  };

  const unread = notifs.filter((n) => !n.read).length;

  if (loading) {
    return (
      <View style={styles.centered}><ActivityIndicator size="large" color="#7ab85c" /></View>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color="#3e4e3e" />
        </TouchableOpacity>
        <Text style={styles.title}>Notifications</Text>
        <View style={styles.headerRight}>
          {unread > 0 && (
            <TouchableOpacity onPress={markAllRead} style={styles.markAllBtn}>
              <Text style={styles.markAllText}>Mark all read</Text>
            </TouchableOpacity>
          )}
          {unread > 0 && (
            <View style={styles.badge}><Text style={styles.badgeText}>{unread}</Text></View>
          )}
        </View>
      </View>

      <FlatList
        data={notifs}
        keyExtractor={(n) => n.id}
        contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="notifications-off-outline" size={48} color="#c0c8b8" />
            <Text style={styles.emptyText}>No notifications yet.</Text>
          </View>
        }
        renderItem={({ item: n }) => {
          const isExpanded = expandedId === n.id;
          const time = n.timestamp
            ? formatDateTime(n.timestamp.toDate())
            : '';
          return (
            <TouchableOpacity
              style={[styles.item, !n.read && styles.unread]}
              onPress={() => handlePress(n)}
              activeOpacity={0.85}
            >
              {/* Unread dot */}
              {!n.read && <View style={styles.dot} />}

              <Text
                style={[styles.message, !n.read && styles.messageUnread]}
                numberOfLines={isExpanded ? undefined : 2}
              >
                {n.message}
              </Text>

              <Text style={styles.time}>{time}</Text>
            </TouchableOpacity>
          );
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe:            { flex: 1, backgroundColor: '#f6f5f3' },
  centered:        { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header:          { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, gap: 10 },
  backBtn:         { width: 38, height: 38, borderRadius: 12, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', elevation: 1 },
  title:           { flex: 1, fontSize: 20, fontFamily: 'outfit-bold', color: '#3e4e3e' },
  headerRight:     { flexDirection: 'row', alignItems: 'center', gap: 8 },
  markAllBtn:      { paddingHorizontal: 10, paddingVertical: 5, backgroundColor: '#edf7e3', borderRadius: 10 },
  markAllText:     { fontSize: 11, fontFamily: 'outfit-medium', color: '#4a7c59' },
  badge:           { backgroundColor: '#a8cf45', borderRadius: 12, paddingHorizontal: 8, paddingVertical: 3 },
  badgeText:       { color: '#fff', fontSize: 12, fontFamily: 'outfit-bold' },
  item: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    elevation: 1,
    borderWidth: 1,
    borderColor: '#e9ecee',
    position: 'relative',
  },
  unread:          { borderLeftWidth: 4, borderLeftColor: '#a8cf45', backgroundColor: '#f5faf0', borderColor: '#c8e6a0' },
  dot:             { position: 'absolute', top: 14, right: 14, width: 8, height: 8, borderRadius: 4, backgroundColor: '#a8cf45' },
  message:         { fontSize: 14, fontFamily: 'outfit', color: '#3e4e3e', lineHeight: 20, marginBottom: 6 },
  messageUnread:   { fontFamily: 'outfit-bold', color: '#4a7c59' },
  time:            { fontSize: 11, fontFamily: 'outfit', color: '#c0c8b8', textAlign: 'right' },
  empty:           { alignItems: 'center', paddingTop: 80, gap: 12 },
  emptyText:       { fontSize: 16, fontFamily: 'outfit-medium', color: '#9ca3af' },
});
