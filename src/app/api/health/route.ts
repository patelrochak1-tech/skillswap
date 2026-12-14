import { connection, NextResponse } from "next/server";
import { dbQuery } from "@/lib/db";
import { handleApiError } from "@/lib/api-helpers";

export async function GET() {
  await connection();
  try {
    const res = await dbQuery<{ now: string }>(`SELECT NOW()::text AS now`);
    return NextResponse.json({
      ok: true,
      database: "connected",
      serverTime: res.rows[0]?.now ?? new Date().toISOString(),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
