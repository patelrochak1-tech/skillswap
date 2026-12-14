import { NextResponse } from "next/server";
import { getAppState, resetDemoData } from "@/lib/credits";
import { handleApiError, readJsonBody } from "@/lib/api-helpers";

export async function POST(req: Request) {
  try {
    let memberId: string | undefined;
    try {
      const body = await readJsonBody<{ memberId?: string }>(req);
      memberId = body.memberId;
    } catch {
      memberId = undefined;
    }
    await resetDemoData();
    const state = await getAppState(memberId);
    return NextResponse.json({ reset: true, state });
  } catch (err) {
    return handleApiError(err);
  }
}
