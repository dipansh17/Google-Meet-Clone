import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import App from "./App";

jest.mock("@livekit/components-react", () => ({
  LiveKitRoom: ({ children }) => <div data-testid="livekit-room">{children}</div>,
  VideoConference: () => <div data-testid="video-conference" />,
  StartAudio: () => null,
  useParticipants: () => [{ identity: "host-1", name: "Meeting host" }],
  useRoomContext: () => ({ disconnect: jest.fn() }),
}));

jest.mock("@livekit/components-styles", () => ({}));

beforeEach(() => {
  global.fetch = jest.fn();
});

afterEach(() => {
  jest.resetAllMocks();
});

test("renders Meetify foyer with primary room actions and mechanics ledger", () => {
  render(
    <MemoryRouter initialEntries={["/"]}>
      <App />
    </MemoryRouter>
  );

  expect(screen.getByRole("heading", { name: /clear space for real conversation/i })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /start a new room/i })).toBeInTheDocument();
  expect(screen.getByLabelText(/room code or invite link/i)).toBeInTheDocument();
  expect(screen.getByText(/up to 20 concurrent participants/i)).toBeInTheDocument();
});

test("shows accessible validation alert when joining with an empty code", () => {
  render(
    <MemoryRouter initialEntries={["/"]}>
      <App />
    </MemoryRouter>
  );

  fireEvent.click(screen.getByRole("button", { name: /^join room$/i }));
  expect(screen.getByRole("alert")).toHaveTextContent(/enter a room code or paste an invite link/i);
  expect(screen.getByLabelText(/room code or invite link/i)).toHaveAttribute("aria-invalid", "true");
});

test("normalizes a pasted invite URL and checks room existence before joining", async () => {
  global.fetch
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({ exists: true, roomName: "k7p-9m2q-w4r" }),
    })
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({ token: "guest-jwt", participantIdentity: "guest-1" }),
    })
    .mockResolvedValue({
      ok: true,
      json: async () => ({ participants: [] }),
    });

  render(
    <MemoryRouter initialEntries={["/"]}>
      <App />
    </MemoryRouter>
  );

  const input = screen.getByLabelText(/room code or invite link/i);
  fireEvent.change(input, { target: { value: "https://meetify.example/Room/K7P-9M2Q-W4R?role=guest" } });

  expect(screen.getByText(/will join room k7p-9m2q-w4r/i)).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: /^join room$/i }));

  await waitFor(() => {
    expect(global.fetch).toHaveBeenCalledWith(
      "/api/rooms/check",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ roomName: "k7p-9m2q-w4r" }),
      })
    );
  });

  await waitFor(() => {
    expect(screen.getByRole("heading", { name: /waiting for the host to admit you/i })).toBeInTheDocument();
  });
});

test("creates a new room and enters the host studio view", async () => {
  global.fetch
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({ roomName: "abc-defg-hij", hostIdentity: "host-123", token: "host-jwt" }),
    })
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({ token: "host-jwt" }),
    })
    .mockResolvedValue({
      ok: true,
      json: async () => ({ participants: [] }),
    });

  render(
    <MemoryRouter initialEntries={["/"]}>
      <App />
    </MemoryRouter>
  );

  fireEvent.click(screen.getByRole("button", { name: /start a new room/i }));

  await waitFor(() => {
    expect(screen.getByTestId("video-conference")).toBeInTheDocument();
  });

  expect(screen.getByText("abc-defg-hij")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /copy invite/i })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /leave room/i })).toBeInTheDocument();
});
