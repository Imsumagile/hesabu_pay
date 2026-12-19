"use client";

export function CollectionProgressRing({
  collected,
  expected,
  size = 96,
  strokeWidth = 9,
  ariaLabel,
}: {
  collected: number;
  expected: number;
  size?: number;
  strokeWidth?: number;
  ariaLabel?: string;
}) {
  const safeCollected = Number.isFinite(collected) ? Math.max(0, collected) : 0;
  const safeExpected = Number.isFinite(expected) ? Math.max(0, expected) : 0;

  const rawPct =
    safeExpected > 0
      ? Math.round((safeCollected / safeExpected) * 100)
      : safeCollected > 0
        ? 100
        : 0;

  const displayPct = Number.isFinite(rawPct) ? rawPct : 0;
  const ringPct = Math.min(100, Math.max(0, displayPct));

  const center = size / 2;
  const radius = center - strokeWidth / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (ringPct / 100) * circumference;

  return (
    <div
      role="progressbar"
      aria-valuenow={displayPct}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={ariaLabel ?? `${displayPct}%`}
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
        aria-hidden="true"
      >
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke="rgba(94, 234, 212, 0.16)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke="#5EEAD4"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          className="transition-[stroke-dashoffset] duration-500 ease-out motion-reduce:transition-none"
        />
      </svg>
      <span className="font-financial absolute text-lg font-extrabold text-white">
        {displayPct}%
      </span>
    </div>
  );
}
