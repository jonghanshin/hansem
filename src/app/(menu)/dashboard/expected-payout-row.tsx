"use client";

import { useRef, useState, useTransition } from "react";

import { saveExpectedPayoutAction } from "@/app/expected-payout-actions";
import { formatMoney, toMoney } from "@/lib/sites";

export type ExpectedPayoutCell = {
  label: string;
  /** 기본값: 계약금 × 0.85 − 출금 */
  auto: number;
  /** 직접 고친 금액 (없으면 null → 기본값 표시) */
  saved: number | null;
};

/** 현장별 출금예정금액 줄. 칸을 고치고 Enter 또는 다른 곳을 누르면 저장, 비우면 기본 계산으로 돌아간다 */
export function ExpectedPayoutRow({ siteId, siteName, cells }: { siteId: number; siteName: string; cells: ExpectedPayoutCell[] }) {
  const sum = cells.reduce((acc, c) => acc + (c.saved ?? c.auto), 0);
  return (
    <tr>
      <td className="px-3 py-1.5 whitespace-nowrap text-zinc-600">출금예정금액</td>
      {cells.map((c) => (
        <td key={c.label} className="px-3 py-1 text-right">
          <PayoutInput siteId={siteId} siteName={siteName} cell={c} />
        </td>
      ))}
      <td className={`px-3 py-1.5 text-right font-medium tabular-nums ${sum < 0 ? "text-red-600" : "text-blue-700"}`}>{formatMoney(sum)}</td>
    </tr>
  );
}

function PayoutInput({ siteId, siteName, cell }: { siteId: number; siteName: string; cell: ExpectedPayoutCell }) {
  const [draft, setDraft] = useState<string | null>(null); // 입력 중인 글자 (null이면 저장된 값 표시)
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const cancelled = useRef(false);
  const value = cell.saved ?? cell.auto;
  const edited = cell.saved !== null;

  const save = (amount: number | null) =>
    start(async () => {
      const r = await saveExpectedPayoutAction(siteId, cell.label, amount).catch(() => ({
        ok: false as const,
        error: "저장하지 못했습니다. 다시 시도해 주세요.",
      }));
      start(() => {
        setError(r.ok ? null : r.error);
        if (r.ok) setDraft(null);
      });
    });

  const commit = () => {
    if (cancelled.current || draft === null) {
      cancelled.current = false;
      setDraft(null);
      setError(null);
      return;
    }
    const amount = toMoney(draft);
    if (amount === undefined || (amount !== null && !Number.isSafeInteger(amount))) {
      setError("숫자로 입력하세요");
      return;
    }
    // 바뀐 것이 없으면 저장하지 않는다 (눌러 보기만 한 기본값이 고정되지 않도록)
    if (amount === value || (amount === null && !edited)) {
      setDraft(null);
      setError(null);
      return;
    }
    save(amount);
  };

  return (
    <>
      <span className="inline-flex items-center justify-end gap-1">
        {edited && (
          <button
            type="button"
            disabled={pending}
            onClick={() => save(null)}
            title={`기본값 ${formatMoney(cell.auto)}(으)로 되돌리기`}
            aria-label={`${siteName} ${cell.label} 출금예정금액을 기본값으로 되돌리기`}
            className="rounded px-1 text-xs whitespace-nowrap text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 disabled:opacity-50"
          >
            ↺ 기본값
          </button>
        )}
        <input
          value={draft ?? formatMoney(value)}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
            if (e.key === "Escape") {
              cancelled.current = true;
              e.currentTarget.blur();
            }
          }}
          readOnly={pending}
          inputMode="text"
          aria-label={`${siteName} ${cell.label} 출금예정금액`}
          aria-invalid={error !== null}
          title={edited ? "직접 수정한 금액" : "계약금 × 0.85 − 출금 (눌러서 수정)"}
          className={`w-32 rounded-md border px-2 py-0.5 text-right text-sm tabular-nums outline-none focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/20 ${
            error ? "border-red-400" : edited ? "border-blue-300 bg-blue-50 font-medium" : "border-zinc-200 bg-white"
          } ${draft === null && value < 0 ? "text-red-600" : "text-blue-700"} ${pending ? "opacity-50" : ""}`}
        />
      </span>
      {error && (
        <span role="alert" className="mt-0.5 block text-xs text-red-600">
          {error}
        </span>
      )}
    </>
  );
}
