import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { HelpProvider } from "../components/Help";
import { Enter } from "./Enter";
import { Name } from "./Name";
import { Welcome } from "./Welcome";

const state = vi.hoisted(() => ({ member: null as { user: { id: string } } | null }));
vi.mock("../lib/session", () => ({
  useSession: () => ({ session: state.member, configured: true, ready: true, profileReady: true, profile: null }),
}));

function visit(path: string) {
  return render(<MemoryRouter initialEntries={[path]}><HelpProvider><Routes>
    <Route path="/" element={<Welcome />} />
    <Route path="/enter" element={<Enter />} />
    <Route path="/name" element={<Name />} />
  </Routes></HelpProvider></MemoryRouter>);
}

beforeEach(() => { state.member = null; });

describe("arrival", () => {
  it("offers sign-in or independent help without needing an account", () => {
    visit("/");
    expect(screen.getByRole("link", { name: /immediate danger/ }).getAttribute("href")).toBe("tel:995");
    fireEvent.click(screen.getByRole("link", { name: /Continue to sign in/ }));
    expect(screen.getByRole("textbox", { name: "Email" })).toBeTruthy();
    expect(screen.getByText("1. Sign in").getAttribute("aria-current")).toBe("step");
  });

  it("does not accept someone else’s draft, or proceed until band and notices are chosen", () => {
    state.member = { user: { id: "new-member" } };
    sessionStorage.setItem("haven-onboarding:other", '{"ageBand":"y18_25","version":"test"}');
    visit("/name");
    const next = screen.getByRole<HTMLButtonElement>("button", { name: /Continue to name/ });
    expect(next.disabled).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "15–17" }));
    expect(screen.getByText(/You will not be placed with/)).toBeTruthy();
    expect(next.disabled).toBe(true);
    for (const box of screen.getAllByRole("checkbox")) fireEvent.click(box);
    fireEvent.click(next);
    expect(screen.getByRole("heading", { name: "Choose a name" })).toBeTruthy();
    expect(screen.getByText("3. Name & avatar").getAttribute("aria-current")).toBe("step");
    expect(sessionStorage.getItem("haven-onboarding:new-member")).toContain("y15_17");
  });

  it("opens Help without losing the form and returns keyboard focus when dismissed", () => {
    visit("/enter");
    const field = screen.getByRole("textbox", { name: "Email" }) as HTMLInputElement;
    fireEvent.change(field, { target: { value: "local@example.invalid" } });
    const trigger = screen.getByRole("button", { name: "Help and support lines" });
    trigger.focus();
    fireEvent.click(trigger);
    const sheet = within(screen.getByRole("dialog"));
    const close = sheet.getByRole("button", { name: "Close" });
    expect(document.activeElement).toBe(close);
    fireEvent.keyDown(close, { key: "Tab", shiftKey: true });
    const moh = sheet.getByRole("link", { name: /from MOH/ });
    expect(document.activeElement).toBe(moh);
    fireEvent.keyDown(moh, { key: "Tab" });
    expect(document.activeElement).toBe(close);
    fireEvent.keyDown(close, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(trigger);
    expect(field.value).toBe("local@example.invalid");
  });
});
