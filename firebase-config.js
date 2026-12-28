/* sonoro-firebase-v1 — Sonoro cloud login (Firebase project-sonoro, free Spark plan).
   Web config is public by design; security comes from Auth + Firestore rules.
   Still required in Firebase console before sign-in works:
   1. Authentication > Get started > enable Email/Password + Google
   2. Firestore Database > Create (production mode)
   3. Firestore Rules (own doc only, both apps):
      rules_version = '2';
      service cloud.firestore {
        match /databases/{database}/documents {
          match /speakup/{uid} {
            allow read, write: if request.auth != null && request.auth.uid == uid;
          }
          match /sonoro-es/{uid} {
            allow read, write: if request.auth != null && request.auth.uid == uid;
          }
        }
      }
   4. Authentication > Settings > Authorized domains: sichengformuse.github.io
   Until then local profiles + sync-code export/import keep working. */
window.SONORO_FIREBASE_CONFIG = {
  apiKey: "AIzaSyAcJbulZDaScLYxGPACc0vXdFZZrAnyimo",
  authDomain: "project-sonoro.firebaseapp.com",
  projectId: "project-sonoro",
  storageBucket: "project-sonoro.firebasestorage.app",
  messagingSenderId: "336694173845",
  appId: "1:336694173845:web:0a2b107f47f4ab252dbb9c"
};
