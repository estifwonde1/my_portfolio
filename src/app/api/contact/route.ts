import { NextResponse } from "next/server";

interface ContactPayload {
  name?: unknown;
  email?: unknown;
  message?: unknown;
  website?: unknown; // honeypot
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 5;
const RATE_MAX_BUCKETS = 2_000;
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(key: string): boolean {
  const now = Date.now();
  if (rateBuckets.size >= RATE_MAX_BUCKETS) {
    for (const [bucketKey, bucket] of rateBuckets) {
      if (now > bucket.resetAt) {
        rateBuckets.delete(bucketKey);
      }
    }
    if (rateBuckets.size >= RATE_MAX_BUCKETS) {
      const oldestKey = rateBuckets.keys().next().value;
      if (oldestKey !== undefined) {
        rateBuckets.delete(oldestKey);
      }
    }
  }
  const entry = rateBuckets.get(key);
  if (!entry || now > entry.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (entry.count >= RATE_MAX_REQUESTS) {
    return false;
  }
  entry.count += 1;
  return true;
}

export async function POST(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for");
  const realIp = request.headers.get("x-real-ip");
  const clientIp =
    forwarded?.split(",")[0]?.trim() || realIp?.trim() || "local";

  if (!checkRateLimit(clientIp)) {
    return NextResponse.json(
      {
        status: 429,
        ok: false,
        error: "RATE_LIMITED",
        message: "Too many messages sent. Please wait a minute and try again.",
      },
      { status: 429 }
    );
  }

  let body: ContactPayload;
  try {
    body = (await request.json()) as ContactPayload;
  } catch {
    return NextResponse.json(
      {
        status: 400,
        ok: false,
        error: "INVALID_JSON",
        message: "Request body must be valid JSON.",
      },
      { status: 400 }
    );
  }

  // Silently accept honeypot triggers so bots don't retry
  if (typeof body.website === "string" && body.website.trim().length > 0) {
    return NextResponse.json({
      status: 200,
      ok: true,
      beacon: "SIGNAL_RECEIVED",
      message: "Message received.",
    });
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim() : "";
  const message = typeof body.message === "string" ? body.message.trim() : "";

  if (!name || !email || !message) {
    return NextResponse.json(
      {
        status: 400,
        ok: false,
        error: "VALIDATION_FAILED",
        message: "sender_name, reply_to, and payload are required.",
      },
      { status: 400 }
    );
  }

  if (name.length > 120 || email.length > 200 || message.length > 4000) {
    return NextResponse.json(
      {
        status: 400,
        ok: false,
        error: "PAYLOAD_TOO_LARGE",
        message: "One or more fields exceed the allowed length.",
      },
      { status: 400 }
    );
  }

  if (!EMAIL_RE.test(email)) {
    return NextResponse.json(
      {
        status: 400,
        ok: false,
        error: "INVALID_EMAIL",
        message: "Please provide a valid reply_to email address.",
      },
      { status: 400 }
    );
  }

  const resendApiKey = process.env.RESEND_API_KEY;
  const contactToEmail = process.env.CONTACT_TO_EMAIL;
  const contactFromEmail =
    process.env.CONTACT_FROM_EMAIL || "Portfolio <onboarding@resend.dev>";

  const safeSubjectName = name.replace(/[\r\n]+/g, " ");

  if (resendApiKey && contactToEmail) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          "Content-Type": "application/json",
        },
        signal: AbortSignal.timeout(10_000),
        body: JSON.stringify({
          from: contactFromEmail,
          to: [contactToEmail],
          reply_to: email,
          subject: `[Portfolio Signal] New message from ${safeSubjectName}`,
          text: `From: ${name} <${email}>\n\n${message}`,
        }),
      });

      if (!res.ok) {
        const errText = await res.text().catch(() => "");
        console.error("[/api/contact] Resend error:", res.status, errText);
        return NextResponse.json(
          {
            status: 502,
            ok: false,
            error: "UPSTREAM_DELIVERY_FAILED",
            message:
              "Mail transport returned an error. Please try emailing directly.",
          },
          { status: 502 }
        );
      }

      return NextResponse.json({
        status: 200,
        ok: true,
        beacon: "SIGNAL_DELIVERED",
        message: `Signal delivered for ${name}. Expect a reply soon.`,
      });
    } catch (err) {
      console.error("[/api/contact] Network error:", err);
      return NextResponse.json(
        {
          status: 502,
          ok: false,
          error: "TRANSPORT_ERROR",
          message:
            "Could not reach mail service. Please try emailing directly.",
        },
        { status: 502 }
      );
    }
  }

  // Fallback when mail provider env vars are not yet configured
  console.info("[/api/contact] Captured message (no RESEND_API_KEY set):", {
    name,
    email,
    length: message.length,
  });

  return NextResponse.json(
    {
      status: 202,
      ok: true,
      beacon: "SIGNAL_ACCEPTED",
      message: `Signal received for ${name}.`,
    },
    { status: 202 }
  );
}
