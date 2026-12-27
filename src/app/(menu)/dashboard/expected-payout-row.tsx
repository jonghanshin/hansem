"use client";

import { useRef, useState } from "react";

import { formatMoney, toMoney } from "@/lib/sites";

import { usePayoutEdits } from "./payout-edits";

export type ExpectedPayoutCell = {
  label: string;
  /** 계약금 × 0.85 − 출금 */
  auto: number;
};

/**
 * 현장별 출금예정금액 줄. 항상 계약금 × 0.85 − 출금으로 계산해 보여준다.
 * 칸을 고치면 이 화면에서만 그 금액으로 계산하고(저장하지 않음), 비우거나 ↺를 누르면 계산값으로 돌아간다.
 */
export function ExpectedPayoutRow({ siteId, siteName, cells }: { siteId: number; siteName: string; cells: ExpectedPayoutCell[] }) {
  const edits = usePayoutEdits();
  const sum = cells.reduce((acc, c) => acc + (edits.get(siteId, c.label) ?? c.auto), 0);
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
  const edits = usePayoutEdits();
  const [draft, setDraft] = useState<string | null>(null); // 입력 중인 글자 (null이면 금액 표시)
  const [error, setError] = useState(false);
  const cancelled = useRef(false);
  const edited = edits.get(siteId, cell.label);
  const value = edited ?? cell.auto;

  const commit = () => {
    if (cancelled.current || draft === null) {
      cancelled.current = false;
      setDraft(null);
      setError(false);
      return;
    }
    const amount = toMoney(draft);
    if (amount === undefined || (amount !== null && !Number.isSafeInteger(amount))) {
      setError(true);
      return;
    }
    // 비우거나 계산값과 같으면 계산값으로 둔다
    edits.set(siteId, cell.label, amount === null || amount === cell.auto ? null : amount);
    setDraft(null);
    setError(false);
  };

  return (
    <>
      <span className="inline-flex items-center justify-end gap-1">
        {edited !== null && (
          <button
            type="button"
            onClick={() => edits.set(siteId, cell.label, null)}
            title={`계산값 ${formatMoney(cell.auto)}(으)로 되돌리기`}
            aria-label={`${siteName} ${cell.label} 출금예정금액을 계산값으로 되돌리기`}
            className="rounded px-1 text-xs whitespace-nowrap text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
          >
            ↺ 계산값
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
          inputMode="text"
          aria-label={`${siteName} ${cell.label} 출금예정금액`}
          aria-invalid={error}
          title={edited !== null ? "이 화면에서만 고친 금액 (다시 들어오면 계산값)" : "계약금 × 0.85 − 출금 (눌러서 고치면 이 화면에서만 적용)"}
          className={`w-32 rounded-md border px-2 py-0.5 text-right text-sm tabular-nums outline-none focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/20 ${
            error ? "border-red-400" : edited !== null ? "border-blue-300 bg-blue-50 font-medium" : "border-zinc-200 bg-white"
          } ${draft === null && value < 0 ? "text-red-600" : "text-blue-700"}`}
        />
      </span>
      {error && (
        <span role="alert" className="mt-0.5 block text-xs text-red-600">
          숫자로 입력하세요
        </span>
      )}
    </>
  );
}
