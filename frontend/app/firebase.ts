import { initializeApp } from "firebase/app"
import { getAuth, GoogleAuthProvider } from "firebase/auth"
import { getFirestore } from "firebase/firestore"

// All values are injected at build time from .env — missing keys will cause
// Firebase to throw with a cryptic error, so ensure .env is populated.
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
}

// Single Firebase app instance shared across the module.
const app = initializeApp(firebaseConfig)

// auth — used for sign-in, sign-out, and listening to auth state changes.
export const auth = getAuth(app)

// googleProvider — pre-configured OAuth provider passed to signInWithPopup/Redirect.
export const googleProvider = new GoogleAuthProvider()

// db — Firestore client for reading and writing game/user data.
export const db = getFirestore(app)