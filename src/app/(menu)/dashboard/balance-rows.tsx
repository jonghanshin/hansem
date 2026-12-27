"use client";

import { useState } from "react";

import { formatMoney, toMoney } from "@/lib/sites";

import { usePayoutEdits } from "./payout-edits";

export type BalanceColumn = {
  label: string;
  /** 미입금 합계 (이 항목의 계약금이 있는 현장만) */
  unpaid: number;
  /** 현장별 출금예정금액 계산값 (계약금이 없는 현장은 화면에서 고쳤을 때만 더한다) */
  payouts: { siteId: number; contracted: boolean; auto: number }[];
};

const INPUT =
  "rounded-md border bg-white px-2 py-1 text-right text-sm font-semibold tabular-nums text-zinc-900 outline-none placeholder:font-normal placeholder:text-zinc-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20";

/**
 * 대시보드 합산의 마지막 두 줄 (tfoot 안).
 * - 통장잔고: 항목별 직접 입력. 저장하지 않는다(새로고침하면 초기화)
 * - 미입금 + 통장잔고 − 현장별 출금예정금액 합계. 미입금은 해당 항목의 계약금이 있는 현장만 더한 값
 */
export function BalanceRows({ columns }: { columns: BalanceColumn[] }) {
  const [balances, setBalances] = useState<Record<string, string>>({});
  const edits = usePayoutEdits();
  const payout = columns.map((c) =>
    c.payouts.reduce((acc, p) => {
      const edited = edits.get(p.siteId, c.label);
      return edited !== null ? acc + edited : p.contracted ? acc + p.auto : acc;
    }, 0),
  );

  const balance = columns.map((c) => {
    const n = toMoney(balances[c.label] ?? "");
    return n === undefined ? null : (n ?? 0); // 숫자가 아니면 계산하지 않음(null), 빈 칸은 0
  });
  const net = columns.map((c, i) => (balance[i] === null ? null : c.unpaid + balance[i]! - payout[i]));
  const sum = (xs: (number | null)[]) => (xs.some((x) => x === null) ? null : xs.reduce<number>((a, x) => a + x!, 0));

  return (
    <>
      <tr className="border-t border-zinc-300">
        <td className="px-3 py-1.5 whitespace-nowrap text-zinc-600">통장잔고</td>
        {columns.map((c, i) => (
          <td key={c.label} className="px-3 py-1.5 text-right">
            <input
              value={balances[c.label] ?? ""}
              onChange={(e) => setBalances((v) => ({ ...v, [c.label]: e.target.value }))}
              onBlur={() => {
                const n = toMoney(balances[c.label] ?? "");
                if (typeof n === "number") setBalances((v) => ({ ...v, [c.label]: formatMoney(n) }));
              }}
              inputMode="numeric"
              placeholder="직접 입력"
              aria-label={`${c.label} 통장잔고`}
              aria-invalid={balance[i] === null}
              className={`${INPUT} w-36 ${balance[i] === null ? "border-red-400" : "border-zinc-300"}`}
            />
          </td>
        ))}
        <td className="px-3 py-1.5 text-right tabular-nums text-zinc-900">
          <Money value={sum(balance)} />
        </td>
      </tr>
      <tr>
        <td className="px-3 py-1.5 text-zinc-600">
          미입금 + 통장잔고
          <br />− 출금예정금액 합계
          <span className="block text-xs font-normal text-zinc-400">계약금 없는 현장 제외</span>
        </td>
        {net.map((v, i) => (
          <td key={columns[i].label} className="px-3 py-1.5 text-right tabular-nums">
            <Money value={v} signed />
          </td>
        ))}
        <td className="px-3 py-1.5 text-right tabular-nums">
          <Money value={sum(net)} signed />
        </td>
      </tr>
    </>
  );
}

function Money({ value, signed }: { value: number | null; signed?: boolean }) {
  if (value === null) return <span className="text-zinc-300">-</span>;
  if (!signed) return formatMoney(value);
  return (
    <span className={value < 0 ? "text-red-600" : value > 0 ? "text-emerald-700" : "text-zinc-400"}>
      {value < 0 ? `−${formatMoney(-value)}` : formatMoney(value)}
    </span>
  );
}
