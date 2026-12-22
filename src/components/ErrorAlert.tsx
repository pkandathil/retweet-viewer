import { ERROR_COPY } from "@/lib/errors";
import type { LookupErrorCode } from "@/lib/types";
import { AlertIcon } from "./icons";
import { cn } from "@/lib/cn";

export interface ErrorAlertProps {
  code: LookupErrorCode;
  className?: string;
}

export function ErrorAlert({ code, className }: ErrorAlertProps) {
  const { title, body } = ERROR_COPY[code];
  return (
    <div
      role="alert"
      className={cn(
        "flex items-start gap-3 rounded-[18px] border-2 border-ink bg-danger-surface px-4 py-3.5 text-left sm:gap-3.5 sm:rounded-[20px] sm:px-5 sm:py-4",
        className,
      )}
    >
      <AlertIcon size={22} className="mt-px flex-none" />
      <div className="flex flex-col gap-1 text-sm sm:text-[15px]">
        <p className="font-bold tracking-[0.04em] uppercase">{title}</p>
        <p className="leading-[1.45]">{body}</p>
      </div>
    </div>
  );
}
