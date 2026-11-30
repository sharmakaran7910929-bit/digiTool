
import { NextResponse } from "next/server";
import { captureActivity } from "../../../lib/captureActivity";

export async function POST(request) {
  try {
    const { page, referrer } = await request.json();

    if (
      typeof page !== "string" ||
      !page.startsWith("/") ||
      page.length > 500
    ) {
      return NextResponse.json(
        { success: false },
        { status: 400 }
      );
    }

    const headers = request.headers;

    const ip =
      headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      "Unknown";

    const country =
      headers.get("x-vercel-ip-country") || "Unknown";

    const userAgent = headers.get("user-agent") || "";

    const browser = /Edg/i.test(userAgent)
      ? "Edge"
      : /Chrome/i.test(userAgent)
      ? "Chrome"
      : /Firefox/i.test(userAgent)
      ? "Firefox"
      : /Safari/i.test(userAgent)
      ? "Safari"
      : "Unknown";

    const os = /Windows/i.test(userAgent)
      ? "Windows"
      : /Android/i.test(userAgent)
      ? "Android"
      : /iPhone|iPad/i.test(userAgent)
      ? "iOS"
      : /Macintosh/i.test(userAgent)
      ? "macOS"
      : /Linux/i.test(userAgent)
      ? "Linux"
      : "Unknown";

    await captureActivity({
      tool: "DigiTool Website",
      event: "page_visit",
      page,
      referrer:
        typeof referrer === "string"
          ? referrer.slice(0, 1000)
          : "Direct",
      country,
      ip,
      browser,
      os,
      status: "success",
    });

    return NextResponse.json({ success: true });

  } catch (error) {
    console.error("Page visit API failed:", error);

    return NextResponse.json(
      { success: false },
      { status: 500 }
    );
  }
}
