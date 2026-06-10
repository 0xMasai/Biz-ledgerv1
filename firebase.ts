// firebase.ts
import app from '@react-native-firebase/app';
import auth from '@react-native-firebase/auth';
import firestore from '@react-native-firebase/firestore';
import messaging from '@react-native-firebase/messaging';

// Export the default app and service instances
export const firebaseApp = app;        // default initialized app
export const authInstance = auth();     // Auth instance
export const db = firestore();          // Firestore instance
export const messagingInstance = messaging(); // Messaging instance
