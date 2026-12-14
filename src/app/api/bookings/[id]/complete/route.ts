import { NextResponse } from "next/server";
import { completeBooking, getAppState } from "@/lib/credits";
import { handleApiError, readJsonBody } from "@/lib/api-helpers";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await readJsonBody<{ mentorId?: string }>(req);
    const mentorId = String(body.mentorId ?? "");
    const completion = await completeBooking({
      mentorId,
      bookingId: id,
    });
    const state = await getAppState(mentorId);
    return NextResponse.json({ completion, state });
  } catch (err) {
    return handleApiError(err);
  }
}
