import { NextRequest, NextResponse } from "next/server";
export const dynamic = "force-dynamic";
import { checkRateLimit } from "@/lib/ml/limiter";

export async function OPTIONS() {
    return new NextResponse(null, {
        status: 204,
        headers: {
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Methods": "GET, OPTIONS",
            "Access-Control-Allow-Headers": "Content-Type, Authorization",
            "Access-Control-Max-Age": "86400",
        },
    });
}

export async function GET(req: NextRequest) {
    // 1. Rate Limiting Check
    const { success, error } = await checkRateLimit(req);
    if (!success) {
        return NextResponse.json({ error }, { status: 429 });
    }

    const { searchParams } = new URL(req.url);
    const url = searchParams.get("url");

    if (!url) {
        return NextResponse.json({ error: "Missing URL" }, { status: 400 });
    }

    try {
        console.log(`[PROXY] Fetching: ${url}`);
        const response = await fetch(url, {
            headers: {
                "Accept": "*/*",
            }
        });

        if (!response.ok) {
            throw new Error(`Cloud Storage error: ${response.status} ${response.statusText}`);
        }

        // Forward the response stream directly to bypass JSON size/memory limits
        const headers = new Headers();
        headers.set("Content-Type", response.headers.get("Content-Type") || "application/json");
        headers.set("Access-Control-Allow-Origin", "*");
        headers.set("Access-Control-Allow-Methods", "GET, OPTIONS");
        headers.set("Cache-Control", "public, max-age=3600");

        return new Response(response.body, {
            status: 200,
            headers,
        });
    } catch (error) {
        console.error("Model Proxy Error:", error);
        return NextResponse.json(
            { error: error instanceof Error ? error.message : "Internal Proxy Error" },
            {
                status: 500,
                headers: { "Access-Control-Allow-Origin": "*" }
            }
        );
    }
}
