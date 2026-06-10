import { Ionicons } from '@expo/vector-icons';
import { usePathname, useRouter } from 'expo-router';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const TABS = [
  { label: 'Home',       icon: 'home-outline',    active: 'home',       root: '/dashboard'  },
  { label: 'Produce',    icon: 'beaker-outline',  active: 'beaker',     root: '/production' },
  { label: 'Sales',      icon: 'receipt-outline', active: 'receipt',    root: '/sales'      },
  { label: 'Expenses',   icon: 'wallet-outline',  active: 'wallet',     root: '/expenses'   },
  { label: 'Profile',    icon: 'person-outline',  active: 'person',     root: '/profile'    },
] as const;

const GREEN    = '#7ab85c';
const INACTIVE = '#9ca3af';

function activeSection(pathname: string) {
  if (pathname.startsWith('/production'))           return '/production';
  if (pathname.startsWith('/sales'))                return '/sales';
  if (pathname.startsWith('/expenses'))             return '/expenses';
  if (pathname.startsWith('/profile') ||
      pathname.startsWith('/notifications'))        return '/profile';
  return '/dashboard';
}

export default function BottomNav() {
  const router   = useRouter();
  const pathname = usePathname();
  const insets   = useSafeAreaInsets();
  const active   = activeSection(pathname);

  return (
    <View style={[styles.container, { paddingBottom: Math.max(insets.bottom, 8) }]}>
      {TABS.map((tab) => {
        const isActive = active === tab.root;
        return (
          <TouchableOpacity
            key={tab.root}
            style={styles.tab}
            onPress={() => router.replace(tab.root as any)}
            activeOpacity={0.7}
          >
            {isActive && <View style={styles.dot} />}
            <Ionicons
              name={(isActive ? tab.active : tab.icon) as any}
              size={23}
              color={isActive ? GREEN : INACTIVE}
            />
            <Text style={[styles.label, isActive && styles.labelActive]}>
              {tab.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#e9ecee',
    paddingTop: 10,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
    position: 'relative',
  },
  dot: {
    position: 'absolute',
    top: -10,
    width: 28,
    height: 3,
    backgroundColor: GREEN,
    borderRadius: 2,
  },
  label: {
    fontSize: 10,
    color: INACTIVE,
    fontFamily: 'outfit',
    marginBottom: 2,
  },
  labelActive: {
    color: GREEN,
    fontFamily: 'outfit-medium',
  },
});
