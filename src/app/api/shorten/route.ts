import { NextResponse, type NextRequest } from "next/server";

import { getRedisClient } from "@/lib/redis";

const CODE_LENGTH = 6;
const CODE_CHARSET = "abcdefghijklmnopqrstuvwxyz0123456789";

const MAX_ATTEMPTS = 5;

function createCode() {
  let result = "";
  for (let i = 0; i < CODE_LENGTH; i += 1) {
    const index = Math.floor(Math.random() * CODE_CHARSET.length);
    result += CODE_CHARSET[index];
  }
  return result;
}

function normalizeUrl(url: string) {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export async function POST(request: NextRequest) {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Request body must be valid JSON." },
      { status: 400 },
    );
  }

  const url = (payload as { url?: unknown })?.url;
  if (typeof url !== "string" || url.trim().length === 0) {
    return NextResponse.json(
      { error: "A URL string is required in the `url` field." },
      { status: 400 },
    );
  }

  const normalized = normalizeUrl(url.trim());
  if (!normalized) {
    return NextResponse.json(
      { error: "Only absolute HTTP(S) URLs are supported." },
      { status: 400 },
    );
  }

  const redis = await getRedisClient();

  let shortCode = "";
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    shortCode = createCode();
    const existing = await redis.get(shortCode);
    if (!existing) {
      break;
    }

    if (attempt === MAX_ATTEMPTS - 1) {
      return NextResponse.json(
        { error: "We could not allocate a short code. Try again." },
        { status: 503 },
      );
    }
  }

  await redis.set(shortCode, normalized);

  const shortUrl = `${request.nextUrl.origin}/${shortCode}`;

  return NextResponse.json({ shortUrl, code: shortCode });
}

