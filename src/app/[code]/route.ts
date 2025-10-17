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
