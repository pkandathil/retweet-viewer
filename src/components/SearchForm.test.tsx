import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { ERROR_COPY } from "@/lib/errors";
import { SearchForm, type SearchFormProps } from "./SearchForm";

function Controlled(props: Partial<SearchFormProps>) {
  const [value, setValue] = useState(props.value ?? "");
  return <SearchForm onSubmit={() => {}} {...props} value={value} onChange={setValue} />;
}

describe("SearchForm", () => {
  it("labels the input", () => {
    render(<Controlled />);
    expect(screen.getByLabelText("Post URL")).toHaveAttribute("type", "url");
  });

  it("submits what was typed, with the button or Enter", async () => {
    const onSubmit = vi.fn();
    render(<Controlled onSubmit={onSubmit} />);
    const input = screen.getByLabelText("Post URL");

    await userEvent.type(input, "x.com/a/status/1");
    await userEvent.click(screen.getByRole("button", { name: /find retweeters/i }));
    await userEvent.type(input, "2{Enter}");

    expect(onSubmit.mock.calls).toEqual([["x.com/a/status/1"], ["x.com/a/status/12"]]);
  });

  it("doesn't submit again while pending, and says it's looking", async () => {
    const onSubmit = vi.fn();
    render(<Controlled value="x.com/a/status/1" onSubmit={onSubmit} pending />);
    const button = screen.getByRole("button", { name: /looking/i });
    expect(button).toHaveAttribute("aria-disabled", "true");

    await userEvent.click(button);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("shows the error and ties it to the input", () => {
    render(<Controlled error="no_retweets" />);
    const input = screen.getByLabelText("Post URL");
    const alert = screen.getByRole("alert");

    expect(alert).toHaveTextContent(ERROR_COPY.no_retweets.title);
    expect(input).toHaveAccessibleDescription(expect.stringContaining(ERROR_COPY.no_retweets.body));
    expect(input).not.toHaveAttribute("aria-invalid");
  });

  it("marks the input invalid only for a bad link", () => {
    render(<Controlled error="invalid_url" />);
    expect(screen.getByLabelText("Post URL")).toHaveAttribute("aria-invalid", "true");
  });

  it("shows no alert without an error", () => {
    render(<Controlled />);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Post URL")).not.toHaveAttribute("aria-describedby");
  });
});
