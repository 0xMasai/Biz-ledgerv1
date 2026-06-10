import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { SafeAreaView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

export default function GetStarted() {
  const router = useRouter();

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.inner}>
        <View style={styles.logoCircle}>
          <Ionicons name="nutrition" size={64} color="#fff" />
        </View>

        <Text style={styles.title}>Akamwanyi Drink</Text>
        <Text style={styles.subtitle}>Healthy · Refreshing · Natural</Text>

        <TouchableOpacity
          style={styles.button}
          onPress={() => router.push('/(auth)/sign-in')}
          activeOpacity={0.85}
        >
          <Text style={styles.buttonText}>Get Started</Text>
        </TouchableOpacity>

        <Text style={styles.footer}>© Bijami Company – SMC LTD</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f6f5f3' },
  inner: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    gap: 0,
  },
  logoCircle: {
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor: '#a8cf45',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 32,
    elevation: 6,
    shadowColor: '#3e4e3e',
    shadowOpacity: 0.18,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 12,
  },
  title: {
    fontSize: 30,
    fontFamily: 'outfit-bold',
    color: '#3e4e3e',
    marginBottom: 8,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 16,
    fontFamily: 'outfit',
    color: '#6b7a58',
    marginBottom: 52,
    textAlign: 'center',
  },
  button: {
    backgroundColor: '#a8cf45',
    paddingVertical: 16,
    paddingHorizontal: 64,
    borderRadius: 16,
    marginBottom: 40,
    elevation: 3,
    shadowColor: '#3e4e3e',
    shadowOpacity: 0.12,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 8,
  },
  buttonText: {
    fontSize: 18,
    fontFamily: 'outfit-bold',
    color: '#fff',
  },
  footer: {
    fontSize: 12,
    color: '#b0b8a8',
    fontFamily: 'outfit',
    textAlign: 'center',
  },
});
