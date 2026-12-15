import Link from "next/link";
import { cn } from "@/lib/utils";

interface GenreBadgeProps {
  name: string;
  slug?: string;
  active?: boolean;
  className?: string;
}

export function GenreBadge({ name, slug, active, className }: GenreBadgeProps) {
  const classes = cn(
    "inline-flex items-center rounded-full border px-3 py-1 text-xs font-medium transition-all",
    active
      ? "border-[#9B5CFF] bg-[#9B5CFF] text-white shadow-[0_0_15px_rgba(155,92,255,0.4)]"
      : "border-[#232334] bg-[#12121B] text-[#9292A5] hover:border-[#9B5CFF]/50 hover:text-white",
    className
  );

  if (slug) {
    return (
      <Link href={`/explore?genre=${slug}`} className={classes}>
        {name}
      </Link>
    );
  }

  return <span className={classes}>{name}</span>;
}
