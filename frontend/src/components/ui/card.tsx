import { cn } from "@/lib/utils";
import type { ComponentProps } from "react";
export function Card({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "rounded-xl border border-white/[.07] bg-[#111a2b]",
        className,
      )}
      {...props}
    />
  );
}
