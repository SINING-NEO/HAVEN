import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HelpProvider } from "../components/Help";
import type { Presence } from "../lib/types";
import { Room } from "./Room";

const realtime = vi.hoisted(() => ({ status: null as null | ((status: string) => void) }));

const api = vi.hoisted(() => ({
  acknowledge: vi.fn(),
  blockUser: vi.fn(),
  heartbeat: vi.fn(),
  joinRoom: vi.fn(),
  leaveRoom: vi.fn(),
  loadAckCandidates: vi.fn(),
  loadMessages: vi.fn(),
  loadPresence: vi.fn(),
  reportUser: vi.fn(),
  sendMessage: vi.fn(),
}));

vi.mock("../lib/api", () => api);

vi.mock("../lib/session", () => ({
  useSession: () => ({
    ready: true,
    profileReady: true,
    configured: true,
    session: {},
    profile: { id: "me", pseudonym: "Wren", avatar_key: "harbor", age_band: "y18_25", status: "active" },
  }),
}));

vi.mock("../lib/supabase", () => {
  const channel = {
    on: () => channel,
    subscribe: (callback: (status: string) => void) => {
      realtime.status = callback;
      return channel;
    },
  };
  return {
    supabase: {
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: () =>
              Promise.resolve({ data: { id: "room-1", name: "The Lounge", purpose: "Casual company." } }),
          }),
        }),
      }),
      channel: () => channel,
      removeChannel: () => Promise.resolve(),
    },
  };
});

vi.mock("../space/PlaceSpace", () => ({
  PlaceSpace: ({ paused }: { paused: boolean }) => <div data-paused={paused}>room view</div>,
}));

const PEOPLE: Presence[] = [
  { visit_id: "visit-1", user_id: "me", pseudonym: "Wren", avatar_key: "harbor", listening_badge: false, last_heartbeat_at: "" },
  { visit_id: "visit-9", user_id: "rook", pseudonym: "Rook", avatar_key: "kettle", listening_badge: true, last_heartbeat_at: "" },
];

const PAUSED = "Peer places are paused on this account. You can still use Help.";

function setOnline(value: boolean) {
  Object.defineProperty(window.navigator, "onLine", { value, configurable: true });
}

function renderRoom() {
  return render(
    <MemoryRouter initialEntries={["/room/lounge"]}>
      <HelpProvider>
        <Routes>
          <Route path="/room/:slug" element={<Room />} />
          <Route path="/lobby" element={<p>Places list</p>} />
        </Routes>
      </HelpProvider>
    </MemoryRouter>,
  );
}

async function enter() {
  const view = renderRoom();
  await screen.findByLabelText("Message");
  // Heartbeat listens for visibility after the visit is painted. Flush that effect
  // so a test can background the tab without racing the subscription.
  await act(async () => {});
  return view;
}

function type(text: string) {
  fireEvent.change(screen.getByLabelText("Message"), { target: { value: text } });
}

beforeEach(() => {
  sessionStorage.setItem("haven-norms-lounge", "1");
  setOnline(true);
  realtime.status = null;
  for (const fn of Object.values(api)) fn.mockReset();
  api.joinRoom.mockResolvedValue({ visit_id: "visit-1", slug: "lounge" });
  api.heartbeat.mockResolvedValue(undefined);
  api.leaveRoom.mockResolvedValue(undefined);
  api.loadMessages.mockResolvedValue([]);
  api.loadPresence.mockResolvedValue(PEOPLE);
  api.loadAckCandidates.mockResolvedValue([]);
});

afterEach(() => {
  setOnline(true);
});

