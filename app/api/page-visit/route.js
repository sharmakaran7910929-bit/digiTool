
import { NextResponse } from "next/server";
import { captureActivity } from "../../../lib/captureActivity";
import { supabaseAdmin } from "../../../lib/supabaseAdmin";

export async function POST(request) {
  const headers = request.headers;

  // Request metadata
  const ip =
    headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "Unknown";

  const country = (
    headers.get("x-vercel-ip-country") || "Unknown"
  ).slice(0, 10);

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

  let visitId = null;

  // Safely update the existing visit record
  async function updateVisit(updates) {
    const { error } = await supabaseAdmin
      .from("page_visits")
      .update(updates)
      .eq("id", visitId);

    if (error) {
      throw error;
    }
  }

  try {
    // 1. Parse request
    let payload = {};
    let parseError = null;

    try {
      payload = await request.json();
    } catch {
      parseError = "Invalid JSON request body";
    }

    const { page, referrer } = payload || {};

    const validPage =
      typeof page === "string" &&
      page.startsWith("/") &&
      page.length <= 500;

    const safePage = validPage ? page : null;

    const safeReferrer =
      typeof referrer === "string"
        ? referrer.slice(0, 1000)
        : "Direct";

    // 2. Insert visit into Supabase FIRST
    const initialStatus = parseError || !validPage
      ? "failed"
      : "received";

    const initialError = parseError ||
      (!validPage ? "Invalid page path" : null);

    const { data: visit, error: insertError } =
      await supabaseAdmin
        .from("page_visits")
        .insert({
          page: safePage,
          referrer: safeReferrer,
          country,
          ip,
          browser,
          os,
          user_agent: userAgent,
          status: initialStatus,
          error_message: initialError,
          error_stage: initialError
            ? "validation"
            : null,
          http_status: initialError ? 400 : null,
        })
        .select("id, request_id")
        .single();

    if (insertError) {
      console.error("Supabase visit insert failed:", insertError);

      return NextResponse.json(
        { success: false, error: "Database insert failed" },
        { status: 500 }
      );
    }

    visitId = visit.id;

    // 3. Invalid requests are already recorded
    if (parseError || !validPage) {
      return NextResponse.json(
        {
          success: false,
          requestId: visit.request_id,
        },
        { status: 400 }
      );
    }

    // 4. Execute activity capture
    try {
      await captureActivity({
        tool: "DigiTool Website",
        event: "page_visit",
        page: safePage,
        referrer: safeReferrer,
        country,
        ip,
        browser,
        os,
        status: "success",
      });

      // 5. Mark database record as successful
      await updateVisit({
        status: "success",
        http_status: 200,
        error_message: null,
        error_stage: null,
      });

      return NextResponse.json({
        success: true,
        requestId: visit.request_id,
      });

    } catch (error) {
      console.error("Activity capture failed:", error);

      // 6. Record activity capture failure
      try {
        await updateVisit({
          status: "error",
          error_stage: "captureActivity",
          error_message: String(
            error?.message || error
          ).slice(0, 5000),
          http_status: 500,
        });
      } catch (dbError) {
        console.error(
          "Failed to update visit failure status:",
          dbError
        );
      }

      return NextResponse.json(
        {
          success: false,
          requestId: visit.request_id,
        },
        { status: 500 }
      );
    }

  } catch (error) {
    console.error("Page visit API failed:", error);

    // Record unexpected failures if a row was already created
    if (visitId !== null) {
      try {
        await updateVisit({
          status: "failed",
          error_stage: "api",
          error_message: String(
            error?.message || error
          ).slice(0, 5000),
          http_status: 500,
        });
      } catch (dbError) {
        console.error(
          "Failed to record API error:",
          dbError
        );
      }
    }

    return NextResponse.json(
      { success: false },
      { status: 500 }
    );
  }
}
