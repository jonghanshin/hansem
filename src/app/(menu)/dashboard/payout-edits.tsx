"use client";

import { createContext, useContext, useState } from "react";

// 대시보드 출금예정금액을 화면에서 고친 값. 저장하지 않으므로 대시보드에 다시 들어오거나 새로고침하면
// 모두 기본 계산(계약금 × 0.85 − 출금)으로 돌아간다. 현장 줄과 합산 아래 계산 줄이 함께 쓴다.

type Edits = {
  get: (siteId: number, label: string) => number | null;
  set: (siteId: number, label: string, amount: number | null) => void;
};

const PayoutEditsContext = createContext<Edits | null>(null);

export function PayoutEditsProvider({ children }: { children: React.ReactNode }) {
  const [edits, setEdits] = useState<Record<string, number>>({});
  const value: Edits = {
    get: (siteId, label) => edits[`${siteId}:${label}`] ?? null,
    set: (siteId, label, amount) =>
      setEdits((prev) => {
        const next = { ...prev };
        if (amount === null) delete next[`${siteId}:${label}`];
        else next[`${siteId}:${label}`] = amount;
        return next;
      }),
  };
  return <PayoutEditsContext value={value}>{children}</PayoutEditsContext>;
}

export function usePayoutEdits(): Edits {
  const v = useContext(PayoutEditsContext);
  if (!v) throw new Error("PayoutEditsProvider 안에서만 쓸 수 있습니다");
  return v;
}
