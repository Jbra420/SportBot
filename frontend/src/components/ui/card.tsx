import { cn } from "@/lib/utils";
import type { ComponentProps } from "react";
export function Card({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("surface-card", className)} {...props} />;
}
