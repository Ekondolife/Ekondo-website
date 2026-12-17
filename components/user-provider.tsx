"use client";
import React, { createContext, useContext, useEffect, useState } from "react";
import { onAuthStateChanged, signOut as firebaseSignOut } from "firebase/auth";
import { auth } from "@/lib/firebaseClient";

type UserState = {
  uid: string | null;
  email?: string | null;
  displayName?: string | null;
  loading: boolean;
  signOut: () => Promise<void>;
};

const defaultState: UserState = { uid: null, email: null, displayName: null, loading: true, signOut: async () => {} };
const UserContext = createContext<UserState>(defaultState);

export function UserProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserState>(defaultState);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser({
        uid: u?.uid ?? null,
        email: u?.email ?? null,
        displayName: u?.displayName ?? null,
        loading: false,
        signOut: async () => {
          await firebaseSignOut(auth);
        },
      });
    });
    return unsubscribe;
  }, []);

  return <UserContext.Provider value={user}>{children}</UserContext.Provider>;
}

export const useUser = () => useContext(UserContext);
