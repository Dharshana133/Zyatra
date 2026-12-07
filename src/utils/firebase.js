import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyD4rxJDFLm9ndeR1oep3zAYTXQxYXAKii4",
  authDomain: "zyatra-f35fe.firebaseapp.com",
  projectId: "zyatra-f35fe",
  storageBucket: "zyatra-f35fe.firebasestorage.app",
  messagingSenderId: "1077336339358",
  appId: "1:1077336339358:web:17976c017ba74120161c8f"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);
