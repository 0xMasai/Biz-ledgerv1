import { Stack } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import BottomNav from '../../components/BottomNav';
import OfflineBanner from '../../components/OfflineBanner';
import { useOffline } from '../../context/OfflineContext';

export default function MainLayout() {
  const { isOffline } = useOffline();

  return (
    <View style={styles.root}>
      <OfflineBanner visible={isOffline} />
      <View style={styles.stack}>
        <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }} />
      </View>
      <BottomNav />
    </View>
  );
}

const styles = StyleSheet.create({
  root:  { flex: 1, backgroundColor: '#f6f5f3' },
  stack: { flex: 1 },
});
