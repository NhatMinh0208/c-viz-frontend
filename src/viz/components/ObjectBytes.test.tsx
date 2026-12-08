import React from "react";
import { act, render, screen } from "@testing-library/react";
import ObjectBytes from "./ObjectBytes";

test("renders padded hex bytes in memory order, including a partial row", () => {
  render(<ObjectBytes bytes={[0, 1, 128, 255, 10]} format="hex" />);
  expect(screen.getByLabelText("Object bytes").textContent).toBe(
    "0x00000000: 00 01 80 FF\n0x00000004: 0A",
  );
});

test("switches the byte display to eight-digit binary", () => {
  const { rerender } = render(<ObjectBytes bytes={[0, 5, 255]} format="hex" />);
  rerender(<ObjectBytes bytes={[0, 5, 255]} format="binary" />);
  expect(screen.getByLabelText("Object bytes").textContent).toBe(
    "0x00000000: 00000000 00000101 11111111",
  );
});

test("handles empty byte arrays", () => {
  render(<ObjectBytes bytes={[]} format="hex" />);
  expect(screen.getByLabelText("Object bytes")).toHaveTextContent("No bytes");
});

test("updates bytes and removes old rows when stepping through snapshots", () => {
  const { rerender } = render(
    <ObjectBytes bytes={[1, 2, 3, 4, 5]} format="hex" />,
  );
  rerender(<ObjectBytes bytes={[6, 7, 8, 9, 10]} format="hex" />);
  expect(screen.getByLabelText("Object bytes").textContent).toBe(
    "0x00000000: 06 07 08 09\n0x00000004: 0A",
  );
  rerender(<ObjectBytes bytes={[255]} format="hex" />);
  expect(screen.getByLabelText("Object bytes").textContent).toBe(
    "0x00000000: FF",
  );
});

test("survives StrictMode remounts and hidden inspector removal", async () => {
  const height = jest
    .spyOn(HTMLElement.prototype, "offsetHeight", "get")
    .mockReturnValue(100);
  try {
    for (let i = 0; i < 3; i++) {
      const { unmount } = render(
        <React.StrictMode>
          <div hidden>
            <ObjectBytes bytes={[1, 2, 3, 4]} format="hex" />
          </div>
        </React.StrictMode>,
      );
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 20));
      });
      unmount();
    }
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
  } finally {
    height.mockRestore();
  }
});
