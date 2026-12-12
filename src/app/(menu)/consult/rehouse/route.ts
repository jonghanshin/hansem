import { readFile } from "node:fs/promises";
import path from "node:path";

import { getSession } from "@/lib/auth";
import { canUseConsult } from "@/lib/data-scope";

// 한샘리하우스 RD 올인원 상담 화면 (원본: doc/html/나비_고객상담.html → templates/rehouse-consult.html).
// 하나로 묶인 HTML 파일을 그대로 내려준다. 고객상담 권한이 있는 사용자만 볼 수 있다.

const FILE = path.join(process.cwd(), "templates", "rehouse-consult.html");

export async function GET() {
  const session = await getSession();
  if (!canUseConsult(session)) {
    return new Response("고객상담을 사용할 권한이 없습니다", {
      status: 403,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }
  const html = await readFile(FILE);
  return new Response(html, {
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store" },
  });
}
