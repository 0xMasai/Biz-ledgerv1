import AsyncStorage from '@react-native-async-storage/async-storage';

export type PaymentMethod = 'cash' | 'mobile_money' | 'pending';

export type SalePayload = {
  clientName: string;
  operatorName: string;
  location: string;
  clientContact: string;
  quantity: string;
  unitPrice: string;
  amountPaid: string;
  outstandingBalance: string;
  paymentStatus: string;
  paymentMethod: PaymentMethod;
  timestamp: string;
  expenses?: string;
  userId: string;
  email: string;
};

export type ProductionPayload = {
  batchId: string;
  quantityProduced: number;
  unit: 'litres' | 'bottles';
  operatorName: string;
  date: string;
  notes?: string;
  userId: string;
};

export type ExpenseItem = { name: string; amount: number };

export type ExpensePayload = {
  category: 'Packaging' | 'Ingredients' | 'Transport' | 'Labour' | 'Other';
  items: ExpenseItem[];
  totalAmount: number;
  date: string;
  notes?: string;
  userId: string;
};

const KEYS = {
  sales: 'offline_sales',
  productions: 'offline_productions',
  expenses: 'offline_expenses',
};

async function enqueue<T>(key: string, item: T) {
  try {
    const raw = await AsyncStorage.getItem(key);
    const queue: T[] = raw ? JSON.parse(raw) : [];
    queue.push(item);
    await AsyncStorage.setItem(key, JSON.stringify(queue));
  } catch (e) {
    console.error('enqueue error:', e);
  }
}

async function dequeue<T>(key: string): Promise<T[]> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

async function clearKey(key: string) {
  await AsyncStorage.removeItem(key);
}

export const OfflineQueue = {
  enqueueSale: (p: SalePayload) => enqueue(KEYS.sales, p),
  getSales: () => dequeue<SalePayload>(KEYS.sales),
  clearSales: () => clearKey(KEYS.sales),

  enqueueProduction: (p: ProductionPayload) => enqueue(KEYS.productions, p),
  getProductions: () => dequeue<ProductionPayload>(KEYS.productions),
  clearProductions: () => clearKey(KEYS.productions),

  enqueueExpense: (p: ExpensePayload) => enqueue(KEYS.expenses, p),
  getExpenses: () => dequeue<ExpensePayload>(KEYS.expenses),
  clearExpenses: () => clearKey(KEYS.expenses),
};
