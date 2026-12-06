import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { HelpProvider } from "../components/Help";
import type { LobbyRoom } from "../lib/types";
import { Lobby } from "./Lobby";

const mocks = vi.hoisted(() => ({
  loadLobby: vi.fn<() => Promise<LobbyRoom[]>>(),
  useSession: vi.fn(),
  signOut: vi.fn(),
}));
vi.mock("../lib/api", () => ({ loadLobby: mocks.loadLobby }));
vi.mock("../lib/session", () => ({ useSession: mocks.useSession }));

function member(id: string, isStaff = false) {
  return {
    ready: true, profileReady: true, configured: true,
    session: { user: { id } }, profile: { id, age_band: "y18_25", status: "active" },
    isStaff, signOut: mocks.signOut,
  };
}

const garden: LobbyRoom = {
  slug: "garden", name: "The Garden", purpose: "A quieter seat if you want to listen or be listened to.",
  capacity: 6, seats_taken: 5, is_open: true, cohort_closed: false, next_opens: null,
};
const cafe: LobbyRoom = {
  ...garden, slug: "cafe", name: "Cafe", purpose: "Arrive, talk to the host, or stay for a light chat.",
  capacity: 10, seats_taken: 2,
};

function pendingRooms() {
  let resolve!: (rooms: LobbyRoom[]) => void;
  const promise = new Promise<LobbyRoom[]>((done) => { resolve = done; });
  return { promise, resolve };
}

function view() {
  return <MemoryRouter><HelpProvider><Lobby /></HelpProvider></MemoryRouter>;
}

beforeEach(() => {
  mocks.loadLobby.mockReset();
  mocks.useSession.mockReset().mockReturnValue(member("a"));
  mocks.signOut.mockReset().mockResolvedValue(undefined);
});

