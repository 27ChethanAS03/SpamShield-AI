export function BrandMark({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M14 2.5L4.5 6.5V13.2C4.5 19.3 8.55 24.45 14 26C19.45 24.45 23.5 19.3 23.5 13.2V6.5L14 2.5Z"
        className="fill-violet-600/15 stroke-violet-600 dark:fill-violet-400/15 dark:stroke-violet-400"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <path
        d="M10.2 14.2L12.9 16.9L18.2 11.2"
        className="stroke-violet-600 dark:stroke-violet-300"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
