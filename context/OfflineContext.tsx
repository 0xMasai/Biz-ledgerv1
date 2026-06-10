import NetInfo from '@react-native-community/netinfo';
import auth from '@react-native-firebase/auth';
import firestore from '@react-native-firebase/firestore';
import axios from 'axios';
import React, {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { Alert } from 'react-native';
import {
  ExpensePayload,
  OfflineQueue,
  ProductionPayload,
  SalePayload,
} from '../utils/offlineQueue';

const SMS_URL = 'https://kombucha-app-backend.vercel.app/send-sms';

// ─── Firestore helpers ────────────────────────────────────────────────────────

async function persistSale(sale: SalePayload) {
  await firestore().collection('transactions').add({
    ...sale,
    timestamp: firestore.FieldValue.serverTimestamp(),
  });
  await firestore()
    .collection('users')
    .doc(sale.userId)
    .collection('notifications')
    .add({
      message: `Sale · ${sale.clientName} · UGX ${Number(sale.amountPaid).toLocaleString()} (${sale.paymentMethod.replace('_', ' ')})`,
      timestamp: firestore.FieldValue.serverTimestamp(),
      read: false,
    });
  try {
    await axios.post(SMS_URL, {
      phoneNumber: sale.clientContact,
      amount: sale.amountPaid,
      balance: sale.outstandingBalance,
      operator: sale.operatorName,
      date: new Date().toLocaleString(),
    });
  } catch (e) {
    console.warn('SMS failed (non-critical):', (e as any).message);
  }
}

async function persistProduction(prod: ProductionPayload) {
  await firestore().collection('productions').add({
    ...prod,
    timestamp: firestore.FieldValue.serverTimestamp(),
  });
}

async function persistExpense(expense: ExpensePayload) {
  await firestore().collection('expenses').add({
    ...expense,
    timestamp: firestore.FieldValue.serverTimestamp(),
  });
}

// ─── Context ──────────────────────────────────────────────────────────────────

type OfflineContextType = {
  isOffline: boolean;
  saveSale: (data: SalePayload) => Promise<void>;
  saveProduction: (data: ProductionPayload) => Promise<void>;
  saveExpense: (data: ExpensePayload) => Promise<void>;
};

const OfflineContext = createContext<OfflineContextType | undefined>(undefined);

export function OfflineProvider({ children }: { children: ReactNode }) {
  const [isOffline, setIsOffline] = useState(false);
  // prevent concurrent syncs
  const syncing = useRef(false);

  const syncAll = useCallback(async () => {
    if (syncing.current || !auth().currentUser) return;
    syncing.current = true;
    let count = 0;

    try {
      const sales = await OfflineQueue.getSales();
      for (const s of sales) {
        try { await persistSale(s); count++; } catch {}
      }
      if (sales.length) await OfflineQueue.clearSales();

      const prods = await OfflineQueue.getProductions();
      for (const p of prods) {
        try { await persistProduction(p); count++; } catch {}
      }
      if (prods.length) await OfflineQueue.clearProductions();

      const expenses = await OfflineQueue.getExpenses();
      for (const e of expenses) {
        try { await persistExpense(e); count++; } catch {}
      }
      if (expenses.length) await OfflineQueue.clearExpenses();

      if (count > 0) {
        Alert.alert('Back Online', `${count} offline record${count > 1 ? 's' : ''} synced successfully.`);
      }
    } finally {
      syncing.current = false;
    }
  }, []);

  useEffect(() => {
    const unsub = NetInfo.addEventListener((state) => {
      const offline = !state.isConnected;
      setIsOffline(offline);
      if (!offline) syncAll();
    });
    return () => unsub();
  }, [syncAll]);

  // ── Save methods (online → Firestore, offline → queue) ──

  const saveSale = async (data: SalePayload) => {
    const net = await NetInfo.fetch();
    if (net.isConnected) {
      await persistSale(data);
    } else {
      await OfflineQueue.enqueueSale(data);
    }
  };

  const saveProduction = async (data: ProductionPayload) => {
    const net = await NetInfo.fetch();
    if (net.isConnected) {
      await persistProduction(data);
    } else {
      await OfflineQueue.enqueueProduction(data);
    }
  };

  const saveExpense = async (data: ExpensePayload) => {
    const net = await NetInfo.fetch();
    if (net.isConnected) {
      await persistExpense(data);
    } else {
      await OfflineQueue.enqueueExpense(data);
    }
  };

  return (
    <OfflineContext.Provider value={{ isOffline, saveSale, saveProduction, saveExpense }}>
      {children}
    </OfflineContext.Provider>
  );
}

export function useOffline() {
  const ctx = useContext(OfflineContext);
  if (!ctx) throw new Error('useOffline must be used inside OfflineProvider');
  return ctx;
}