describe("Lobby", () => {
  it("keeps the directory out of a paused account’s direct lobby route", () => {
    const user = member("a");
    mocks.useSession.mockReturnValue({ ...user, profile: { ...user.profile, status: "cohort_review" } });
    render(view());
    expect(screen.getByRole("status").textContent).toMatch(/paused/);
    expect(mocks.loadLobby).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Help and support lines" })).toBeTruthy();
  });
  it("groups open peer places first, keeps the published purposes and distinguishes the two Cafes", async () => {
    mocks.loadLobby.mockResolvedValue([
      { ...garden, is_open: false, next_opens: "2027-01-03T08:30:00Z" },
      cafe,
      { ...garden, slug: "lounge", name: "The Lounge", seats_taken: 6, is_open: true },
    ]);
    sessionStorage.setItem("haven-suggestion:a", "garden");
    render(view());

    await screen.findByRole("region", { name: "Open now" });
    expect(screen.getAllByRole("heading", { level: 2 }).map((node) => node.textContent)).toEqual([
      "Open now", "Currently unavailable",
    ]);
    const open = within(screen.getByRole("region", { name: "Open now" }));
    const peer = open.getByRole("link", { name: /Cafe Peer room/ });
    expect(peer.getAttribute("href")).toBe("/room/cafe");
    expect(within(peer).getByText(cafe.purpose)).toBeTruthy();
    expect(within(peer).getByText("8 seats free")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Cafe host" }).getAttribute("href")).toBe("/cafe");

    const unavailable = within(screen.getByRole("region", { name: "Currently unavailable" }));
    expect(unavailable.queryByRole("link")).toBeNull();
    const [closed, full] = unavailable.getAllByRole("listitem").map((item) => within(item));
    expect(closed.getByText(garden.purpose)).toBeTruthy();
    expect(closed.getByText("Not open now")).toBeTruthy();
    expect(closed.getByText("Suggested for you")).toBeTruthy();
    expect(closed.getByText(/Next scheduled window/)).toBeTruthy();
    expect(full.getByText("No free seats")).toBeTruthy();
  });

  it("withholds seats and opening times when a cohort is closed", async () => {
    mocks.loadLobby.mockResolvedValue([{ ...garden, cohort_closed: true, next_opens: "2027-01-03T08:30:00Z" }]);
    render(view());
    expect(await screen.findByText(/Peer rooms are closed for your age group/)).toBeTruthy();
    const unavailable = within(screen.getByRole("region", { name: "Currently unavailable" }));
    expect(unavailable.getByText("Closed for your age group")).toBeTruthy();
    expect(unavailable.queryByRole("link")).toBeNull();
    expect(unavailable.queryByText(/seat[s]? free|window/i)).toBeNull();
    expect(screen.queryByText(/15–17|18–25|guardian/i)).toBeNull();
    expect(screen.getByRole("button", { name: "Help and support lines" })).toBeTruthy();
  });

  it("shows loading, removes stale room actions on refresh, and recovers from a failed check", async () => {
    const first = pendingRooms();
    mocks.loadLobby.mockReturnValueOnce(first.promise)
      .mockRejectedValueOnce(new Error("internal-server-detail"))
      .mockResolvedValueOnce([{ ...garden, is_open: false }]);
    render(view());
    expect(screen.getByRole("status").textContent).toMatch(/Checking/);
    await act(async () => first.resolve([garden]));
    expect(screen.getByRole("link", { name: /The Garden.*1 seat free/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Refresh places" }));
    expect(screen.queryByRole("link", { name: /The Garden/ })).toBeNull();
    expect((await screen.findByRole("alert")).textContent).not.toContain("internal-server-detail");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Not open now")).toBeTruthy();
    expect(screen.queryByRole("link", { name: /The Garden/ })).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(mocks.loadLobby).toHaveBeenCalledTimes(3);
  });

  it("drops displayed rooms immediately on account change and ignores late responses", async () => {
    const second = pendingRooms();
    const third = pendingRooms();
    mocks.loadLobby.mockResolvedValueOnce([garden]).mockReturnValueOnce(second.promise).mockReturnValueOnce(third.promise);
    sessionStorage.setItem("haven-suggestion:a", "garden");
    sessionStorage.setItem("haven-suggestion", "cafe"); // Legacy, with no identifiable owner.
    const result = render(view());
    await screen.findByText("Suggested for you");

    mocks.useSession.mockReturnValue(member("b"));
    result.rerender(view());
    expect(screen.queryByText("The Garden")).toBeNull();
    expect(screen.getByRole("status").textContent).toMatch(/Checking/);
    mocks.useSession.mockReturnValue(member("c"));
    result.rerender(view());
    await act(async () => third.resolve([garden, cafe]));
    await act(async () => second.resolve([{ ...garden, name: "Previous account’s room" }]));
    expect(screen.getByRole("link", { name: /Cafe Peer room/ })).toBeTruthy();
    expect(screen.getByRole("link", { name: /The Garden/ })).toBeTruthy();
    expect(screen.queryByText("Previous account’s room")).toBeNull();
    expect(screen.queryByText("Suggested for you")).toBeNull();
  });

  it("waits for the matching profile before fetching rooms or showing staff navigation", async () => {
    mocks.loadLobby.mockResolvedValue([garden]);
    mocks.useSession.mockReturnValue({ ...member("a", true), session: { user: { id: "b" } } });
    const result = render(view());
    expect(screen.getByRole("status").textContent).toMatch(/Getting your places ready/);
    expect(mocks.loadLobby).not.toHaveBeenCalled();
    expect(screen.queryByRole("link", { name: "Moderator queue" })).toBeNull();
    mocks.useSession.mockReturnValue(member("b"));
    result.rerender(view());
    expect(await screen.findByRole("link", { name: /The Garden/ })).toBeTruthy();
  });

  it("keeps an empty lobby usable and exposes the moderator route only to staff", async () => {
    mocks.loadLobby.mockResolvedValue([]);
    const result = render(view());
    expect(await screen.findByText(/No peer rooms are listed/)).toBeTruthy();
    const nav = within(screen.getByRole("navigation", { name: "Your account" }));
    expect(nav.getByRole("link", { name: "Settings" }).getAttribute("href")).toBe("/settings");
    expect(nav.getByRole("link", { name: "Your reports" }).getAttribute("href")).toBe("/reports");
    expect(nav.getByRole("link", { name: "Your progress" }).getAttribute("href")).toBe("/progress");
    expect(nav.queryByRole("link", { name: "Moderator queue" })).toBeNull();
    mocks.useSession.mockReturnValue(member("a", true));
    result.rerender(view());
    expect(nav.getByRole("link", { name: "Moderator queue" }).getAttribute("href")).toBe("/staff");
    fireEvent.click(nav.getByRole("button", { name: "Sign out" }));
    expect(mocks.signOut).toHaveBeenCalledOnce();
  });
});
