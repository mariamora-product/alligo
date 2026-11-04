import { useId, useRef, useState } from 'react';
import clsx from 'clsx';

/**
 * The allígo wordmark with the «ll» as a road: the two coral bars are laid from the bottom
 * up, then white lane dashes run along each one towards the viewer and fade out, leaving the
 * logo exactly as in the styleguide. Plays on mount and again on hover (not while playing).
 * With prefers-reduced-motion the global rule collapses it to its final, static state.
 */
const WORDMARK = 'M974.45 107.67L1071.15 107.67L1071.15 366.37C1071.15 455.40 998.98 527.57 909.95 527.57C830.70 527.57 764.80 470.37 751.29 395.00L851.30 395.00C859.55 418.73 882.11 435.77 908.65 435.77C942.18 435.77 969.35 408.59 969.35 375.07L969.35 366.37L974.45 366.37L974.45 354.14C949.07 374.90 916.58 386.30 882.04 383.75C808.22 378.30 753.00 311.21 758.71 233.90C764.41 156.58 828.88 98.32 902.70 103.77C929.83 105.77 954.45 116.10 974.45 132.20ZM188.61 395.00L194.37 374.69C140.46 406.58 77.43 406.84 36.74 370.33C-16.33 322.71 -11.31 230.56 47.960 164.51C107.22 98.45 198.29 83.51 251.37 131.13C254.73 134.14 257.86 137.34 260.75 140.69L270.12 107.67L358.12 107.67L276.61 395.00ZM1224.46 404.30C1138.81 397.66 1074.62 324.54 1081.09 240.98C1087.56 157.43 1162.25 95.07 1247.91 101.70C1333.56 108.34 1397.75 181.46 1391.28 265.02C1384.81 348.57 1310.12 410.93 1224.46 404.30ZM597.15 395.00L679.33 105.34L786.53 105.34L704.35 395.00ZM197.55 298.29C227.38 272.90 233.61 231.22 211.46 205.20C189.31 179.17 147.17 178.66 117.34 204.05C87.510 229.44 81.28 271.12 103.43 297.14C125.58 323.17 167.72 323.68 197.55 298.29ZM1297.15 252.76C1299.16 217.79 1273.29 187.87 1239.37 185.92C1205.46 183.98 1176.34 210.75 1174.33 245.72C1172.33 280.69 1198.20 310.61 1232.12 312.56C1266.03 314.50 1295.15 287.73 1297.15 252.76ZM970.15 244.77C970.15 211.96 943.56 185.37 910.75 185.37C877.95 185.37 851.35 211.96 851.35 244.77C851.35 277.58 877.950 304.17 910.75 304.17C943.56 304.17 970.15 277.58 970.15 244.77ZM686.05 81.67L709.22 0.00L816.42 0.00L793.25 81.67Z';

// The two «l» bars and the centre line of each (top → bottom, so dashes travel towards the viewer).
const LANES = [
  { bar: 'M306.75 395L418.82 0L526.02 0L413.95 395Z', line: [472.42, 0, 360.35, 395] },
  { bar: 'M452.25 395L564.32 0L671.52 0L559.45 395Z', line: [617.92, 0, 505.85, 395] },
] as const;

export function AnimatedLogo({ className }: { className?: string }) {
  const uid = useId().replace(/:/g, '');
  const [run, setRun] = useState(0);
  const playing = useRef(false);
  const replay = () => {
    if (playing.current) return;
    playing.current = true;
    setRun((n) => n + 1);
  };
  return (
    <svg
      key={run}
      viewBox="0 0 1391.73 527.57"
      role="img"
      aria-label="allígo"
      className={clsx('logo-road block h-auto', className)}
      onPointerEnter={replay}
      onAnimationEnd={(e) => { if ((e.target as Element).classList.contains('logo-lane-last')) playing.current = false; }}
    >
      <path fill="#22294F" d={WORDMARK} />
      {LANES.map((l, i) => (
        <g key={i}>
          <clipPath id={`${uid}-pave-${i}`}>
            <rect className="logo-pave" style={{ animationDelay: `${i * 120}ms` }} x="0" y="0" width="1391.73" height="395" />
          </clipPath>
          <clipPath id={`${uid}-bar-${i}`}><path d={l.bar} /></clipPath>
          <path fill="#FF4E45" d={l.bar} clipPath={`url(#${uid}-pave-${i})`} />
          <line
            className={clsx('logo-lane', i === LANES.length - 1 && 'logo-lane-last')}
            style={{ animationDelay: `${700 + i * 120}ms` }}
            x1={l.line[0]} y1={l.line[1]} x2={l.line[2]} y2={l.line[3]}
            stroke="#fff" strokeWidth="16" strokeLinecap="butt" strokeDasharray="44 46"
            clipPath={`url(#${uid}-bar-${i})`}
          />
        </g>
      ))}
    </svg>
  );
}
