import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ERROR_COPY } from "@/lib/errors";
import type { LookupErrorCode } from "@/lib/types";
import { ErrorAlert } from "./ErrorAlert";

describe("ErrorAlert", () => {
  it.each(Object.keys(ERROR_COPY) as LookupErrorCode[])("shows the title and body for %s", (code) => {
    render(<ErrorAlert code={code} />);
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent(ERROR_COPY[code].title);
    expect(alert).toHaveTextContent(ERROR_COPY[code].body);
  });

  it("lets className override its own classes", () => {
    render(<ErrorAlert code="unknown" className="px-8" />);
    const alert = screen.getByRole("alert");
    expect(alert).toHaveClass("px-8");
    expect(alert).not.toHaveClass("px-4");
  });
});
