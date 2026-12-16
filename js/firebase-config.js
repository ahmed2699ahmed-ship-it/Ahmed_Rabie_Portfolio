/**
 * Firebase v10 Modular Configuration (Hosting + Cloud Firestore + Authentication)
 * Connected to live Firebase project: ahmed-rabie-portfolio-2026
 */
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js';
import { getFirestore } from 'https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js';
import { getAuth, GoogleAuthProvider } from 'https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js';

export const ADMIN_OWNER_EMAIL = 'ahmed2699ahmed@gmail.com';

export const firebaseConfig = {
  apiKey: 'AIzaSyBYrbze1e3FOgjLHJ064SSS2yH-JL2a6tE',
  authDomain: 'ahmed-rabie-portfolio-2026.firebaseapp.com',
  projectId: 'ahmed-rabie-portfolio-2026',
  storageBucket: 'ahmed-rabie-portfolio-2026.firebasestorage.app',
  messagingSenderId: '767048587816',
  appId: '1:767048587816:web:ddaf480666494eeedbb31d',
};

export const isFirebaseConfigured =
  Boolean(firebaseConfig.apiKey) &&
  !firebaseConfig.apiKey.startsWith('YOUR_') &&
  Boolean(firebaseConfig.projectId);

let app = null;
let db = null;
let auth = null;
let googleProvider = null;

if (isFirebaseConfigured) {
  try {
    app = initializeApp(firebaseConfig);
    db = getFirestore(app);
    auth = getAuth(app);
    googleProvider = new GoogleAuthProvider();
    googleProvider.setCustomParameters({ prompt: 'select_account' });
  } catch (err) {
    console.warn('[Firebase] Initialization warning:', err);
  }
}

export { app, db, auth, googleProvider };
