import type { SVGProps } from 'react';

const paths: Record<string, string> = {
  calendar: 'M4 5h16v16H4zM8 3v4M16 3v4M4 10h16M9 15l2 2 4-4',
  star: 'M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4 6.1 20.5l1.2-6.5-4.8-4.6 6.6-.9z',
  home: 'M3 10.5L12 3l9 7.5V21h-6v-6H9v6H3z',
  library: 'M4 4h6v16H4zM11 4h5v16h-5zM17.5 5l3 .8-3.3 14-3-.8z',
  paw: 'M7 13c-1.7 0-3-1.6-3-3.6S5.2 6 7 6s3 1.4 3 3.4S8.7 13 7 13zm10 0c-1.7 0-3-1.6-3-3.6S15.2 6 17 6s3 1.4 3 3.4S18.7 13 17 13zM5 17c0-2 1.6-3.4 3.5-3.4 1 0 1.8.4 2.5.4s1.5-.4 2.5-.4c1.9 0 3.5 1.4 3.5 3.4 0 1.7-1.4 3-3.2 3-1.1 0-1.8-.5-2.8-.5s-1.7.5-2.8.5C6.4 20 5 18.7 5 17z',
  growth: 'M4 20V12h4v8zM10 20V7h4v13zM16 20v-6h4v6zM3 20h18',
  parent: 'M12 12a4 4 0 100-8 4 4 0 000 8zm-7 9c0-3.3 3.1-6 7-6s7 2.7 7 6H5z',
  lock: 'M6 10V7a6 6 0 1112 0v3M5 10h14v11H5z',
  globe: 'M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z',
  book: 'M4 5.5C6.5 4 9.5 4 12 5.5 14.5 4 17.5 4 20 5.5V19c-2.5-1.5-5.5-1.5-8 0-2.5-1.5-5.5-1.5-8 0zM12 5.5V19',
  math: 'M5 6h6M8 3v6M14 18h6M14 6l6 6M20 6l-6 6M4 16l4 4M8 16l-4 4',
  flask: 'M9 3h6M10 3v6l-5 9a2 2 0 001.7 3h10.6a2 2 0 001.7-3l-5-9V3M7.5 15h9',
  play: 'M8 5l11 7-11 7z',
  check: 'M4 12.5l5 5L20 6.5',
  back: 'M15 5l-7 7 7 7',
  plus: 'M12 5v14M5 12h14',
  download: 'M12 3v12m0 0l-4-4m4 4l4-4M4 18v3h16v-3',
  upload: 'M12 21V9m0 0l-4 4m4-4l4 4M4 6V3h16v3',
  warning: 'M12 3L2 20h20zM12 9v5M12 17h.01',
  water: 'M12 3c3 4.5 6 8 6 11a6 6 0 11-12 0c0-3 3-6.5 6-11z',
  milk: 'M7 8h10l1 12H6zM8 8V4h8v4',
  apple: 'M12 7c-3-2-7 0-7 5 0 4 2.5 8 5 8 1 0 1.5-.5 2-.5s1 .5 2 .5c2.5 0 5-4 5-8 0-5-4-7-7-5zM12 7c0-2 1-3.5 2.5-4',
  sandwich: 'M4 11l8-6 8 6H4zM4 14h16v2H4zM4 18h16v3H4z',
  fish: 'M3 12c3-4 8-5 13 0-5 5-10 4-13 0zm13 0l5-4v8zM8 11h.01',
  cake: 'M4 13h16v8H4zM6 13V9h12v4M12 4v3M8 5v2M16 5v2M4 21h16',
  close: 'M6 6l12 12M18 6L6 18',
  refresh: 'M20 11a8 8 0 10-2 6M20 4v7h-7',
  palette: 'M12 3a9 9 0 100 18h1.5a2.5 2.5 0 001.6-4.4 1.8 1.8 0 01.6-3.1H18a3 3 0 003-3A9 9 0 0012 3zM7.5 11h.01M10 7.5h.01M15 7.5h.01M17.5 11h.01',
  checkCircle: 'M12 3a9 9 0 100 18 9 9 0 000-18zm-4 9l3 3 5-6',
};

interface IconProps extends SVGProps<SVGSVGElement> {
  name: string;
  size?: number;
}

export function Icon({ name, size = 22, ...props }: IconProps) {
  const d = paths[name] ?? paths.star;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d={d} />
    </svg>
  );
}
