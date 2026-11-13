
"use client";

import * as React from "react";
import * as ProgressPrimitive from "@radix-ui/react-progress";

import { cn } from "@/lib/utils";

const Progress = React.forwardRef<
  React.ElementRef<typeof ProgressPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof ProgressPrimitive.Root>
>(({ className, value, max = 100, ...props }, ref) => {
  const safeMax =
    Number.isFinite(max) && max > 0 ? max : 100;

  const safeValue =
    value == null
      ? null
      : Number.isFinite(value)
        ? Math.min(safeMax, Math.max(0, value))
        : 0;

  const percentage =
    safeValue === null ? null : (safeValue / safeMax) * 100;

  return (
    <ProgressPrimitive.Root
      ref={ref}
      value={safeValue}
      max={safeMax}
      className={cn(
        "relative h-3 w-full overflow-hidden rounded-full bg-secondary",
        className
      )}
      {...props}
    >
      <ProgressPrimitive.Indicator
        className={cn(
          "h-full rounded-full bg-primary transition-[transform] duration-300 ease-out motion-reduce:transition-none",
          percentage === null
            ? "w-1/3 animate-pulse opacity-80"
            : "w-full"
        )}
        style={{
          transform:
            percentage === null
              ? "translateX(0)"
              : `translateX(-${100 - percentage}%)`,
        }}
      />
    </ProgressPrimitive.Root>
  );
});

Progress.displayName = ProgressPrimitive.Root.displayName;

export { Progress };
