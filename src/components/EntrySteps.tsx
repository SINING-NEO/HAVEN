const steps = ["Sign in", "Age & notices", "Name & avatar"];

export function EntrySteps({ current }: { current: 1 | 2 | 3 }) {
  return (
    <ol aria-label="Getting started" className="mb-5 grid grid-cols-3 gap-2">
      {steps.map((label, index) => (
        <li key={label} aria-current={index + 1 === current ? "step" : undefined}
          className={`border-t-[3px] pt-1.5 text-sm ${index < current ? "border-study text-study" : "border-line text-soft"} ${index + 1 === current ? "font-semibold" : ""}`}>
          {index + 1}. {label}
        </li>
      ))}
    </ol>
  );
}
