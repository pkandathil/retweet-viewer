import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/** Knows the custom tokens from globals.css that it can't infer by itself. */
const twMerge = extendTailwindMerge({
  extend: {
    theme: { tracking: ["label"] },
  },
});

/**
 * Joins class names and resolves Tailwind conflicts: when two classes set the
 * same property, the later one wins, so a `className` prop overrides defaults.
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
