import { connection, NextResponse } from "next/server";
import { getAppState } from "@/lib/credits";
import { handleApiError } from "@/lib/api-helpers";

export async function GET(req: Request) {
  await connection();
  try {
    const { searchParams } = new URL(req.url);
    const memberId = searchParams.get("memberId") ?? undefined;
    const state = await getAppState(memberId);
    return NextResponse.json(state);
  } catch (err) {
    return handleApiError(err);
  }
}
