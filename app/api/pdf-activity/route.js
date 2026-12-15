
import { NextResponse } from "next/server";
import { captureActivity } from "../../../lib/captureActivity";

function getBrowserAndOS(userAgent = "") {
  const browser = /Edg/i.test(userAgent)
    ? "Edge"
    : /OPR/i.test(userAgent)
      ? "Opera"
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
      : /iPhone|iPad|iPod/i.test(userAgent)
        ? "iOS"
        : /Macintosh|Mac OS X/i.test(userAgent)
          ? "macOS"
          : /Linux/i.test(userAgent)
            ? "Linux"
            : "Unknown";

  return { browser, os };
}

export async function POST(request) {
  try {
    const body = await request.json();

    if (
      !body ||
      !["tool_completed", "tool_failed"].includes(body.event)
    ) {
      return NextResponse.json(
        { success: false, error: "Invalid activity event." },
        { status: 400 }
      );
    }

    const userAgent = request.headers.get("user-agent") || "";
    const { browser, os } = getBrowserAndOS(userAgent);

    const forwardedFor = request.headers.get("x-forwarded-for");

    const activity = {
      tool: "PDF Tool",
      event: body.event,

      // Server-derived visitor information.
      country:
        request.headers.get("x-vercel-ip-country") || "Unknown",

      ip:
        forwardedFor?.split(",")[0]?.trim() ||
        request.headers.get("x-real-ip") ||
        "Unknown",

      browser,
      os,

      timezone:
        typeof body.timezone === "string"
          ? body.timezone.slice(0, 100)
          : "Unknown",

      localTime:
        typeof body.localTime === "string"
          ? body.localTime.slice(0, 100)
          : "Unknown",

      conversion:
        typeof body.conversion === "string"
          ? body.conversion.slice(0, 100)
          : "Unknown",

      status:
        body.event === "tool_completed"
          ? "success"
          : "failed",

      error_desc:
        body.event === "tool_failed" &&
        typeof body.error_desc === "string"
          ? body.error_desc.slice(0, 500)
          : null,
    };

    const emailSent = await captureActivity(activity);

    if (!emailSent) {
      return NextResponse.json(
        {
          success: false,
          error: "Activity email could not be sent.",
        },
        { status: 502 }
      );
    }

    return NextResponse.json({ success: true });

  } catch (error) {
    console.error("PDF activity API error:", error);

    return NextResponse.json(
      { success: false, error: "Unable to process activity." },
      { status: 500 }
    );
  }
}
