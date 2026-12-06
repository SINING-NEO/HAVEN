import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { MovePad, type Stick } from "./MovePad";

function setup() {
  const stick = { current: { x: 0, z: 0 } as Stick };
  render(<MovePad stick={stick} />);
  return stick;
}

describe("MovePad", () => {
  it("moves only while a direction is held and stops on release", () => {
    const stick = setup();
    const forward = screen.getByRole("button", { name: "Walk forward" });

    fireEvent.pointerDown(forward);
    expect(stick.current).toEqual({ x: 0, z: -1 });
    fireEvent.pointerUp(forward);
    expect(stick.current).toEqual({ x: 0, z: 0 });

    fireEvent.pointerDown(screen.getByRole("button", { name: "Walk left" }));
    fireEvent.pointerCancel(screen.getByRole("button", { name: "Walk left" }));
    expect(stick.current).toEqual({ x: 0, z: 0 });
  });

  it("stops when focus leaves a held button", () => {
    const stick = setup();
    const right = screen.getByRole("button", { name: "Walk right" });
    fireEvent.pointerDown(right);
    expect(stick.current.x).toBe(1);
    fireEvent.blur(right);
    expect(stick.current).toEqual({ x: 0, z: 0 });
  });

  it("works from the keyboard with Space and Enter held and released", () => {
    const stick = setup();
    const back = screen.getByRole("button", { name: "Walk back" });
    fireEvent.keyDown(back, { key: " " });
    expect(stick.current.z).toBe(1);
    fireEvent.keyUp(back, { key: " " });
    expect(stick.current.z).toBe(0);
    fireEvent.keyDown(back, { key: "Enter" });
    expect(stick.current.z).toBe(1);
    fireEvent.keyUp(back, { key: "Enter" });
    expect(stick.current.z).toBe(0);
  });

  it("labels the group and blocks page scrolling while touching it", () => {
    setup();
    const group = screen.getByRole("group");
    expect(group.getAttribute("aria-label")).toMatch(/Release to stop/);
    expect(group.className).toMatch(/touch-none/);
  });

  it("wakes the demand renderer on a direction change, including release", () => {
    const onChange = vi.fn();
    const stick = { current: { x: 0, z: 0 } };
    render(<MovePad stick={stick} onChange={onChange} />);
    const right = screen.getByRole("button", { name: "Walk right" });
    fireEvent.keyDown(right, { key: "Enter" });
    fireEvent.keyDown(right, { key: "Enter", repeat: true });
    expect(onChange).toHaveBeenCalledTimes(1);
    fireEvent.keyUp(right, { key: "Enter" });
    fireEvent.blur(right);
    expect(onChange).toHaveBeenCalledTimes(2);
  });
});
