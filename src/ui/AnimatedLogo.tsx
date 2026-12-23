import { useId, useRef, useState } from 'react';
import clsx from 'clsx';

/**
 * The allígo wordmark with the «ll» as a road: with the word upright, the two coral bars are
 * laid from the bottom up; then «a ll í» lean into the logo's italic with a small bounce, as if
 * setting off («go» are upright in the logo, so they stay still). It always ends exactly as the
 * styleguide logo. Plays on mount and again on hover; prefers-reduced-motion shows it static.
 * Standalone export of the same animation: docs/brand/alligo-logo-animated*.svg
 */
const UPRIGHT = 'M1005.39 107.67L1102.09 107.67L1102.09 366.37C1102.09 455.40 1029.92 527.57 940.89 527.57C861.63 527.57 795.74 470.37 782.23 395.00L887.34 395.00C895.58 418.73 918.15 435.77 944.69 435.77C978.21 435.77 1005.39 408.59 1005.39 375.07L1005.39 354.14C980.01 374.90 947.52 386.30 912.98 383.75C839.16 378.30 783.94 311.21 789.64 233.90C795.35 156.58 859.82 98.32 933.64 103.77C960.77 105.77 985.39 116.10 1005.39 132.20ZM1435.47 251.34C1435.47 333.05 1367.56 399.30 1283.79 399.30C1200.02 399.30 1132.11 333.05 1132.11 251.34C1132.11 169.62 1200.02 103.37 1283.79 103.37C1367.56 103.37 1435.47 169.62 1435.47 251.34ZM1001.09 244.77C1001.09 211.96 974.50 185.37 941.69 185.37C908.88 185.37 882.29 211.96 882.29 244.77C882.29 277.58 908.88 304.17 941.69 304.17C974.50 304.17 1001.09 277.58 1001.09 244.77ZM1343.19 251.34C1343.19 218.53 1316.59 191.94 1283.79 191.94C1250.98 191.94 1224.39 218.53 1224.39 251.34C1224.39 284.14 1250.98 310.73 1283.79 310.73C1316.59 310.73 1343.19 284.14 1343.19 251.34Z';
const SLANTED = 'M188.61 395.00L194.37 374.69C140.46 406.58 77.43 406.84 36.74 370.33C-16.33 322.71 -11.31 230.56 47.96 164.51C107.22 98.45 198.29 83.51 251.37 131.13C254.73 134.14 257.86 137.34 260.75 140.69L270.12 107.67L358.12 107.67L276.61 395.00ZM603.57 395.00L685.08 107.67L792.28 107.67L710.77 395.00ZM197.55 298.29C227.38 272.90 233.61 231.22 211.46 205.20C189.31 179.17 147.17 178.66 117.34 204.05C87.51 229.44 81.28 271.12 103.43 297.14C125.58 323.17 167.72 323.68 197.55 298.29ZM691.80 84.00L715.63 0.00L822.83 0.00L799.00 84.00Z';
const BARS = ['M314.13 395.00L421.33 395.00L533.39 0.00L426.19 0.00Z', 'M458.85 395.00L566.05 395.00L678.11 0.00L570.91 0.00Z'];

export function AnimatedLogo({ className, tone = 'color' }: { className?: string; tone?: 'color' | 'white' }) {
  const uid = useId().replace(/:/g, '');
  const [run, setRun] = useState(0);
  const playing = useRef(true);
  const ink = tone === 'white' ? '#FFFFFF' : '#222749';
  return (
    <svg
      key={run}
      viewBox="0 0 1435.47 527.57"
      role="img"
      aria-label="allígo"
      className={clsx('logo-road block h-auto overflow-visible', className)}
      onPointerEnter={() => { if (!playing.current) { playing.current = true; setRun((n) => n + 1); } }}
      onAnimationEnd={(e) => { if ((e.target as Element).classList.contains('logo-lean')) playing.current = false; }}
    >
      <path fill={ink} d={UPRIGHT} />
      <g className="logo-lean">
        <path fill={ink} d={SLANTED} />
        {BARS.map((d, i) => (
          <g key={i}>
            <clipPath id={`${uid}-road-${i}`}>
              <rect className="logo-pave" style={{ animationDelay: `${i * 140}ms` }} x="0" y="0" width="1435.47" height="395" />
            </clipPath>
            <path fill="#ff4848" d={d} clipPath={`url(#${uid}-road-${i})`} />
          </g>
        ))}
      </g>
    </svg>
  );
}
