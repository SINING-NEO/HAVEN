import type { PointerEvent, RefObject } from "react";

export type Stick = { x: number; z: number };

const STEPS: { label: string; x: number; z: number }[] = [
  { label: "Walk forward", x: 0, z: -1 },
  { label: "Walk back", x: 0, z: 1 },
  { label: "Walk left", x: -1, z: 0 },
  { label: "Walk right", x: 1, z: 0 },
];

export function MovePad({ stick }: { stick: RefObject<Stick> }) {
  function hold(x: number, z: number) {
    stick.current.x = x;
    stick.current.z = z;
  }

  function release() {
    stick.current.x = 0;
    stick.current.z = 0;
  }

  function onPointerDown(event: PointerEvent<HTMLButtonElement>, x: number, z: number) {
    event.currentTarget.setPointerCapture?.(event.pointerId);
    hold(x, z);
  }

  return (
    <div
      className="mt-2 flex flex-wrap gap-2 touch-none"
      data-move-pad=""
      role="group"
      aria-label="Walk in the room. Release to stop. This does not change anyone’s score."
    >
      {STEPS.map((step) => (
        <button
          key={step.label}
          type="button"
          className="min-h-11 min-w-11 rounded-xl border border-line bg-raised px-3 py-2 text-sm font-semibold"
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
          {step.label.replace("Walk ", "")}
        </button>
      ))}
    </div>
  );
}
