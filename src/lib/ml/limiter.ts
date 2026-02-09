import { adminDb } from "../firebase/admin";
import { createHash } from "crypto";
import { NextRequest } from "next/server";

// ============================================
// Constants
// ============================================

const LIMITS = {
    ANALYSIS_PER_MINUTE: 5,
    TOTAL_DAILY: 100,
};

// ============================================
// Types
// ============================================

interface UsageRecord {
    minuteCount: number;
    dailyCount: number;
    lastMinuteReset: number;
    lastDailyReset: number;
}

// ============================================
// Rate Limiter
// ============================================

/**
 * Check and increment rate limit for the given request
 * Uses Firestore for persistence across Cloud Run instances
 */
export async function checkRateLimit(request: NextRequest): Promise<{
    success: boolean;
    error?: string;
    remaining?: number;
}> {
    // Fail open during build phase or if DB is not initialized
    if (!adminDb || process.env.NEXT_PHASE === "phase-production-build") {
        return { success: true };
    }

    // 1. Get identifier (hashed IP)
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || "127.0.0.1";
    const id = createHash("sha256").update(ip).digest("hex");

    const docRef = adminDb.collection("api_usage").doc(id);
    const now = Date.now();
    const oneMinuteAgo = now - 60000;
    const oneDayAgo = now - 86400000;

    try {
        const result = await adminDb.runTransaction(async (transaction) => {
            const doc = await transaction.get(docRef);
            let usage: UsageRecord;

            if (!doc.exists) {
                usage = {
                    minuteCount: 1,
                    dailyCount: 1,
                    lastMinuteReset: now,
                    lastDailyReset: now
                };
            } else {
                const data = doc.data() as UsageRecord;

                // Reset minute counter if needed
                const isNewMinute = data.lastMinuteReset < oneMinuteAgo;
                const mCount = isNewMinute ? 1 : data.minuteCount + 1;

                // Reset daily counter if needed
                const isNewDay = data.lastDailyReset < oneDayAgo;
                const dCount = isNewDay ? 1 : data.dailyCount + 1;

                // Check limits
                if (mCount > LIMITS.ANALYSIS_PER_MINUTE) {
                    return { success: false, error: "Too many requests. Please try again in a minute." };
                }
                if (dCount > LIMITS.TOTAL_DAILY) {
                    return { success: false, error: "Daily limit reached. Come back tomorrow!" };
                }

                usage = {
                    minuteCount: mCount,
                    dailyCount: dCount,
                    lastMinuteReset: isNewMinute ? now : data.lastMinuteReset,
                    lastDailyReset: isNewDay ? now : data.lastDailyReset
                };
            }

            transaction.set(docRef, usage);
            return { success: true, remaining: LIMITS.ANALYSIS_PER_MINUTE - usage.minuteCount };
        });

        return result;
    } catch (error) {
        console.error("Rate limit error:", error);
        // Fail open in case of DB error during hackathon to avoid blocking users
        return { success: true };
    }
}
