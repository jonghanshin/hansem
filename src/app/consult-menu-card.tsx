"use client";

import Link from "next/link";
import { useState } from "react";

/** 첫 화면의 고객상담 카드. 누르면 나비상담 / 한샘리하우스 상담 중 하나를 고른다 */
export function ConsultMenuCard({ label, description }: { label: string; description: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex h-full flex-col rounded-xl border border-zinc-200 bg-white shadow-sm transition hover:border-blue-500 hover:shadow-md">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="group flex flex-1 flex-col p-6 text-left focus-visible:outline-2 focus-visible:outline-blue-600"
      >
        <span className="text-lg font-semibold text-zinc-900 group-hover:text-blue-700">{label}</span>
        <span className="mt-2 text-sm text-zinc-500">{description}</span>
        <span className="mt-6 text-sm font-medium text-blue-600">{open ? "상담 종류 닫기 ▲" : "상담 종류 선택 ▼"}</span>
      </button>
      {open && (
        <div className="grid grid-cols-2 gap-2 border-t border-zinc-100 p-4">
          <Link
            href="/consult"
            className="rounded-lg border border-zinc-200 px-3 py-3 text-center text-sm font-semibold text-zinc-800 hover:border-blue-500 hover:text-blue-700"
          >
            나비상담
          </Link>
          <a
            href="/consult/rehouse"
            target="_blank"
            rel="noopener"
            className="rounded-lg border border-zinc-200 px-3 py-3 text-center text-sm font-semibold text-zinc-800 hover:border-blue-500 hover:text-blue-700"
          >
            한샘리하우스 상담 ↗
          </a>
        </div>
      )}
    </div>
  );
}
