"use server";

import { refresh } from "next/cache";

import { authorizeAction, getSession } from "@/lib/auth";
import { isSuperAdmin } from "@/lib/data-scope";
import { saveExpectedPayout } from "@/lib/expected-payouts";
import { MONEY_GROUPS } from "@/lib/site-money";
import type { ActionResult } from "@/lib/sites";

/** 대시보드 출금예정금액 수정 (대시보드와 같은 권한: 슈퍼관리자만). amount가 null이면 기본 계산으로 되돌린다 */
export async function saveExpectedPayoutAction(siteId: number, group: string, amount: number | null): Promise<ActionResult<null>> {
  const auth = await authorizeAction();
  if (!auth.ok) return auth;
  if (!isSuperAdmin(await getSession())) return { ok: false, error: "권한이 없습니다" };
  if (!Number.isSafeInteger(siteId) || siteId <= 0 || !MONEY_GROUPS.some((g) => g.label === group)) {
    return { ok: false, error: "잘못된 현장 또는 구분입니다" };
  }
  if (amount !== null && !Number.isSafeInteger(amount)) return { ok: false, error: "금액이 올바르지 않습니다" };
  try {
    await saveExpectedPayout(siteId, group, amount, auth.name);
    refresh();
    return { ok: true, data: null };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}
