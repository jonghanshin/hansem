"use server";

import { refresh } from "next/cache";

import { authorizeAction, getSession } from "@/lib/auth";
import { CLOSING_MAX_BYTES, CLOSING_TABLE, cellsToClosingRows } from "@/lib/closing-amounts";
import { isSuperAdmin } from "@/lib/data-scope";
import { xlsxToCells } from "@/lib/excel-cells";
import { decodeCsv, parseCsv } from "@/lib/settlement-upload";
import type { ActionResult } from "@/lib/sites";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

const messageOf = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** 대시보드와 같은 권한: 슈퍼관리자만 */
async function authorizeClosing(): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await authorizeAction();
  if (!auth.ok) return auth;
  if (!isSuperAdmin(await getSession())) return { ok: false, error: "권한이 없습니다" };
  return { ok: true };
}

async function countRows(): Promise<number> {
  const { count, error } = await getSupabaseAdmin().from(CLOSING_TABLE).select("id", { count: "exact", head: true });
  if (error) throw new Error(error.message);
  return count ?? 0;
}

export async function countClosingAction(): Promise<ActionResult<number>> {
  const check = await authorizeClosing();
  if (!check.ok) return check;
  try {
    return { ok: true, data: await countRows() };
  } catch (e) {
    return { ok: false, error: messageOf(e) };
  }
}

/** 지금 테이블의 가장 큰 id (비어 있으면 null) */
async function maxId(): Promise<number | null> {
  const { data, error } = await getSupabaseAdmin().from(CLOSING_TABLE).select("id").order("id", { ascending: false }).limit(1);
  if (error) throw new Error(error.message);
  return (data?.[0]?.id as number | undefined) ?? null;
}

/**
 * 엑셀(첫 시트)·CSV를 마감금액 테이블에 넣는다 (컬럼명이 테이블과 같은 컬럼만).
 * replace가 켜져 있으면 새 행을 먼저 넣은 뒤 그 전에 있던 행(id ≤ 넣기 전 최대 id)을 지운다 (넣기에 실패하면 기존 데이터는 그대로).
 */
export async function uploadClosingAction(
  formData: FormData,
): Promise<ActionResult<{ inserted: number; skipped: number; deleted: number; total: number; ignoredColumns: string[] }>> {
  const check = await authorizeClosing();
  if (!check.ok) return check;
  const file = formData.get("file");
  const replace = formData.get("replace") === "on";
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: "엑셀 파일을 선택하세요" };
  const name = file.name.toLowerCase();
  const isExcel = name.endsWith(".xlsx");
  if (!isExcel && !name.endsWith(".csv")) {
    return { ok: false, error: ".xlsx 또는 .csv 파일만 올릴 수 있습니다 (.xls는 엑셀에서 .xlsx로 다시 저장해 주세요)" };
  }
  if (file.size > CLOSING_MAX_BYTES) return { ok: false, error: "파일은 10MB까지 올릴 수 있습니다" };

  try {
    const bytes = await file.arrayBuffer();
    const cells = isExcel ? await xlsxToCells(bytes) : parseCsv(decodeCsv(bytes));
    if (!cells) return { ok: false, error: "CSV 형식이 올바르지 않습니다 (닫히지 않은 따옴표)" };
    const converted = cellsToClosingRows(cells);
    if (!converted.ok) return converted;

    const supabase = getSupabaseAdmin();
    const previousMax = replace ? await maxId() : null;
    const { error } = await supabase.from(CLOSING_TABLE).insert(converted.rows);
    if (error) return { ok: false, error: error.message };

    let deleted = 0;
    if (previousMax !== null) {
      const res = await supabase.from(CLOSING_TABLE).delete({ count: "exact" }).lte("id", previousMax);
      if (res.error) return { ok: false, error: `새 데이터는 넣었지만 이전 데이터 삭제에 실패했습니다: ${res.error.message}` };
      deleted = res.count ?? 0;
    }
    const total = await countRows();
    refresh();
    return { ok: true, data: { inserted: converted.rows.length, skipped: converted.skipped, deleted, total, ignoredColumns: converted.ignoredColumns } };
  } catch (e) {
    return { ok: false, error: messageOf(e) };
  }
}

export async function clearClosingAction(): Promise<ActionResult<{ deleted: number }>> {
  const check = await authorizeClosing();
  if (!check.ok) return check;
  try {
    const { count, error } = await getSupabaseAdmin().from(CLOSING_TABLE).delete({ count: "exact" }).gte("id", 0);
    if (error) return { ok: false, error: error.message };
    refresh();
    return { ok: true, data: { deleted: count ?? 0 } };
  } catch (e) {
    return { ok: false, error: messageOf(e) };
  }
}
