import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyCkFo7PMnAagZ7Ry5eBdUQteWmogZk1O8g",
  authDomain: "missing-center.firebaseapp.com",
  projectId: "missing-center",
  storageBucket: "missing-center.firebasestorage.app",
  messagingSenderId: "714819366873",
  appId: "1:714819366873:web:3940aec043bdbc6e633c8"
};

export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);