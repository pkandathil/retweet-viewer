import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Dialog } from "./Dialog";

function renderDialog(open: boolean, onClose = vi.fn()) {
  const utils = render(
    <Dialog open={open} onClose={onClose} label="Example" layoutClassName="items-end">
      <p>Inside</p>
    </Dialog>,
  );
  return { ...utils, onClose };
}

// jsdom hides the contents of a closed <dialog> from role queries, so query with hidden: true.
const dialog = () => screen.getByRole("dialog", { hidden: true }) as HTMLDialogElement;

describe("Dialog", () => {
  it("renders nothing inside while closed", () => {
    renderDialog(false);
    expect(dialog().open).toBe(false);
    expect(screen.queryByText("Inside")).not.toBeInTheDocument();
  });

  it("opens as a modal with its label and content", () => {
    renderDialog(true);
    expect(dialog().open).toBe(true);
    expect(dialog()).toHaveAccessibleName("Example");
    expect(screen.getByText("Inside")).toBeInTheDocument();
  });

  it("closes when `open` turns false, without calling onClose", () => {
    const { rerender, onClose } = renderDialog(true);
    rerender(
      <Dialog open={false} onClose={onClose} label="Example">
        <p>Inside</p>
      </Dialog>,
    );
    expect(dialog().open).toBe(false);
    expect(onClose).not.toHaveBeenCalled();
  });

  it("calls onClose when the browser closes it (Escape)", () => {
    const { onClose } = renderDialog(true);
    fireEvent(dialog(), new Event("close"));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("calls onClose on a click around the content, not on the content", async () => {
    const { onClose } = renderDialog(true);
    await userEvent.click(screen.getByText("Inside"));
    expect(onClose).not.toHaveBeenCalled();

    await userEvent.click(screen.getByText("Inside").parentElement!);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("merges layoutClassName into the layout layer", () => {
    renderDialog(true);
    const layer = screen.getByText("Inside").parentElement!;
    expect(layer).toHaveClass("flex", "h-full", "items-end");
  });
});
