import { NextRequest, NextResponse } from "next/server";
import { AssessmentRequestSchema } from "@/domain/schema";
import { getChallengeById } from "@/domain/challenge-registry";
import { assessReasoning } from "@/server/ai-evaluator";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function getClientKey(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "anonymous";
  }
  return request.headers.get("x-real-ip") ?? "local";
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    const text = await request.text();
    if (text.length > 16_000) {
      return NextResponse.json(
        { error: "Request payload exceeds size limit." },
        { status: 413 }
      );
    }
    body = JSON.parse(text);
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const parsed = AssessmentRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid assessment request.",
        issues: parsed.error.issues.map((i) => ({
          path: i.path.join("."),
          message: i.message,
        })),
      },
      { status: 400 }
    );
  }

  const challenge = getChallengeById(parsed.data.challengeId);
  if (!challenge) {
    return NextResponse.json(
      { error: "Challenge not found." },
      { status: 404 }
    );
  }

  const fixtureExists = challenge.testFixtures.some(
    (f) => f.id === parsed.data.selectedFixtureId
  );
  if (!fixtureExists) {
    return NextResponse.json(
      { error: "Invalid test fixture identifier." },
      { status: 400 }
    );
  }

  const response = await assessReasoning(
    challenge,
    parsed.data,
    getClientKey(request)
  );

  return NextResponse.json(response, {
    status: 200,
    headers: {
      "Cache-Control": "no-store",
    },
  });
}