describe("Room", () => {
  it("shows Help, Leave, the people list, and the composer once inside", async () => {
    await enter();
    expect(screen.getByRole("button", { name: "Help and support lines" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Leave" })).toBeTruthy();
    expect(await screen.findByRole("button", { name: /Rook/ })).toBeTruthy();
    expect(screen.getByText("Happy to listen")).toBeTruthy();
  });

  it("unmounts and restores only the view, keeping the same visit, people, conversation and draft", async () => {
    api.loadMessages.mockResolvedValue([{ id: "m1", user_id: "rook", pseudonym: "Rook", body: "Good evening." }]);
    await enter();
    const scene = await screen.findByText("room view");
    const toggle = screen.getByRole("button", { name: "Hide room view", expanded: true });
    const panel = document.getElementById(toggle.getAttribute("aria-controls")!)!;
    const conversation = screen.getByRole("heading", { name: "Peer conversation" });
    expect(screen.getByRole("link", { name: "Jump to conversation" }).getAttribute("href")).toBe(`#${conversation.id}`);
    expect(panel.contains(scene)).toBe(true);
    type("A quiet hello.");
    toggle.focus();
    fireEvent.click(toggle);

    expect(screen.getByRole("button", { name: "Show room view", expanded: false })).toBe(document.activeElement);
    expect(panel.hidden).toBe(true);
    expect(scene.isConnected).toBe(false);
    expect(screen.queryByText(/direction buttons/)).toBeNull();
    expect(screen.getByRole("list", { name: "People here" }).textContent).toContain("Rook");
    expect(screen.getByRole("list", { name: "Peer conversation" }).textContent).toContain("Good evening.");
    fireEvent.click(screen.getByRole("button", { name: "Help and support lines" }));
    expect(screen.getByRole("dialog", { name: "Talk to someone now" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.getByRole("button", { name: "Leave" })).toBeTruthy();

    fireEvent.click(toggle);
    expect(screen.getByRole("button", { name: "Hide room view", expanded: true })).toBe(toggle);
    expect(await screen.findByText("room view")).not.toBe(scene);
    expect(screen.getByText(/direction buttons/)).toBeTruthy();
    expect((screen.getByLabelText("Message") as HTMLTextAreaElement).value).toBe("A quiet hello.");
    expect(api.joinRoom).toHaveBeenCalledTimes(1);
    expect(api.leaveRoom).not.toHaveBeenCalled();
  });

  it("keeps scene movement paused for Help, norms and person details", async () => {
    await enter();
    const scene = await screen.findByText("room view");
    for (const name of ["Help and support lines", "How we treat each other", /Rook/]) {
      fireEvent.click(screen.getByRole("button", { name }));
      expect(scene.dataset.paused).toBe("true");
      fireEvent.click(screen.getByRole("button", { name: "Close" }));
      expect(scene.dataset.paused).toBe("false");
    }
  });

  it("does not describe an empty place before the first feed arrives", async () => {
    let providePeople!: (people: Presence[]) => void;
    api.loadPresence.mockReturnValue(new Promise<Presence[]>((resolve) => { providePeople = resolve; }));
    await enter();
    expect(screen.getByText(/Loading people and messages/)).toBeTruthy();
    expect(screen.queryByText(/No one else is here/)).toBeNull();
    expect(screen.queryByText(/No messages yet/)).toBeNull();
    await act(async () => providePeople([PEOPLE[0]]));
    expect(screen.getByText(/No one else is here/)).toBeTruthy();
    expect(screen.getByText(/No messages yet/)).toBeTruthy();
  });

  it("shows the cohort closure with a route back to the Cafe, not a room or composer", async () => {
    api.joinRoom.mockRejectedValue(new Error("cohort_closed"));
    renderRoom();
    expect(await screen.findByText(/Rooms for ages 15–17 are not open yet/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Back to the Cafe" }).getAttribute("href")).toBe("/cafe");
    expect(screen.queryByRole("button", { name: /room view/i })).toBeNull();
    expect(screen.queryByLabelText("Message")).toBeNull();
    expect(screen.getByRole("button", { name: "Help and support lines" })).toBeTruthy();
  });

  it("keeps the draft and does not claim success when a send fails", async () => {
    api.sendMessage.mockRejectedValue(new Error("Failed to fetch"));
    await enter();
    type("Glad to be here.");
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    expect((await screen.findByRole("alert")).textContent).toBe(
      "Could not send that. Your message is still in the box.",
    );
    expect((screen.getByLabelText("Message") as HTMLTextAreaElement).value).toBe("Glad to be here.");
  });

  it("refuses to send while offline without calling the server", async () => {
    await enter();
    setOnline(false);
    type("Hello.");
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    expect((await screen.findByRole("alert")).textContent).toBe("You’re offline. This message stays in the box.");
    expect(api.sendMessage).not.toHaveBeenCalled();
    expect((screen.getByLabelText("Message") as HTMLTextAreaElement).value).toBe("Hello.");
    setOnline(true);
    act(() => {
      window.dispatchEvent(new Event("online"));
    });
    await waitFor(() => expect(screen.queryByText("You’re offline. This message stays in the box.")).toBeNull());
    expect((screen.getByLabelText("Message") as HTMLTextAreaElement).value).toBe("Hello.");
  });

  it("rejoins once and keeps the draft when a send finds the seat gone", async () => {
    api.sendMessage.mockRejectedValue(new Error("visit_missing"));
    await enter();
    api.joinRoom.mockResolvedValue({ visit_id: "visit-2", slug: "lounge" });
    type("Still here?");
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    expect((await screen.findByRole("alert")).textContent).toMatch(/You were reconnected/);
    expect(api.joinRoom).toHaveBeenCalledTimes(2);
    expect((screen.getByLabelText("Message") as HTMLTextAreaElement).value).toBe("Still here?");
  });

  it("keeps the report dialog and note open, with no thanks, when a report fails", async () => {
    api.reportUser.mockRejectedValue(new Error("Failed to fetch"));
    await enter();
    fireEvent.click(await screen.findByRole("button", { name: /Rook/ }));
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "spam" } });
    const note = screen.getAllByRole("textbox").find((box) => box.getAttribute("maxlength") === "500")!;
    fireEvent.change(note, { target: { value: "Repeated links." } });
    fireEvent.click(screen.getByRole("button", { name: "Send report" }));
    expect((await screen.findByRole("alert")).textContent).toMatch(/The report didn’t send/);
    expect(screen.queryByText(/A person on the team will look at this/)).toBeNull();
    expect((note as HTMLTextAreaElement).value).toBe("Repeated links.");
    expect(screen.getByRole("dialog")).toBeTruthy();
  });

  it("shows thanks only after the report is accepted", async () => {
    api.reportUser.mockResolvedValue("report-1");
    await enter();
    fireEvent.click(await screen.findByRole("button", { name: /Rook/ }));
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "harassment" } });
    fireEvent.click(screen.getByRole("button", { name: "Send report" }));
    expect(await screen.findByText(/A person on the team will look at this/)).toBeTruthy();
    expect(api.reportUser).toHaveBeenCalledWith(
      expect.objectContaining({ reportedId: "rook", category: "harassment", roomId: "room-1" }),
    );
  });

  it("keeps the dialog open with an error when a block fails", async () => {
    api.blockUser.mockRejectedValue(new Error("Failed to fetch"));
    await enter();
    fireEvent.click(await screen.findByRole("button", { name: /Rook/ }));
    fireEvent.click(screen.getByRole("button", { name: "Block" }));
    expect((await screen.findByRole("alert")).textContent).toMatch(/That didn’t go through/);
    expect(screen.queryByText("You won’t see each other here.")).toBeNull();
    expect(screen.getByRole("dialog")).toBeTruthy();
  });

  it("says when live updates pause and clears it when the channel is back", async () => {
    await enter();
    await waitFor(() => expect(realtime.status).not.toBeNull());
    act(() => realtime.status!("CHANNEL_ERROR"));
    expect(await screen.findByText(/Live updates are paused/)).toBeTruthy();
    act(() => realtime.status!("SUBSCRIBED"));
    await waitFor(() => expect(screen.queryByText(/Live updates are paused/)).toBeNull());
  });

  it("rejoins once, without a second seat, when a heartbeat finds the seat gone", async () => {
    await enter();
    api.heartbeat.mockRejectedValueOnce(new Error("visit_missing"));
    api.joinRoom.mockResolvedValue({ visit_id: "visit-2", slug: "lounge" });
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await waitFor(() => expect(api.joinRoom).toHaveBeenCalledTimes(2));
    expect(api.joinRoom).toHaveBeenLastCalledWith("lounge", false);
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await waitFor(() => expect(api.heartbeat).toHaveBeenLastCalledWith("visit-2"));
    expect(api.joinRoom).toHaveBeenCalledTimes(2);
  });

  it("pauses the room but keeps Help and Leave when the account is no longer eligible", async () => {
    await enter();
    api.heartbeat.mockRejectedValueOnce(new Error("not_active"));
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(await screen.findByText(PAUSED)).toBeTruthy();
    expect(screen.queryByLabelText("Message")).toBeNull();
    expect(screen.getByRole("button", { name: "Help and support lines" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Leave" })).toBeTruthy();
  });

  it("does not poll or heartbeat while offline, and catches up when back online", async () => {
    await enter();
    setOnline(false);
    api.loadMessages.mockClear();
    api.heartbeat.mockClear();
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(api.heartbeat).not.toHaveBeenCalled();
    setOnline(true);
    act(() => {
      window.dispatchEvent(new Event("online"));
    });
    await waitFor(() => expect(api.heartbeat).toHaveBeenCalledWith("visit-1"));
    await waitFor(() => expect(api.loadMessages).toHaveBeenCalled());
  });

  it("releases the seat when the page is left without the Leave button", async () => {
    const view = await enter();
    view.unmount();
    expect(api.leaveRoom).toHaveBeenCalledWith("visit-1");
  });

  it("Leave releases the seat once and returns to places", async () => {
    await enter();
    fireEvent.click(screen.getByRole("button", { name: "Leave" }));
    expect(await screen.findByText("Places list")).toBeTruthy();
    expect(api.leaveRoom).toHaveBeenCalledTimes(1);
    expect(api.leaveRoom).toHaveBeenCalledWith("visit-1");
  });
});
