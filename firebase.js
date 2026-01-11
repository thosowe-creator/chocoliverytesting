// Firebase init + re-exports (CDN ESM)
// Keep all Firebase imports here to avoid missing-import runtime errors.

import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";

import {
  getFirestore,
  collection,
  addDoc,
  getDocs,
  getDoc,
  deleteDoc,
  updateDoc,
  doc,
  setDoc,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";

import {
  getAuth,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  setPersistence,
  browserSessionPersistence,
  signInAnonymously,
} from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";

export const firebaseConfig = {
            apiKey: "AIzaSyB8Nn-SCdjfA_H-8hi_660UsjwTtxc0x8M",
            authDomain: "choco-livery-db.firebaseapp.com",
            projectId: "choco-livery-db",
            storageBucket: "choco-livery-db.firebasestorage.app",
            messagingSenderId: "480683436152",
            appId: "1:480683436152:web:8ca6284e189d6ae5bae58d"
        };

export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);

// Firestore helpers
export {
  collection, addDoc, getDocs, getDoc, deleteDoc, updateDoc, doc, setDoc,
  query, where, orderBy, limit, serverTimestamp
};

// Auth helpers
export {
  signInWithEmailAndPassword, signOut, onAuthStateChanged,
  setPersistence, browserSessionPersistence, signInAnonymously
};
