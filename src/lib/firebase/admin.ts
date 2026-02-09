import { initializeApp, getApps, cert, type ServiceAccount, type App } from "firebase-admin/app";
import { getAuth, type Auth } from "firebase-admin/auth";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { getStorage, type Storage } from "firebase-admin/storage";
import { type Bucket } from "@google-cloud/storage";

import { readFileSync, existsSync } from "fs";
import { join } from "path";

// Initialize Firebase Admin only once
function initAdmin(): App | null {
    // Skip intensive initialization during build phase to avoid ENOENT failures
    // in Next.js data collection/pre-rendering.
    if (process.env.NEXT_PHASE === "phase-production-build") {
        return null;
    }

    if (getApps().length === 0) {
        let serviceAccount;
        try {
            // Try absolute path in container or relative in development
            const saPath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH ||
                join(process.cwd(), "agntic-firebase-adminsdk-fbsvc-4629d8254b.json");

            if (existsSync(saPath)) {
                serviceAccount = JSON.parse(readFileSync(saPath, "utf8"));
            } else {
                console.warn(`Firebase service account not found at ${saPath}. Skipping initialization.`);
                return null;
            }
        } catch (error) {
            console.error("Failed to load service account:", error);
            return null;
        }

        return initializeApp({
            credential: cert(serviceAccount as ServiceAccount),
            storageBucket: "agntic.firebasestorage.app",
        });
    }
    return getApps()[0];
}

const app = initAdmin();

// Export admin services safely
export const adminAuth = app ? getAuth(app) : null as unknown as Auth;
export const adminDb = app ? getFirestore(app) : null as unknown as Firestore;
export const adminStorage = app ? getStorage(app) : null as unknown as Storage;
export const adminBucket = adminStorage ? adminStorage.bucket() : null as unknown as Bucket;
