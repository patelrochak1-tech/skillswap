import { NextResponse } from "next/server";
import { getAppState, rateBooking } from "@/lib/credits";
import { handleApiError, readJsonBody } from "@/lib/api-helpers";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await readJsonBody<{ learnerId?: string; rating?: number }>(
      req
    );
    const learnerId = String(body.learnerId ?? "");
    const ratingResult = await rateBooking({
      learnerId,
      bookingId: id,
      rating: Number(body.rating),
    });
    const state = await getAppState(learnerId);
    return NextResponse.json({ ratingResult, state });
  } catch (err) {
    return handleApiError(err);
  }
}
