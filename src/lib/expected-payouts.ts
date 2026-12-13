// 대시보드 출금예정금액: 기본값은 계약금 × 0.85 − 출금으로 계산하고, 직접 고친 값만 출금예정금액 테이블에 저장한다.
import "server-only";

import { getSupabaseAdmin } from "@/lib/supabase-admin";

const TABLE = "출금예정금액";

const isMissingTable = (message: string) => /schema cache|does not exist/i.test(message);

const keyOf = (siteId: number, group: string) => `${siteId}:${group}`;

export type ExpectedPayouts = {
  /** 직접 고친 금액 (고치지 않았으면 null) */
  get: (siteId: number, group: string) => number | null;
  /** 테이블을 아직 만들지 않음 (기본값은 보이지만 수정은 저장할 수 없다) */
  missingTable: boolean;
};

export async function fetchExpectedPayouts(): Promise<ExpectedPayouts> {
  const amounts = new Map<string, number>();
  const get = (siteId: number, group: string) => amounts.get(keyOf(siteId, group)) ?? null;
  const CHUNK = 1000; // PostgREST 한 번 응답 최대 행 수
  for (let from = 0; ; from += CHUNK) {
    const { data, error } = await getSupabaseAdmin()
      .from(TABLE)
      .select("*")
      .order("현장id")
      .order("구분")
      .range(from, from + CHUNK - 1);
    if (error) {
      if (isMissingTable(error.message)) return { get, missingTable: true };
      throw new Error(`출금예정금액 조회 실패: ${error.message}`);
    }
    for (const r of data) amounts.set(keyOf(Number(r.현장id), String(r.구분)), Number(r.금액));
    if (data.length < CHUNK) return { get, missingTable: false };
  }
}

/** amount가 null이면 고친 값을 지워 기본 계산으로 되돌린다 */
export async function saveExpectedPayout(siteId: number, group: string, amount: number | null, editor: string): Promise<void> {
  const table = getSupabaseAdmin().from(TABLE);
  const { error } =
    amount === null
      ? await table.delete().eq("현장id", siteId).eq("구분", group)
      : await table.upsert(
          { 현장id: siteId, 구분: group, 금액: amount, 수정자: editor, 수정일시: new Date().toISOString() },
          { onConflict: "현장id,구분" },
        );
  if (!error) return;
  throw new Error(
    isMissingTable(error.message)
      ? "출금예정금액 테이블이 없습니다. doc/출금예정금액.sql을 Supabase SQL Editor에서 실행해 주세요."
      : error.message,
  );
}
