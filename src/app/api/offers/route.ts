import { NextResponse } from "next/server";
import { createOffer, getAppState } from "@/lib/credits";
import { handleApiError, readJsonBody } from "@/lib/api-helpers";

export async function POST(req: Request) {
  try {
    const body = await readJsonBody<{
      mentorId?: string;
      title?: string;
      description?: string;
      category?: string;
      level?: string;
      durationMinutes?: number;
      creditCost?: number;
      slotStarts?: string[];
    }>(req);

    const mentorId = String(body.mentorId ?? "");
    const offer = await createOffer({
      mentorId,
      title: String(body.title ?? ""),
      description: String(body.description ?? ""),
      category: String(body.category ?? ""),
      level: String(body.level ?? ""),
      durationMinutes: Number(body.durationMinutes),
      creditCost: Number(body.creditCost),
      slotStarts: Array.isArray(body.slotStarts) ? body.slotStarts : [],
    });
    const state = await getAppState(mentorId);
    return NextResponse.json({ offer, state }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
