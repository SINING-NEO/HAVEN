import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { HelpProvider } from "../components/Help";
import type { Profile } from "../lib/types";
import { Cafe } from "./Cafe";

const api = vi.hoisted(() => ({
  keepPreference: vi.fn(),
  loadLobby: vi.fn(),
  noteCafeOpened: vi.fn(),
  sendBaristaTurn: vi.fn(),
  startBarista: vi.fn(),
}));
const member = vi.hoisted(() => ({ profile: {} as Profile }));
vi.mock("../lib/api", () => api);
vi.mock("../lib/session", () => ({
  useSession: () => ({ ready: true, profileReady: true, configured: true, session: {}, profile: member.profile }),
}));

function renderCafe() {
  return render(
    <MemoryRouter initialEntries={["/cafe"]}>
      <HelpProvider>
        <Routes>
          <Route path="/cafe" element={<Cafe />} />
          <Route path="/lobby" element={<h1>Places list</h1>} />
        </Routes>
      </HelpProvider>
    </MemoryRouter>,
  );
}

const started = {
  session_id: "host-1",
  messages: [{ id: "welcome", role: "host", body: "Welcome, Wren.", created_at: "" }],
  suggest_slug: null,
};

beforeEach(() => {
  for (const fn of Object.values(api)) fn.mockReset();
  member.profile = { id: "me", pseudonym: "Wren", age_band: "y18_25", avatar_key: "harbor", status: "active" };
  api.noteCafeOpened.mockResolvedValue(undefined);
  api.startBarista.mockResolvedValue(started);
  api.loadLobby.mockResolvedValue([]);
});

describe("Cafe", () => {
  it("lets a new member browse before the automated host has loaded or received a reply", async () => {
    api.startBarista.mockReturnValue(new Promise(() => {}));
    renderCafe();
    const peers = screen.getByRole("region", { name: "Peer places" });
    const host = screen.getByRole("region", { name: "Cafe host" });
    expect(peers.compareDocumentPosition(host) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(host).getByText("Optional")).toBeTruthy();
    expect(within(host).getByText(/host is automated/i)).toBeTruthy();
    expect(within(host).getByRole("status").textContent).toMatch(/Opening/);
    fireEvent.click(within(peers).getByRole("link", { name: "Browse places" }));
    expect(await screen.findByRole("heading", { name: "Places list" })).toBeTruthy();
    expect(api.sendBaristaTurn).not.toHaveBeenCalled();
    expect(api.keepPreference).not.toHaveBeenCalled();
  });

  it("lets a returning member with frozen points skip the host without opening a session", async () => {
    member.profile.cafe_opened_at = "2026-12-01";
    member.profile.status = "points_frozen";
    renderCafe();
    expect(screen.getByRole("button", { name: "Talk with the host" })).toBeTruthy();
    fireEvent.click(screen.getByRole("link", { name: "Browse places" }));
    expect(await screen.findByRole("heading", { name: "Places list" })).toBeTruthy();
    expect(api.startBarista).not.toHaveBeenCalled();
    expect(api.sendBaristaTurn).not.toHaveBeenCalled();
  });

  it("lets returning members open the host, choose a quick reply, and keep a visit preference", async () => {
    member.profile.cafe_opened_at = "2026-12-01";
    api.sendBaristaTurn.mockResolvedValue({ say: "There’s a seat in the Garden.", suggest_slug: "garden", ask_to_keep: true });
    api.loadLobby.mockResolvedValue([{ slug: "garden", is_open: true }]);
    api.keepPreference.mockResolvedValue({ suggest_slug: "garden" });
    renderCafe();
    fireEvent.click(screen.getByRole("button", { name: "Talk with the host" }));
    fireEvent.click(await screen.findByRole("button", { name: "Supporting others" }));
    expect(api.sendBaristaTurn).toHaveBeenCalledWith("host-1", "", "support");
    const suggestion = await screen.findByRole("link", { name: "The Garden is one option" });
    expect(suggestion.getAttribute("href")).toBe("/room/garden");
    fireEvent.click(screen.getByRole("checkbox", { name: /Happy to listen/ }));
    fireEvent.click(screen.getByRole("button", { name: "Keep it for this visit" }));
    expect(api.keepPreference).toHaveBeenCalledWith("host-1", "support", true);
    await waitFor(() => expect(sessionStorage.getItem("haven-listen:me")).toBe("1"));
    expect(sessionStorage.getItem("haven-suggestion:me")).toBe("garden");
    expect(screen.getByRole("link", { name: "Browse places" })).toBeTruthy();
  });

  it("keeps the places list available when a host suggestion is closed", async () => {
    api.sendBaristaTurn.mockResolvedValue({ say: "The Lounge is one option.", suggest_slug: "lounge" });
    api.loadLobby.mockResolvedValue([{ slug: "lounge", is_open: false }]);
    renderCafe();
    fireEvent.click(await screen.findByRole("button", { name: "Casual conversation" }));
    expect(await screen.findByText("The Lounge is one option.")).toBeTruthy();
    expect(api.loadLobby).toHaveBeenCalled();
    expect(screen.queryByRole("link", { name: /The Lounge/ })).toBeNull();
    expect(screen.getByRole("link", { name: "Browse places" }).getAttribute("href")).toBe("/lobby");
  });

  it("keeps browsing available when the host fails to open", async () => {
    api.startBarista.mockRejectedValue(new Error("Failed to fetch"));
    renderCafe();
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Browse places" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Try the host again" })).toBeTruthy();
  });

  it.each(["cohort_review", "age_ineligible", "suspended", "banned"] as const)(
    "explains paused access to a returning %s member without offering a peer place",
    (status) => {
      member.profile.status = status;
      member.profile.cafe_opened_at = "2026-12-01";
      renderCafe();
      expect(screen.getByRole("status").textContent).toMatch(/Peer places are paused/);
      expect(screen.queryByRole("link", { name: "Browse places" })).toBeNull();
      expect(screen.getByRole("link", { name: "Account settings" })).toBeTruthy();
      expect(screen.getByRole("button", { name: "Help and support lines" })).toBeTruthy();
    },
  );

  it("opens Help on a safety signpost and does not restore peer entry when the host restarts", async () => {
    api.sendBaristaTurn.mockResolvedValue({ say: "You can use Help.", crisis_signpost: true, cohort_review: true, end: true });
    renderCafe();
    const input = await screen.findByRole("textbox", { name: "Message the host" });
    fireEvent.change(input, { target: { value: "A test message." } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(await screen.findByRole("dialog", { name: "Talk to someone now" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.getByRole("status").textContent).toMatch(/checks your age group/);
    fireEvent.click(screen.getByRole("button", { name: "Talk to the host again" }));
    expect(await screen.findByRole("textbox", { name: "Message the host" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: /places/ })).toBeNull();
    expect(screen.getByRole("status").textContent).toMatch(/Peer places are paused/);
  });
});
