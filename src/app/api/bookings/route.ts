import { NextResponse } from "next/server";
import { bookSession, getAppState } from "@/lib/credits";
import { handleApiError, readJsonBody } from "@/lib/api-helpers";

export async function POST(req: Request) {
  try {
    const body = await readJsonBody<{ learnerId?: string; slotId?: string }>(
      req
    );
    const booking = await bookSession({
      learnerId: String(body.learnerId ?? ""),
      slotId: String(body.slotId ?? ""),
    });
    const state = await getAppState(String(body.learnerId ?? ""));
    return NextResponse.json({ booking, state }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
