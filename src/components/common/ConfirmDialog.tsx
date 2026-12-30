"use client";

import { useEffect, useState } from "react";
import { TModal } from "@/components/ui/TModal";

interface Question {
  title: string;
  message?: string;
  confirmLabel: string;
  answer: (yes: boolean) => void;
}

let show: ((q: Question) => void) | null = null;

/** Asks a yes/no question in the app's own pop-up. Resolves to false when it is closed. */
export function askConfirm(q: Omit<Question, "answer">): Promise<boolean> {
  return new Promise((resolve) => (show ? show({ ...q, answer: resolve }) : resolve(false)));
}

/** Mounted once in the app layout */
export default function ConfirmDialog() {
  const [question, setQuestion] = useState<Question | null>(null);

  useEffect(() => {
    show = setQuestion;
    return () => {
      show = null;
    };
  }, []);

  const answer = (yes: boolean) => {
    question?.answer(yes);
    setQuestion(null);
  };

  return (
    <TModal open={!!question} onClose={() => answer(false)} className="z-[80] bg-slate-900/50 p-4">
      {question && (
        <div role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
          <h2 id="confirm-title" className="text-lg font-semibold text-slate-900">{question.title}</h2>
          {question.message && <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{question.message}</p>}
          <div className="mt-6 flex justify-end gap-2">
            <button type="button" onClick={() => answer(false)} className="h-10 rounded-xl px-4 text-sm font-semibold text-slate-600 hover:bg-slate-100">
              Cancel
            </button>
            <button type="button" onClick={() => answer(true)} className="h-10 rounded-xl bg-[#D3232A] px-5 text-sm font-semibold text-white hover:bg-[#b01e23]">
              {question.confirmLabel}
            </button>
          </div>
        </div>
      )}
    </TModal>
  );
}
