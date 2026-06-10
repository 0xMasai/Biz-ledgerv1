import { Ionicons } from '@expo/vector-icons';
import auth from '@react-native-firebase/auth';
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
import { SafeAreaView } from 'react-native-safe-area-context';
import { useOffline } from '../../../context/OfflineContext';
import { ExpenseItem, ExpensePayload } from '../../../utils/offlineQueue';

type Category = 'Packaging' | 'Ingredients' | 'Transport' | 'Labour' | 'Other';

const CATEGORIES: { key: Category; icon: string; color: string }[] = [
  { key: 'Packaging',   icon: 'cube-outline',       color: '#1d4ed8' },
  { key: 'Ingredients', icon: 'nutrition-outline',  color: '#16a34a' },
  { key: 'Transport',   icon: 'car-outline',        color: '#d97706' },
  { key: 'Labour',      icon: 'people-outline',     color: '#7c3aed' },
  { key: 'Other',       icon: 'ellipsis-horizontal',color: '#6b7280' },
];

export default function NewExpense() {
  const router  = useRouter();
  const user    = auth().currentUser;
  const { saveExpense, isOffline } = useOffline();

  const [category, setCategory] = useState<Category>('Packaging');
  const [items,    setItems]    = useState<ExpenseItem[]>([{ name: '', amount: 0 }]);
  const [notes,    setNotes]    = useState('');
  const [loading,  setLoading]  = useState(false);

  const addItem = () => setItems((prev) => [...prev, { name: '', amount: 0 }]);

  const removeItem = (i: number) =>
    setItems((prev) => prev.length > 1 ? prev.filter((_, idx) => idx !== i) : prev);

  const updateItem = (i: number, field: keyof ExpenseItem, val: string) => {
    setItems((prev) =>
      prev.map((item, idx) =>
        idx === i
          ? { ...item, [field]: field === 'amount' ? parseFloat(val) || 0 : val }
          : item
      )
    );
  };

  const total = items.reduce((s, it) => s + (it.amount || 0), 0);

  const handleSubmit = async () => {
    const validItems = items.filter((it) => it.name.trim() && it.amount > 0);
    if (validItems.length === 0) {
      Alert.alert('No Items', 'Add at least one expense item with a name and amount.');
      return;
    }
    if (!user) { Alert.alert('Not signed in'); return; }

    setLoading(true);
    try {
      const payload: ExpensePayload = {
        category,
        items: validItems,
        totalAmount: validItems.reduce((s, it) => s + it.amount, 0),
        date: new Date().toISOString(),
        notes: notes.trim() || undefined,
        userId: user.uid,
      };
      await saveExpense(payload);
      Alert.alert(
        isOffline ? 'Saved Offline' : 'Expense Logged',
        isOffline ? 'Will sync when connected.' : 'Expense saved successfully.',
        [{ text: 'OK', onPress: () => router.replace('/expenses') }]
      );
    } catch (err: any) {
  console.log('SAVE ERROR:', err);
  Alert.alert('Error', err?.message || 'Failed to save expense.');
}
  };

  const activeCat = CATEGORIES.find((c) => c.key === category)!;

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">

          <TouchableOpacity onPress={() => router.back()} style={styles.back}>
            <Ionicons name="arrow-back" size={22} color="#3e4e3e" />
            <Text style={styles.backText}>Expenses</Text>
          </TouchableOpacity>
          <Text style={styles.title}>Log Expense</Text>

          {/* ── Category selector ── */}
          <Text style={styles.sectionLabel}>Category</Text>
          <View style={styles.catRow}>
            {CATEGORIES.map((c) => (
              <TouchableOpacity
                key={c.key}
                style={[
                  styles.catBtn,
                  category === c.key && { backgroundColor: c.color, borderColor: c.color },
                ]}
                onPress={() => setCategory(c.key)}
              >
                <Ionicons
                  name={c.icon as any}
                  size={16}
                  color={category === c.key ? '#fff' : c.color}
                />
                <Text style={[styles.catBtnText, category === c.key && { color: '#fff' }]}>
                  {c.key}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* ── Line items ── */}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionLabel}>Items</Text>
            <TouchableOpacity style={styles.addItemBtn} onPress={addItem}>
              <Ionicons name="add" size={16} color="#dc2626" />
              <Text style={styles.addItemText}>Add item</Text>
            </TouchableOpacity>
          </View>

          {items.map((item, i) => (
            <View key={i} style={styles.itemRow}>
              <TextInput
                style={[styles.itemInput, { flex: 2 }]}
                placeholder={`e.g. ${i === 0 ? 'Sugar (5kg)' : 'Polythene bags'}`}
                placeholderTextColor="#a0aa94"
                value={item.name}
                onChangeText={(v) => updateItem(i, 'name', v)}
              />
              <TextInput
                style={[styles.itemInput, { flex: 1.2 }]}
                placeholder="Amount"
                placeholderTextColor="#a0aa94"
                keyboardType="numeric"
                value={item.amount ? String(item.amount) : ''}
                onChangeText={(v) => updateItem(i, 'amount', v)}
              />
              {items.length > 1 && (
                <TouchableOpacity onPress={() => removeItem(i)} style={styles.removeBtn}>
                  <Ionicons name="trash-outline" size={18} color="#dc2626" />
                </TouchableOpacity>
              )}
            </View>
          ))}

          {/* ── Running total ── */}
          <View style={[styles.totalBar, { borderLeftColor: activeCat.color }]}>
            <Text style={styles.totalBarLabel}>Total</Text>
            <Text style={[styles.totalBarValue, { color: activeCat.color }]}>
              UGX {total.toLocaleString()}
            </Text>
          </View>

          {/* ── Notes ── */}
          <Text style={styles.sectionLabel}>Notes (optional)</Text>
          <TextInput
            style={styles.notes}
            placeholder="Extra details..."
            placeholderTextColor="#a0aa94"
            multiline
            numberOfLines={3}
            value={notes}
            onChangeText={setNotes}
          />

          <TouchableOpacity
            style={[styles.submitBtn, { backgroundColor: activeCat.color }, loading && { opacity: 0.7 }]}
            onPress={handleSubmit}
            disabled={loading}
          >
            {loading
              ? <ActivityIndicator color="#fff" />
              : (
                <>
                  <Ionicons name="checkmark-circle" size={20} color="#fff" />
                  <Text style={styles.submitText}>{isOffline ? 'Save Offline' : 'Log Expense'}</Text>
                </>
              )
            }
          </TouchableOpacity>

        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe:           { flex: 1, backgroundColor: '#f6f5f3' },
  scroll:         { padding: 20, paddingBottom: 40 },
  back:           { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 20 },
  backText:       { fontSize: 15, fontFamily: 'outfit-medium', color: '#3e4e3e' },
  title:          { fontSize: 26, fontFamily: 'outfit-bold', color: '#3e4e3e', textAlign: 'center', marginBottom: 24 },
  sectionLabel:   { fontSize: 13, fontFamily: 'outfit-medium', color: '#4e5c46', marginBottom: 10 },
  sectionHeader:  { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  catRow:         { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 24 },
  catBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: '#dde5d0',
    backgroundColor: '#fff',
  },
  catBtnText:     { fontSize: 12, fontFamily: 'outfit-bold', color: '#3e4e3e' },
  addItemBtn:     { flexDirection: 'row', alignItems: 'center', gap: 4 },
  addItemText:    { fontSize: 13, fontFamily: 'outfit-bold', color: '#dc2626' },
  itemRow:        { flexDirection: 'row', gap: 8, marginBottom: 10, alignItems: 'center' },
  itemInput: {
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#dde5d0',
    paddingHorizontal: 12,
    height: 46,
    fontSize: 14,
    fontFamily: 'outfit',
    color: '#3e4e3e',
  },
  removeBtn:      { width: 36, height: 36, borderRadius: 10, backgroundColor: '#fee2e2', alignItems: 'center', justifyContent: 'center' },
  totalBar:       { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#fff', borderRadius: 14, borderLeftWidth: 4, padding: 16, marginVertical: 16, elevation: 1 },
  totalBarLabel:  { fontSize: 15, fontFamily: 'outfit-bold', color: '#3e4e3e' },
  totalBarValue:  { fontSize: 22, fontFamily: 'outfit-bold' },
  notes:          { backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: '#dde5d0', padding: 14, fontSize: 14, fontFamily: 'outfit', color: '#3e4e3e', height: 80, textAlignVertical: 'top', marginBottom: 24 },
  submitBtn:      { borderRadius: 16, height: 54, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, elevation: 3 },
  submitText:     { color: '#fff', fontSize: 17, fontFamily: 'outfit-bold' },
});
