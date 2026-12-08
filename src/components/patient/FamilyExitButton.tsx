// The small "Family" button in Patient mode. To leave, a family member presses and HOLDS it for
// 3 seconds (a fill bar shows progress), then enters the PIN if one is set. A quick accidental tap
// does nothing, so the person practicing can't get lost in the family settings.
"use client";

import { useRef, useState, useTransition } from "react";
import { exitPatientMode } from "@/app/actions";
import { Icon } from "@/components/Icon";

const HOLD_MS = 3000;

export function FamilyExitButton({ hasPin }: { hasPin: boolean }) {
  const [holding, setHolding] = useState(false);
  const [showPin, setShowPin] = useState(false);
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function leave(enteredPin: string | null) {
    startTransition(async () => {
      const result = await exitPatientMode(enteredPin);
      if (result?.error) {
        setError(result.error);
        setPin("");
      }
    });
  }

  function startHold() {
    setHolding(true);
    timer.current = setTimeout(() => {
      setHolding(false);
      if (hasPin) setShowPin(true);
      else leave(null);
    }, HOLD_MS);
  }

  function cancelHold() {
    setHolding(false);
    if (timer.current) clearTimeout(timer.current);
  }

  function pressDigit(digit: string) {
    const next = (pin + digit).slice(0, 4);
    setPin(next);
    setError(null);
    if (next.length === 4) leave(next);
  }

  return (
    <>
      <button
        type="button"
        onPointerDown={startHold}
        onPointerUp={cancelHold}
        onPointerLeave={cancelHold}
        onPointerCancel={cancelHold}
        onContextMenu={(event) => event.preventDefault()}
        className="relative flex min-h-12 select-none items-center gap-2 overflow-hidden rounded-xl px-4 text-base text-muted ring-1 ring-line [-webkit-touch-callout:none] [touch-action:none]"
        aria-label="Family: press and hold for 3 seconds to leave Patient mode"
      >
        {/* Fill bar that grows while the button is held */}
        <span
          aria-hidden="true"
          className="absolute inset-y-0 left-0 bg-soft"
          style={{ width: holding ? "100%" : "0%", transition: holding ? `width ${HOLD_MS}ms linear` : "none" }}
        />
        <span className="relative flex items-center gap-2">
          <Icon name="lock" className="size-5" /> Family
        </span>
      </button>

      {showPin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4" role="dialog" aria-modal="true" aria-label="Family PIN">
          <div className="flex w-full max-w-sm flex-col gap-4 rounded-3xl bg-white p-6 shadow-xl">
            <p className="text-center text-2xl font-bold">Family PIN</p>
            <p className="text-center text-4xl tracking-[0.6em]" aria-live="polite">
              {"●".repeat(pin.length) + "○".repeat(4 - pin.length)}
            </p>
            {error && <p role="alert" className="text-center text-lg">{error}</p>}
            <div className="grid grid-cols-3 gap-3">
              {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((digit) => (
                <button key={digit} type="button" disabled={pending} onClick={() => pressDigit(digit)} className="min-h-16 rounded-2xl bg-soft text-3xl font-bold">
                  {digit}
                </button>
              ))}
              <button type="button" onClick={() => { setShowPin(false); setPin(""); setError(null); }} className="min-h-16 rounded-2xl text-lg text-muted">
                Cancel
              </button>
              <button type="button" disabled={pending} onClick={() => pressDigit("0")} className="min-h-16 rounded-2xl bg-soft text-3xl font-bold">
                0
              </button>
              <button type="button" onClick={() => setPin(pin.slice(0, -1))} className="min-h-16 rounded-2xl text-lg text-muted">
                Undo
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
