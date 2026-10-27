import { cn } from "@/lib/utils";
import type { ComponentProps } from "react";
export function Input({ className, ...props }: ComponentProps<"input">) {
  return (
    <input
      className={cn(
        "h-10 w-full rounded-lg border border-slate-700/80 bg-[#0d1524] px-3 text-sm text-slate-200 outline-none placeholder:text-slate-500 focus:border-blue-400 focus:ring-1 focus:ring-blue-400",
        className,
      )}
      {...props}
    />
  );
}
