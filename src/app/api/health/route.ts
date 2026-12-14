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
    const response = handleApiError(err);
    if (response.status === 503) {
      return NextResponse.json(
        {
          ok: false,
          code: "DB_NOT_CONFIGURED",
          error:
            "DATABASE_URL is not configured. Add your Neon PostgreSQL connection string in Vercel Environment Variables and Redeploy.",
          envPresent: {
            DATABASE_URL: Boolean(process.env.DATABASE_URL?.trim()),
            POSTGRES_URL: Boolean(process.env.POSTGRES_URL?.trim()),
            NEON_DATABASE_URL: Boolean(process.env.NEON_DATABASE_URL?.trim()),
          },
        },
        { status: 503 }
      );
    }
    return response;
  }
}
