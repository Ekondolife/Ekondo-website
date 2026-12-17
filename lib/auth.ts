import { createUserWithEmailAndPassword, signInWithEmailAndPassword, updateProfile } from "firebase/auth";
import { auth } from "@/lib/firebaseClient";
import { doc, setDoc, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebaseClient";

export async function registerUser(email: string, password: string, fullName: string, phone?: string) {
  const credential = await createUserWithEmailAndPassword(auth, email, password);
  await updateProfile(credential.user, { displayName: fullName });
  await setDoc(doc(db, "users", credential.user.uid), {
    uid: credential.user.uid, email: credential.user.email, fullName, phone: phone || "", createdAt: serverTimestamp(),
  }, { merge: true });
  return credential.user;
}

export async function loginUser(email: string, password: string) {
  return signInWithEmailAndPassword(auth, email, password);
}
