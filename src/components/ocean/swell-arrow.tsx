const SOLID_ARROW = "M12 2.2 21 12h-5.7v9.8H8.7V12H3z";
const THIN_ARROW = "M12 3.4 19.2 12h-4.1v8.4H8.9V12H4.8z";

export function SwellArrow({
  degrees,
  size = 18,
  thin = false,
  className = "text-foreground",
}: {
  degrees: number;
  size?: number;
  thin?: boolean;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className={`shrink-0 ${className}`}
      style={{ transform: `rotate(${degrees + 180}deg)` }}
      aria-hidden
    >
      <path fill="currentColor" d={thin ? THIN_ARROW : SOLID_ARROW} />
    </svg>
  );
}
