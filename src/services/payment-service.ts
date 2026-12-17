import { doc, setDoc, updateDoc } from 'firebase/firestore';
import { Linking, Platform } from 'react-native';

import { db } from '@/lib/firebase';
import { DataService } from './data-service';
import { PaymentRecord } from '@/types';

export type UpiAppOption = 'gpay' | 'phonepe' | 'paytm' | 'other';

export const CANTEEN_UPI_ID = 'omkumaringalkar1234@oksbi';
export const CANTEEN_RECEIVER_NAME = 'The Canteen Owner';

// In-memory payment ledger
let paymentRecords: PaymentRecord[] = [];

const sanitizeForFirestore = <T>(value: T): T => {
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => sanitizeForFirestore(item)) as unknown as T;
  }
  if (value && typeof value === 'object' && !(value instanceof Date)) {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(value as Record<string, any>)) {
      if (v !== undefined) {
        out[k] = sanitizeForFirestore(v);
      }
    }
    return out as T;
  }
  return value;
};

const safeSetPaymentDoc = (ref: any, data: any, timeoutMs = 1200) => {
  try {
    const clean = sanitizeForFirestore(data);
    Promise.race([
      setDoc(ref, clean),
      new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), timeoutMs)),
    ]).catch(() => {});
  } catch {}
};

const safeUpdatePaymentDoc = (ref: any, data: any, timeoutMs = 1200) => {
  try {
    const clean = sanitizeForFirestore(data);
    Promise.race([
      updateDoc(ref, clean),
      new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), timeoutMs)),
    ]).catch(() => {});
  } catch {}
};

const UPI_APP_PACKAGES: Record<Exclude<UpiAppOption, 'other'>, { packageName: string; scheme: string }> = {
  gpay: { packageName: 'com.google.android.apps.nbu.paisa.user', scheme: 'tez://upi/pay' },
  phonepe: { packageName: 'com.phonepe.app', scheme: 'phonepe://pay' },
  paytm: { packageName: 'net.one97.paytm', scheme: 'paytmmp://pay' },
};

export function buildDirectUpiUri(params: {
  amount: number;
  orderId: string;
  orderNumber?: string;
  transactionId: string;
}): string {
  const formattedAmount = Math.max(0, Number(params.amount) || 0).toFixed(2);
  const noteText = params.orderNumber
    ? `Order ${params.orderNumber} (${params.orderId})`
    : `Order ${params.orderId}`;

  return (
    `upi://pay?pa=${encodeURIComponent(CANTEEN_UPI_ID)}` +
    `&pn=${encodeURIComponent(CANTEEN_RECEIVER_NAME)}` +
    `&am=${encodeURIComponent(formattedAmount)}` +
    `&cu=INR` +
    `&tn=${encodeURIComponent(noteText)}` +
    `&tr=${encodeURIComponent(params.transactionId)}`
  );
}

export function buildUpiAppLaunchUrl(upiUri: string, upiApp: UpiAppOption): string {
  const query = upiUri.split('?')[1] || '';

  if (Platform.OS === 'web' && typeof navigator !== 'undefined') {
    const isAndroid = /android/i.test(navigator.userAgent || '');
    if (isAndroid && upiApp !== 'other') {
      const pkg = UPI_APP_PACKAGES[upiApp].packageName;
      return `intent://pay?${query}#Intent;scheme=upi;package=${pkg};end`;
    }
    return upiUri;
  }

  if (upiApp !== 'other') {
    if (Platform.OS === 'android') {
      return upiUri;
    }
    return `${UPI_APP_PACKAGES[upiApp].scheme}?${query}`;
  }

  return upiUri;
}

export async function launchDirectUpiIntent(
  upiUri: string,
  upiApp: UpiAppOption
): Promise<{ launched: boolean; error?: string }> {
  const primaryUrl = buildUpiAppLaunchUrl(upiUri, upiApp);

  if (Platform.OS === 'web') {
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      return { launched: false, error: 'No UPI app found. Please use another payment method.' };
    }

    const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
    const isMobile = /android|iphone|ipad|ipod/i.test(ua);

    if (!isMobile) {
      // Desktop browsers generally do not have UPI apps installed
      return {
        launched: false,
        error: 'No UPI app found. Please use another payment method.',
      };
    }

    return new Promise((resolve) => {
      let appOpened = false;
      const markOpened = () => {
        if (document.hidden) {
          appOpened = true;
        }
      };
      const onBlur = () => {
        appOpened = true;
      };

      document.addEventListener('visibilitychange', markOpened);
      window.addEventListener('blur', onBlur);

      try {
        window.location.href = primaryUrl;
      } catch {
        try {
          window.location.href = upiUri;
        } catch {}
      }

      setTimeout(() => {
        document.removeEventListener('visibilitychange', markOpened);
        window.removeEventListener('blur', onBlur);
        if (appOpened) {
          resolve({ launched: true });
        } else {
          resolve({
            launched: false,
            error: 'No UPI app found. Please use another payment method.',
          });
        }
      }, 1500);
    });
  }

  // Native Android / iOS / WebView
  try {
    const canOpenPrimary = await Linking.canOpenURL(primaryUrl).catch(() => false);
    if (canOpenPrimary) {
      await Linking.openURL(primaryUrl);
      return { launched: true };
    }

    if (primaryUrl !== upiUri) {
      const canOpenGeneric = await Linking.canOpenURL(upiUri).catch(() => false);
      if (canOpenGeneric) {
        await Linking.openURL(upiUri);
        return { launched: true };
      }
    }

    // Attempt direct openURL once on Android (some WebViews/Android 11+ omit package queries)
    if (Platform.OS === 'android') {
      try {
        await Linking.openURL(upiUri);
        return { launched: true };
      } catch {
        return {
          launched: false,
          error: 'No UPI app found. Please use another payment method.',
        };
      }
    }

    return {
      launched: false,
      error: 'No UPI app found. Please use another payment method.',
    };
  } catch {
    return {
      launched: false,
      error: 'No UPI app found. Please use another payment method.',
    };
  }
}

