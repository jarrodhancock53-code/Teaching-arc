import { NextResponse } from "next/server";
import { isMockMode } from "@/lib/ai/call";
import { gateEnabled, hourlyLimit } from "@/lib/gate";

export async function GET() {
  return NextResponse.json({ mock: isMockMode(), gate: gateEnabled(), hourlyLimit: hourlyLimit() });
}
