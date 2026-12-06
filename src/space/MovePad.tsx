import type { PointerEvent, RefObject } from "react";

export type Stick = { x: number; z: number };

const STEPS: { label: string; x: number; z: number }[] = [
  { label: "Walk forward", x: 0, z: -1 },
  { label: "Walk back", x: 0, z: 1 },
  { label: "Walk left", x: -1, z: 0 },
  { label: "Walk right", x: 1, z: 0 },
];

export function MovePad({ stick, onChange, disabled = false }: {
  stick: RefObject<Stick>; onChange?: () => void; disabled?: boolean;
}) {
  function hold(x: number, z: number) {
    if (stick.current.x === x && stick.current.z === z) return;
    stick.current.x = x;
    stick.current.z = z;
    onChange?.();
  }

  function release() {
    hold(0, 0);
  }

  function onPointerDown(event: PointerEvent<HTMLButtonElement>, x: number, z: number) {
    event.currentTarget.setPointerCapture?.(event.pointerId);
    hold(x, z);
  }

  return (
    <div
      className="grid grid-cols-4 gap-1 touch-none"
      data-move-pad=""
      role="group"
      aria-label="Walk in the room. Release to stop. This does not change anyone’s score."
    >
      {STEPS.map((step) => (
        <button
          key={step.label}
          type="button"
          disabled={disabled}
          className="min-h-11 min-w-11 rounded-xl border border-line bg-raised px-1 py-2 text-sm font-semibold active:bg-paper"
          aria-label={step.label}
          onPointerDown={(event) => onPointerDown(event, step.x, step.z)}
          onPointerUp={release}
          onPointerCancel={release}
          onLostPointerCapture={release}
          onKeyDown={(event) => {
            if (event.key !== " " && event.key !== "Enter") return;
            event.preventDefault();
            hold(step.x, step.z);
          }}
          onKeyUp={(event) => {
            if (event.key !== " " && event.key !== "Enter") return;
            release();
          }}
          onBlur={release}
        >
          <span aria-hidden="true">{step.z < 0 ? "↑" : step.z > 0 ? "↓" : step.x < 0 ? "←" : "→"} </span>
          {step.label.slice(5, 6).toUpperCase() + step.label.slice(6)}
        </button>
      ))}
    </div>
  );
}
