import { NextResponse } from "next/server";
import { DatabaseConfigError } from "./db";
import { RuleError } from "./credits";

export function handleApiError(err: unknown): NextResponse {
  if (err instanceof RuleError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
  if (err instanceof DatabaseConfigError) {
    return NextResponse.json(
      { error: err.message, code: "DB_NOT_CONFIGURED" },
      { status: 503 }
    );
  }
  if (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: string }).code === "23505"
  ) {
    return NextResponse.json(
      { error: "Action blocked: a conflicting record already exists." },
      { status: 409 }
    );
  }
  const message =
    err instanceof Error ? err.message : "Unexpected server error.";
  console.error("[SkillSwap API Error]", err);
  return NextResponse.json({ error: message }, { status: 500 });
}

export async function readJsonBody<T>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    throw new RuleError(400, "Invalid JSON request body.");
  }
}
