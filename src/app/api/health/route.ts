import { NextResponse } from "next/server"

import { db } from "@/lib/db"

/**
 * سلامت سیستم — بررسی واقعی اتصال دیتابیس با یک کوئری زنده.
 */
export async function GET() {
  const timestamp = new Date().toISOString()

  try {
    await db.$queryRaw`SELECT 1`
    return NextResponse.json({
      status: "ok",
      database: "connected",
      timestamp,
    })
  } catch {
    return NextResponse.json(
      {
        status: "degraded",
        database: "disconnected",
        timestamp,
      },
      { status: 503 },
    )
  }
}
