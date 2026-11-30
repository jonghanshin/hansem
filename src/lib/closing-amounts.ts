// 마감금액: 엑셀 → 마감금액 테이블 행 변환과 현장번호별 합계 조회 (대시보드 > 마감금액입력)
import "server-only";

import { normalizeHeader, toMoney } from "@/lib/sites";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

export const CLOSING_TABLE = "마감금액";
export const CLOSING_MAX_BYTES = 10 * 1024 * 1024;

/** 마감금액 테이블 컬럼 (모두 text) */
const COLUMNS = ["일자", "현장번호", "오더번호", "공정", "금액", "시공비", "원오더"] as const;
type ClosingColumn = (typeof COLUMNS)[number];
/** 파일에 꼭 있어야 하는 컬럼 */
const REQUIRED: readonly ClosingColumn[] = ["현장번호", "금액"];
/** 금액을 글자로 저장하는 컬럼: 101,400 형식으로 맞춘다 */
const MONEY_COLUMNS: ReadonlySet<ClosingColumn> = new Set(["금액", "시공비"]);
/** 대시보드 한샘 출금에 더하는 컬럼 */
export const CLOSING_SUM_COLUMN: ClosingColumn = "금액";
/** 컬럼명 행을 찾을 때 살펴보는 위쪽 행 수 (제목 줄이 있는 엑셀 대비) */
const HEADER_SEARCH_ROWS = 10;

export type ClosingRow = Partial<Record<ClosingColumn, string | null>>;
export type ClosingConversion =
  | { ok: true; rows: ClosingRow[]; skipped: number; ignoredColumns: string[] }
  | { ok: false; error: string };

const isColumn = (h: string): h is ClosingColumn => (COLUMNS as readonly string[]).includes(h);

/**
 * 엑셀(첫 시트)·CSV 칸 → 마감금액 행. 컬럼명이 테이블과 같은 컬럼만 넣고 나머지는 무시한다.
 * 현장번호가 비어 있는 행(합계 줄 등)은 건너뛴다. 금액·시공비를 읽을 수 없는 행이 하나라도 있으면 전체를 오류로 돌려준다.
 */
export function cellsToClosingRows(cells: string[][]): ClosingConversion {
  const headerIndex = cells
    .slice(0, HEADER_SEARCH_ROWS)
    .findIndex((row) => {
      const names = row.map(normalizeHeader);
      return REQUIRED.every((c) => names.includes(c));
    });
  if (headerIndex < 0) {
    return {
      ok: false,
      error: `컬럼명 행을 찾지 못했습니다.\n첫 행(또는 위쪽 ${HEADER_SEARCH_ROWS}행 안)에 ${REQUIRED.map((c) => `"${c}"`).join(", ")} 컬럼이 있어야 합니다.\n(넣을 수 있는 컬럼: ${COLUMNS.join(", ")})`,
    };
  }

  const headers = cells[headerIndex].map(normalizeHeader);
  const duplicated = headers.filter((h, i) => isColumn(h) && headers.indexOf(h) !== i);
  if (duplicated.length > 0) return { ok: false, error: `중복된 컬럼: ${[...new Set(duplicated)].join(", ")}` };
  const ignoredColumns = headers.filter((h) => h && !isColumn(h));

  const rows: ClosingRow[] = [];
  const problems: string[] = [];
  let skipped = 0;
  cells.slice(headerIndex + 1).forEach((cellsOfRow, i) => {
    if (cellsOfRow.every((c) => c.trim() === "")) return;
    const rowNumber = headerIndex + i + 2;
    const row: ClosingRow = {};
    headers.forEach((h, c) => {
      if (!isColumn(h)) return;
      const value = (cellsOfRow[c] ?? "").trim();
      if (!value) row[h] = null;
      else if (!MONEY_COLUMNS.has(h)) row[h] = value;
      else {
        const n = toMoney(value);
        if (typeof n !== "number") problems.push(`${rowNumber}행 ${h}: "${value}"은(는) 금액이 아닙니다`);
        else row[h] = n.toLocaleString("en-US");
      }
    });
    if (!row.현장번호) {
      skipped++;
      return;
    }
    rows.push(row);
  });

  if (problems.length > 0) {
    const shown = problems.slice(0, 10).join("\n");
    const more = problems.length > 10 ? `\n외 ${problems.length - 10}건` : "";
    return { ok: false, error: `아래 문제로 업로드하지 않았습니다.\n${shown}${more}` };
  }
  if (rows.length === 0) return { ok: false, error: "현장번호가 있는 행이 없습니다" };
  return { ok: true, rows, skipped, ignoredColumns };
}

/** 현장번호별 금액 합계 (금액은 "101,400" 같은 글자로 저장돼 있다) */
export async function fetchClosingTotals(): Promise<Map<string, number>> {
  const totals = new Map<string, number>();
  const CHUNK = 1000; // PostgREST 한 번 응답 최대 행 수
  for (let from = 0; ; from += CHUNK) {
    const { data, error } = await getSupabaseAdmin()
      .from(CLOSING_TABLE)
      .select(`현장번호, ${CLOSING_SUM_COLUMN}`)
      .order("id")
      .range(from, from + CHUNK - 1);
    if (error) throw new Error(`마감금액 조회 실패: ${error.message}`);
    for (const r of (data ?? []) as unknown as Record<string, string | null>[]) {
      const no = r.현장번호?.trim();
      const amount = toMoney(r[CLOSING_SUM_COLUMN]);
      if (!no || typeof amount !== "number") continue;
      totals.set(no, (totals.get(no) ?? 0) + amount);
    }
    if (!data || data.length < CHUNK) return totals;
  }
}
