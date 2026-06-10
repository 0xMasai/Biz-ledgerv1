import { FirebaseAuthTypes } from '@react-native-firebase/auth';
import { AuthorizationStatus } from '@react-native-firebase/messaging';
import { useFonts } from 'expo-font';
import { Stack, useRouter, useSegments } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NotificationProvider } from '../context/NotificationContext';
import { OfflineProvider } from '../context/OfflineContext';
import { authInstance, messagingInstance } from '../firebase';

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    outfit:            require('../assets/fonts/Outfit-Regular.ttf'),
    'outfit-medium':   require('../assets/fonts/Outfit-Medium.ttf'),
    'outfit-semibold': require('../assets/fonts/Outfit-SemiBold.ttf'),
    'outfit-bold':     require('../assets/fonts/Outfit-Bold.ttf'),
  });

  // undefined = still resolving, null = signed out, User = signed in
  const [user, setUser] = useState<FirebaseAuthTypes.User | null | undefined>(undefined);
  const router   = useRouter();
  const segments = useSegments();

  // Auth state listener
  useEffect(() => {
    const unsub = authInstance.onAuthStateChanged((u) => setUser(u));
    return unsub;
  }, []);

  // Route guard
  useEffect(() => {
    if (user === undefined) return;

    const inAuth  = segments[0] === '(auth)';
    const inAdmin = segments[0] === 'admin';
    const atRoot  = segments[0] === undefined;

    if (!user && !inAuth && !inAdmin && !atRoot) {
      router.replace('/');
    }
    if (user && atRoot) {
      router.replace('/dashboard');
    }
  }, [user, segments]);

  // Push notifications
  useEffect(() => {
    let unsub: (() => void) | undefined;
    (async () => {
      try {
        const status = await messagingInstance.requestPermission();
        const ok =
          status === AuthorizationStatus.AUTHORIZED ||
          status === AuthorizationStatus.PROVISIONAL;
        if (ok) {
          unsub = messagingInstance.onMessage(async (msg) => {
            if (msg.notification) {
              Alert.alert(
                msg.notification.title ?? 'Notification',
                msg.notification.body ?? ''
              );
            }
          });
        }
      } catch (e) {
        console.error('Messaging setup error:', e);
      }
    })();
    return () => unsub?.();
  }, []);

  if (!fontsLoaded || user === undefined) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#f6f5f3' }}>
        <ActivityIndicator size="large" color="#a8cf45" />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <NotificationProvider>
        <OfflineProvider>
          <Stack screenOptions={{ headerShown: false }} />
        </OfflineProvider>
      </NotificationProvider>
    </SafeAreaProvider>
  );
}
