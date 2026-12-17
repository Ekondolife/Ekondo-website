import "server-only";
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { createSupabaseServer } from "@/lib/supabaseServer";

function getFirebaseAdminAuth() {
  if (!getApps().length) {
    const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
    if (!raw) throw new Error("FIREBASE_SERVICE_ACCOUNT_JSON is not configured on the server.");
    let credentials: Record<string, string>;
    try { credentials = JSON.parse(raw); }
    catch { throw new Error("FIREBASE_SERVICE_ACCOUNT_JSON must contain valid service account JSON."); }
    initializeApp({ credential: cert(credentials as Parameters<typeof cert>[0]) });
  }
  return getAuth();
}

export async function requireFirebaseAdmin(request: Request) {
  const token = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) throw new Error("Sign in with your Firebase account to continue.");
  const decoded = await getFirebaseAdminAuth().verifyIdToken(token);
  const supabase = createSupabaseServer();
  const { data, error } = await supabase.from("firebase_admin_users").select("firebase_uid").eq("firebase_uid", decoded.uid).maybeSingle();
  if (error) throw new Error(`Could not check the Firebase admin roster (${error.message}). Run the Firebase admin migration.`);
  if (!data) throw new Error("This Firebase account is not authorized to manage events.");
  return decoded;
}
