import { NextResponse } from "next/server";
import { readContentFile } from "@/lib/ai/prompts";

// Serves the product owner's content files at runtime. Read-only; fixed allow-list of folders.
const FILES: Record<string, { dir: string[]; ext: string; json: boolean; names: RegExp }> = {
  module: { dir: ["modules"], ext: ".json", json: true, names: /^(planning|responsible_ai)$/ },
  template: { dir: ["templates"], ext: ".md", json: false, names: /^(policy|staff_guidance|leadership_summary)$/ },
  eval_input: { dir: ["evals", "acts-1-1-11"], ext: "input.json", json: true, names: /^acts-1-1-11$/ },
};

export async function GET(_req: Request, ctx: { params: Promise<{ type: string; name: string }> }) {
  const { type, name } = await ctx.params;
  const spec = FILES[type];
  if (!spec || !spec.names.test(name)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const file = type === "eval_input" ? "input.json" : name + spec.ext;
  const text = readContentFile(...spec.dir, file);
  return spec.json ? NextResponse.json(JSON.parse(text)) : new NextResponse(text, { headers: { "content-type": "text/markdown; charset=utf-8" } });
}
