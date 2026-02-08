import { initializeApp, getApps, cert, type ServiceAccount } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";

// Load service account from file
import serviceAccount from "../../../agntic-firebase-adminsdk-fbsvc-4629d8254b.json";

// Initialize Firebase Admin only once
function initAdmin() {
    if (getApps().length === 0) {
        return initializeApp({
            credential: cert(serviceAccount as ServiceAccount),
            storageBucket: "agntic.firebasestorage.app",
        });
    }
    return getApps()[0];
}

const app = initAdmin();

// Export admin services
export const adminAuth = getAuth(app);
export const adminDb = getFirestore(app);
export const adminStorage = getStorage(app);
export const adminBucket = adminStorage.bucket();
