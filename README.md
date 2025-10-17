## How to Build a Shortened URL Service from Scratch Using Docker and Next.js with TypeScript

This proof-of-concept pairs a Dockerised Redis instance with a Next.js (App Router) front-end to create branded short links. Follow the steps below to recreate the experience locally and understand the pieces that power the app UI.

## 1. Prerequisites

- Docker Desktop
- Node.js 18+
- Redis client tools (optional, for debugging)

With Docker running, start a Redis container:

```bash
docker build -t kv-store .
docker run -d -p 6379:6379 --name url-redis kv-store
```

## 2. Install dependencies and run the dev server

```bash
npm install
npm run dev
```

Visit `http://localhost:3000` to use the shortener UI.

---

## Backend: API route for shortening URLs

The API lives in the App Router under `src/app/api/shorten/route.ts`:

```ts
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
```

### Highlights

- Input validation rejects non-HTTP(S) URLs and malformed JSON requests.
- `createCode` produces a six-character slug and retries if a collision is detected.
- The response includes both the slug and a fully qualified short URL.
- Redis connections are handled through a shared helper (`src/lib/redis.ts`) to avoid re-connecting on every request while still working in edge/dev environments.

---

## Backend: Dynamic redirect route

When someone visits a generated slug the edge route in `src/app/[code]/route.ts` performs the lookup and redirect:

```ts
import { type NextRequest, NextResponse } from "next/server";

import { getRedisClient } from "@/lib/redis";

interface RouteParams {
  code: string;
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<RouteParams> },
) {
  const { code } = await params;
  const redis = await getRedisClient();
  const destination = await redis.get(code);

  if (!destination) {
    return NextResponse.json(
      { error: "Short URL not found." },
      { status: 404 },
    );
  }

  return NextResponse.redirect(destination, { status: 307 });
}
```

### Highlights

- Awaiting `params` satisfies the App Router’s streaming requirements.
- A 307 response preserves the HTTP method and avoids aggressive caching.
- Missing slugs return a JSON 404, which you can adapt to a custom error page later.

---

## Frontend: App Router page and UX

`src/app/page.tsx` is a client component that drives the UI. It mirrors the article’s guidance but leverages React 19 features and App Router conventions:

```tsx
"use client";

import { useState, type FormEvent } from "react";

import styles from "./page.module.css";

// content arrays omitted for brevity

export default function Home() {
  const [longUrl, setLongUrl] = useState("");
  const [shortUrl, setShortUrl] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [copyFeedback, setCopyFeedback] = useState("");

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSubmitting(true);
    setError("");
    setShortUrl(null);
    setCopyFeedback("");

    try {
      const response = await fetch("/api/shorten", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: longUrl }),
      });

      const data: unknown = await response.json();

      if (!response.ok) {
        const message =
          (data as { error?: string })?.error ??
          "We could not shorten that URL. Please try again.";
        throw new Error(message);
      }

      const nextShortUrl = (data as { shortUrl?: string })?.shortUrl;
      if (!nextShortUrl) {
        throw new Error("Unexpected response from the server.");
      }

      setShortUrl(nextShortUrl);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "We could not shorten that URL. Please try again.";
      setError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopy = async () => {
    if (!shortUrl) {
      return;
    }

    if (typeof navigator === "undefined" || !navigator.clipboard) {
      setCopyFeedback("Copy is unavailable in this browser.");
      return;
    }

    try {
      await navigator.clipboard.writeText(shortUrl);
      setCopyFeedback("Copied to clipboard!");
    } catch {
      setCopyFeedback("Copy failed—try manually selecting the link.");
    }

    setTimeout(() => setCopyFeedback(""), 2200);
  };

  return (
    <main className={styles.page}>
      {/* Form, results, and educational sections */}
    </main>
  );
}
```

The component handles optimistic UI updates, clipboard interactions, and contextual messaging (benefits, scenarios, build steps) to mirror the narrative from the article while running entirely on the App Router stack.

---

## Next steps

- Add click tracking by incrementing counters in Redis whenever a redirect occurs.
- Integrate authentication or rate limiting before exposing the API publicly.
- Configure `REDIS_URL` for production and swap in a managed Redis service.
- Replace the Google-hosted Geist font with a locally hosted option if network egress is restricted during builds.
