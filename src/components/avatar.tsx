import { initials } from "@/lib/utils";

const SIZES = { sm: "h-7 w-7 text-[10px]", md: "h-9 w-9 text-xs", lg: "h-12 w-12 text-sm" };

export function Avatar({
  name,
  src,
  size = "md",
  className,
}: {
  name: string;
  src?: string | null;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={src} alt={name} className={`${SIZES[size]} rounded-full object-cover ${className ?? ""}`} />
    );
  }
  return (
    <div
      className={`${SIZES[size]} flex shrink-0 items-center justify-center rounded-full bg-primary-soft font-semibold text-primary dark:text-indigo-300 ${className ?? ""}`}
      aria-hidden
    >
      {initials(name)}
    </div>
  );
}
