import { NextResponse } from "next/server";
import { cancelBooking, getAppState } from "@/lib/credits";
import { handleApiError, readJsonBody } from "@/lib/api-helpers";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await readJsonBody<{ memberId?: string }>(req);
    const memberId = String(body.memberId ?? "");
    const cancellation = await cancelBooking({
      memberId,
      bookingId: id,
    });
    const state = await getAppState(memberId);
    return NextResponse.json({ cancellation, state });
  } catch (err) {
    return handleApiError(err);
  }
}
