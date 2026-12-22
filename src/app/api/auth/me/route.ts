import { getOperatorFromRequest } from "@/lib/auth";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const operator = await getOperatorFromRequest(req);
  return NextResponse.json({ operator });
}
