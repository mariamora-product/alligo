import { useId, useRef, useState } from 'react';
import clsx from 'clsx';

/**
 * The allígo wordmark with the «ll» as a road: with the word upright, the two coral bars are
 * laid from the bottom up; then «a ll í» lean into the logo's italic with a small bounce, as if
 * setting off («go» are upright in the logo, so they stay still). It always ends exactly as the
 * styleguide logo. Plays on mount and again on hover; prefers-reduced-motion shows it static.
 * Standalone export of the same animation: docs/brand/alligo-logo-animated*.svg
 */
const UPRIGHT = 'M1006.85 107.67L1103.55 107.67L1103.55 366.37C1103.55 455.40 1031.38 527.57 942.35 527.57C863.10 527.57 797.20 470.37 783.69 395.00L883.70 395.00C891.95 418.73 914.51 435.77 941.05 435.77C974.58 435.77 1001.75 408.59 1001.75 375.07L1001.75 366.37L1006.85 366.37L1006.85 354.14C981.47 374.90 948.98 386.30 914.44 383.75C840.62 378.30 785.40 311.21 791.11 233.90C796.81 156.58 861.28 98.32 935.10 103.77C962.23 105.77 986.85 116.10 1006.85 132.20ZM1277.36 404.30C1191.71 397.66 1127.52 324.54 1133.99 240.98C1140.46 157.43 1215.15 95.07 1300.81 101.70C1386.46 108.34 1450.65 181.46 1444.18 265.02C1437.71 348.57 1363.02 410.93 1277.36 404.30ZM1350.05 252.76C1352.06 217.79 1326.19 187.87 1292.27 185.92C1258.36 183.98 1229.24 210.75 1227.23 245.72C1225.23 280.69 1251.10 310.61 1285.02 312.56C1318.93 314.50 1348.05 287.73 1350.05 252.76ZM1002.55 244.77C1002.55 211.96 975.96 185.37 943.15 185.37C910.35 185.37 883.75 211.96 883.75 244.77C883.75 277.58 910.35 304.17 943.15 304.17C975.96 304.17 1002.55 277.58 1002.55 244.77Z';
const SLANTED = 'M188.61 395.00L194.37 374.69C140.46 406.58 77.43 406.84 36.74 370.33C-16.33 322.71 -11.31 230.56 47.96 164.51C107.22 98.45 198.29 83.51 251.37 131.13C254.73 134.14 257.86 137.34 260.75 140.69L270.12 107.67L358.12 107.67L276.61 395.00ZM605.05 395.00L687.23 105.34L794.43 105.34L712.25 395.00ZM197.55 298.29C227.38 272.90 233.61 231.22 211.46 205.20C189.31 179.17 147.17 178.66 117.34 204.05C87.51 229.44 81.28 271.12 103.43 297.14C125.58 323.17 167.72 323.68 197.55 298.29ZM693.95 81.67L717.12 0.00L824.32 0.00L801.15 81.67Z';
const BARS = ['M314.65 395.00L421.85 395.00L533.92 0.00L426.72 0.00Z', 'M460.15 395.00L567.35 395.00L679.42 0.00L572.22 0.00Z'];

export function AnimatedLogo({ className, tone = 'color' }: { className?: string; tone?: 'color' | 'white' }) {
  const uid = useId().replace(/:/g, '');
  const [run, setRun] = useState(0);
  const playing = useRef(true);
  const ink = tone === 'white' ? '#FFFFFF' : '#222749';
  return (
    <svg
      key={run}
      viewBox="0 0 1444.63 527.57"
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
              <rect className="logo-pave" style={{ animationDelay: `${i * 140}ms` }} x="0" y="0" width="1444.63" height="395" />
            </clipPath>
            <path fill="#ff4848" d={d} clipPath={`url(#${uid}-road-${i})`} />
          </g>
        ))}
      </g>
    </svg>
  );
}
