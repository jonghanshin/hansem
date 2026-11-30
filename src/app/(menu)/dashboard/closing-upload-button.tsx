"use client";

import { useEffect, useState, useTransition } from "react";

import { clearClosingAction, countClosingAction, uploadClosingAction } from "@/app/closing-actions";

/** 대시보드 오른쪽 위 "마감금액입력" 버튼과 업로드 팝업 */
export function ClosingUploadButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="ml-auto rounded-md bg-blue-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-blue-700"
      >
        마감금액입력
      </button>
      {open && <ClosingUploadDialog onClose={() => setOpen(false)} />}
    </>
  );
}

function ClosingUploadDialog({ onClose }: { onClose: () => void }) {
  const [count, setCount] = useState<number | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [replace, setReplace] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    let active = true;
    void countClosingAction().then((res) => {
      if (!active) return;
      if (res.ok) setCount(res.data);
      else setError(res.error);
    });
    return () => {
      active = false;
    };
  }, []);

  function upload() {
    if (!file) return;
    const formData = new FormData();
    formData.set("file", file);
    if (replace) formData.set("replace", "on");
    setMessage(null);
    setError(null);
    startTransition(async () => {
      const res = await uploadClosingAction(formData);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      const { inserted, skipped, deleted, total, ignoredColumns } = res.data;
      setCount(total);
      setFile(null);
      setMessage(
        [
          `${inserted.toLocaleString()}건을 입력했습니다.`,
          deleted > 0 && `이전 데이터 ${deleted.toLocaleString()}건은 지웠습니다.`,
          skipped > 0 && `현장번호가 비어 있는 ${skipped.toLocaleString()}행은 건너뛰었습니다.`,
          ignoredColumns.length > 0 && `무시한 컬럼: ${ignoredColumns.join(", ")}`,
        ]
          .filter(Boolean)
          .join(" "),
      );
    });
  }

  function clearAll() {
    setMessage(null);
    setError(null);
    startTransition(async () => {
      const res = await clearClosingAction();
      setConfirming(false);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setCount(0);
      setMessage(`${res.data.deleted.toLocaleString()}건을 삭제했습니다.`);
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-900/40 p-4"
      onClick={(e) => e.target === e.currentTarget && !pending && onClose()}
      onKeyDown={(e) => e.key === "Escape" && !pending && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="closing-upload-title"
        className="flex max-h-[90dvh] w-full max-w-lg flex-col rounded-xl bg-white shadow-xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-zinc-200 px-5 py-4">
          <div className="min-w-0">
            <h2 id="closing-upload-title" className="text-base font-semibold text-zinc-900">
              마감금액입력
            </h2>
            <p className="mt-0.5 text-xs text-zinc-500 tabular-nums">
              현재 {count === null ? "확인 중…" : `${count.toLocaleString()}건`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={pending}
            className="shrink-0 rounded-md px-2.5 py-1 text-sm font-medium text-zinc-600 hover:bg-zinc-100 disabled:text-zinc-300"
          >
            닫기
          </button>
        </div>

        <div className="space-y-4 overflow-auto px-5 py-4">
          <section>
            <label className="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-zinc-300 px-4 py-6 text-center hover:border-blue-400 hover:bg-blue-50/40">
              <span className="break-all text-sm font-medium text-zinc-800">{file?.name ?? "클릭해서 엑셀 파일 선택"}</span>
              <span className="text-xs text-zinc-500">.xlsx, .csv · 최대 10MB</span>
              <input
                type="file"
                accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,.csv,text/csv"
                className="sr-only"
                disabled={pending}
                onChange={(e) => {
                  setMessage(null);
                  setError(null);
                  setFile(e.target.files?.[0] ?? null);
                  e.target.value = ""; // 같은 파일을 다시 선택해도 동작하도록
                }}
              />
            </label>
            <p className="mt-2 text-xs text-zinc-500">
              첫 행에 컬럼명(일자, 현장번호, 오더번호, 공정, 금액, 시공비, 원오더)이 있어야 합니다. <b>현장번호</b>와{" "}
              <b>금액</b>은 꼭 있어야 하고, 그 밖의 컬럼은 무시합니다. 현장번호별 <b>금액</b> 합계가 대시보드 각 현장의{" "}
              <b>한샘 출금</b>에 표시됩니다.
            </p>
            <label className="mt-2 flex items-center gap-2 text-sm text-zinc-700">
              <input
                type="checkbox"
                checked={replace}
                onChange={(e) => setReplace(e.target.checked)}
                disabled={pending}
                className="size-4"
              />
              기존 마감금액을 모두 지우고 이 파일로 바꾸기
            </label>
            {!replace && (
              <p className="mt-1 text-xs text-amber-700">기존 데이터 뒤에 추가합니다. 같은 파일을 다시 올리면 금액이 중복으로 더해집니다.</p>
            )}
            <button
              type="button"
              onClick={upload}
              disabled={pending || !file}
              className="mt-3 w-full rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-zinc-300"
            >
              {pending && file ? "업로드 중…" : "업로드"}
            </button>
          </section>

          {message && (
            <p role="status" className="rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
              {message}
            </p>
          )}
          {error && (
            <p role="alert" className="whitespace-pre-line rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </p>
          )}

          <section className="border-t border-zinc-200 pt-4">
            {confirming ? (
              <div className="rounded-md border border-red-200 bg-red-50 p-3">
                <p className="text-sm font-semibold text-red-800">마감금액 {count?.toLocaleString() ?? ""}건을 모두 삭제할까요?</p>
                <p className="mt-1 text-xs text-red-700">삭제하면 되돌릴 수 없고, 대시보드의 한샘 출금이 0이 됩니다.</p>
                <div className="mt-3 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirming(false)}
                    disabled={pending}
                    className="rounded-md px-3 py-1.5 text-sm font-medium text-zinc-700 hover:bg-white"
                  >
                    취소
                  </button>
                  <button
                    type="button"
                    onClick={clearAll}
                    disabled={pending}
                    className="rounded-md bg-red-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-red-700 disabled:bg-zinc-300"
                  >
                    {pending ? "삭제 중…" : "모두 삭제"}
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMessage(null);
                  setError(null);
                  setConfirming(true);
                }}
                disabled={pending || !count}
                className="text-sm font-medium text-red-700 hover:underline disabled:cursor-not-allowed disabled:text-zinc-300 disabled:no-underline"
              >
                전체 데이터 삭제
              </button>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
