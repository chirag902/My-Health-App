
"use client";

// Use the shared Firebase initializer to prevent duplicate configuration
// and keep initialization consistent across the application.
import { initializeFirebase } from "@/firebase/config";

// Reuse the shared Firebase app, Auth, and Firestore instances.
const firebase = initializeFirebase();

// Preserve the existing exports for compatibility with current consumers.
export const app = firebase.app;
export const auth = firebase.auth;
export const db = firebase.firestore;