export const PaymentService = {
  /**
   * Creates a Direct UPI Intent payment record in PENDING status.
   * Never marks as paid automatically.
   */
  async initiateUpiPayment(params: {
    orderId: string;
    orderNumber?: string;
    collegeId: string;
    studentUid: string;
    amount: number;
  }): Promise<{
    paymentId: string;
    transactionId: string;
    upiUri: string;
    amount: number;
    payeeVpa: string;
    payeeName: string;
  }> {
    const paymentId = `pay_upi_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const transactionId = `TXN${Date.now()}${Math.random().toString(36).substring(2, 6).toUpperCase()}`;

    const upiUri = buildDirectUpiUri({
      amount: params.amount,
      orderId: params.orderId,
      orderNumber: params.orderNumber,
      transactionId,
    });

    const newRecord: PaymentRecord = {
      id: paymentId,
      orderId: params.orderId,
      collegeId: params.collegeId,
      studentUid: params.studentUid,
      amount: params.amount,
      method: 'UPI',
      status: 'pending',
      upiRef: transactionId,
      createdAt: new Date().toISOString(),
    };

    paymentRecords.push(newRecord);
    safeSetPaymentDoc(doc(db, 'payments', paymentId), newRecord);

    return {
      paymentId,
      transactionId,
      upiUri,
      amount: params.amount,
      payeeVpa: CANTEEN_UPI_ID,
      payeeName: CANTEEN_RECEIVER_NAME,
    };
  },

  /**
   * Manual confirmation by student ("I have completed payment")
   */
  async confirmManualUpiPayment(
    orderId: string,
    transactionId?: string
  ): Promise<{ success: boolean; message: string; paymentRecord?: PaymentRecord }> {
    const order = await DataService.getOrderById(orderId);
    if (!order) {
      return { success: false, message: 'Associated order not found.' };
    }

    const now = new Date().toISOString();
    const refId = (transactionId || `UPI${Date.now()}`).trim();

    let record = paymentRecords.find((p) => p.orderId === orderId);
    if (!record) {
      record = {
        id: `pay_${Date.now()}`,
        orderId,
        collegeId: order.collegeId,
        studentUid: order.studentUid,
        amount: order.total,
        method: 'UPI',
        status: 'pending',
        createdAt: now,
      };
      paymentRecords.push(record);
    }

    record.status = 'paid';
    record.upiRef = refId;
    record.verifiedAt = now;

    await DataService.switchOrderPaymentToUpi(orderId, refId);

    safeUpdatePaymentDoc(doc(db, 'payments', record.id), {
      status: 'paid',
      upiRef: record.upiRef,
      verifiedAt: now,
    });

    return {
      success: true,
      message: 'Payment confirmed! Show your pickup OTP at the counter.',
      paymentRecord: record,
    };
  },

  /**
   * Mark UPI payment as failed
   */
  async markUpiPaymentFailed(orderId: string, reason = 'Payment failed or cancelled by user') {
    const record = paymentRecords.find((p) => p.orderId === orderId);
    if (record) {
      record.status = 'failed';
      safeUpdatePaymentDoc(doc(db, 'payments', record.id), { status: 'failed' });
    }
    await DataService.updateOrderPaymentStatus(orderId, 'failed', reason);
  },

  /**
   * Cash on Delivery initialization: Starts with cash_pending.
   */
  async initiateCashPayment(
    orderId: string,
    collegeId: string,
    studentUid: string,
    amount: number
  ): Promise<PaymentRecord> {
    const paymentId = `pay_cash_${Date.now()}`;
    const newRecord: PaymentRecord = {
      id: paymentId,
      orderId,
      collegeId,
      studentUid,
      amount,
      method: 'CASH',
      status: 'cash_pending',
      createdAt: new Date().toISOString(),
    };

    paymentRecords.push(newRecord);
    safeSetPaymentDoc(doc(db, 'payments', paymentId), newRecord);

    return newRecord;
  },

  async getPaymentForOrder(orderId: string): Promise<PaymentRecord | null> {
    return paymentRecords.find((p) => p.orderId === orderId) || null;
  },
};
