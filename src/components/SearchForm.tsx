"use client";

import { useId, type FormEvent } from "react";
import type { LookupErrorCode } from "@/lib/types";
import { ErrorAlert } from "./ErrorAlert";
import { ArrowRightIcon, LinkIcon } from "./icons";

export interface SearchFormProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: (value: string) => void;
  pending?: boolean;
  error?: LookupErrorCode | null;
}

export function SearchForm({ value, onChange, onSubmit, pending = false, error = null }: SearchFormProps) {
  const id = useId();
  const errorId = `${id}-error`;

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!pending) onSubmit(value);
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="flex w-full max-w-190 flex-col gap-2.5 text-left sm:flex-row sm:flex-wrap sm:gap-3"
    >
      <label htmlFor={id} className="text-[13px] sm:basis-full font-semibold tracking-[0.08em] uppercase">
        Post URL
      </label>
      <div className="flex min-h-14 items-center sm:grow-999 sm:basis-95 gap-2.5 rounded-full border-2 border-ink bg-surface px-4.5 focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-accent sm:min-h-15 sm:gap-3 sm:px-5.5">
        <LinkIcon size={20} className="flex-none text-ink-muted" />
        <input
          id={id}
          type="url"
          inputMode="url"
          autoComplete="off"
          spellCheck={false}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="https://x.com/user/status/…"
          aria-invalid={error === "invalid_url" || undefined}
          aria-describedby={error ? errorId : undefined}
          className="min-w-0 flex-1 border-0 bg-transparent py-4 font-mono text-[15px] font-medium text-ink outline-none placeholder:text-ink-muted/70 sm:py-4.5 sm:text-base"
        />
      </div>
      <button
        type="submit"
        aria-disabled={pending || undefined}
        className="flex min-h-14 flex-none cursor-pointer items-center justify-center gap-2.5 rounded-full border-0 bg-accent px-8 text-[15px] font-bold tracking-label whitespace-nowrap uppercase transition-[filter] hover:brightness-95 aria-disabled:cursor-progress aria-disabled:opacity-70 sm:min-h-15 sm:text-base"
      >
        {pending ? "Looking…" : "Find retweeters"}
        <ArrowRightIcon size={18} />
      </button>
      {error && (
        <div id={errorId} className="sm:basis-full">
          <ErrorAlert code={error} />
        </div>
      )}
    </form>
  );
}
