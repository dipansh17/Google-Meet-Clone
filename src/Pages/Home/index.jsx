import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import PreCallCheck from "../../components/PreCallCheck";
import "./Home.css";

function BrandMark() {
  return (
    <svg viewBox="0 0 28 28" fill="none" aria-hidden="true">
      <rect x="2" y="5" width="16" height="18" rx="3" stroke="currentColor" strokeWidth="1.8" />
      <path d="M18 11.2 26 6.8v14.4l-8-4.4v-5.6Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <circle cx="10" cy="14" r="2.2" fill="currentColor" />
    </svg>
  );
}

/**
 * Extracts a clean room code whether the user typed `k7p-9m2q-w4r`
 * or pasted a full invite URL like `https://host/Room/k7p-9m2q-w4r?role=guest`.
 */
function normalizeRoomInput(rawValue) {
  const trimmed = rawValue.trim();
  if (!trimmed) return "";

  const roomPathMatch = trimmed.match(/\/Room\/([^/?#\s]+)/i);
  if (roomPathMatch && roomPathMatch[1]) {
    try {
      return decodeURIComponent(roomPathMatch[1]).trim().toLowerCase();
    } catch (_error) {
      return roomPathMatch[1].trim().toLowerCase();
    }
  }

  return trimmed.toLowerCase();
}

function formatLocalClock(date) {
  try {
    return new Intl.DateTimeFormat(undefined, {
      hour: "2-digit",
      minute: "2-digit",
      timeZoneName: "short",
    }).format(date);
  } catch (_error) {
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }
}

export default function HomePage() {
  const [roomInput, setRoomInput] = useState("");
  const [hostError, setHostError] = useState("");
  const [joinError, setJoinError] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [isChecking, setIsChecking] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const navigate = useNavigate();

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);

  const handleHost = async () => {
    setHostError("");
    setIsCreating(true);
    try {
      const response = await fetch("/api/rooms/create", { method: "POST" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not create the meeting.");
      navigate(`/Room/${encodeURIComponent(data.roomName)}?role=host&host=${encodeURIComponent(data.hostIdentity)}`);
    } catch (requestError) {
      setHostError(requestError.message || "Could not reach the meeting server.");
    } finally {
      setIsCreating(false);
    }
  };

  const handleJoin = async (event) => {
    if (event) event.preventDefault();
    const code = normalizeRoomInput(roomInput);
    if (!code) {
      setJoinError("Enter a room code or paste an invite link.");
      return;
    }

    setJoinError("");
    setIsChecking(true);
    try {
      const response = await fetch("/api/rooms/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roomName: code }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "This meeting could not be found.");
      navigate(`/Room/${encodeURIComponent(data.roomName)}?role=guest`);
    } catch (requestError) {
      setJoinError(requestError.message || "Could not verify the room code.");
    } finally {
      setIsChecking(false);
    }
  };

  const normalizedPreview = normalizeRoomInput(roomInput);
  const showExtractedCode = roomInput.includes("/Room/") && normalizedPreview;

  return (
    <div className="foyer">
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>

      <header className="foyer-header">
        <div className="foyer-brand">
          <span className="foyer-brand-mark" aria-hidden="true">
            <BrandMark />
          </span>
          <span className="foyer-brand-name">Meetify</span>
          <span className="foyer-brand-tag">Private Video</span>
        </div>

        <div className="foyer-header-meta">
          <time className="foyer-clock" dateTime={now.toISOString()}>
            {formatLocalClock(now)}
          </time>
          <span className="foyer-divider-dot" aria-hidden="true" />
          <span className="foyer-policy">
            <span className="foyer-policy-dot" aria-hidden="true" />
            Host-gated lobby
          </span>
        </div>
      </header>

      <main id="main-content" className="foyer-main">
        <section className="foyer-stage" aria-labelledby="foyer-heading">
          <p className="foyer-eyebrow">No accounts · Up to 20 participants</p>
          <h1 id="foyer-heading" className="foyer-title">
            Clear space for real conversation.
          </h1>
          <p className="foyer-lead">
            Open an instant video room, share the ten-character code, and admit guests one by one from your waiting room.
          </p>

          <div className="foyer-primary-actions">
            <button
              className="btn-primary"
              type="button"
              onClick={handleHost}
              disabled={isCreating}
            >
              <span>{isCreating ? "Opening room..." : "Start a new room"}</span>
              <span className="btn-arrow" aria-hidden="true">
                {isCreating ? "···" : "→"}
              </span>
            </button>
            <span className="foyer-action-note">Opens immediately as host</span>
          </div>

          {hostError && (
            <p className="foyer-alert" role="alert">
              {hostError}
            </p>
          )}

          <PreCallCheck />
        </section>

        <aside className="foyer-sidebar" aria-label="Join room and session details">
          <section className="join-box" aria-labelledby="join-heading">
            <div className="join-box-header">
              <p className="join-kicker">Invited to a call?</p>
              <h2 id="join-heading" className="join-title">
                Join a room
              </h2>
            </div>

            <form className="join-form" onSubmit={handleJoin} noValidate>
              <label htmlFor="room-code" className="join-label">
                Room code or invite link
              </label>
              <div className="join-controls">
                <input
                  id="room-code"
                  type="text"
                  className="join-input"
                  placeholder="e.g. k7p-9m2q-w4r"
                  value={roomInput}
                  onChange={(event) => {
                    setRoomInput(event.target.value);
                    if (joinError) setJoinError("");
                  }}
                  aria-invalid={Boolean(joinError)}
                  aria-describedby={joinError ? "room-code-error" : "room-code-hint"}
                  autoComplete="off"
                  spellCheck={false}
                />
                <button className="btn-secondary" type="submit" disabled={isChecking}>
                  <span>{isChecking ? "Checking..." : "Join room"}</span>
                  {!isChecking && (
                    <span className="btn-arrow" aria-hidden="true">
                      →
                    </span>
                  )}
                </button>
              </div>

              <p id="room-code-hint" className="join-hint">
                {showExtractedCode
                  ? `Will join room ${normalizedPreview}`
                  : "Format: xxx-yyyy-zzz. Guests enter the waiting room first."}
              </p>

              {joinError && (
                <p id="room-code-error" className="foyer-alert" role="alert">
                  {joinError}
                </p>
              )}
            </form>
          </section>

          <section className="spec-ledger" aria-labelledby="spec-heading">
            <h2 id="spec-heading" className="spec-heading">
              Room mechanics
            </h2>
            <dl className="spec-list">
              <div className="spec-row">
                <dt>Admission</dt>
                <dd>Host approves every guest before audio or video connects</dd>
              </div>
              <div className="spec-row">
                <dt>Capacity</dt>
                <dd>Up to 20 concurrent participants per room</dd>
              </div>
              <div className="spec-row">
                <dt>Lifecycle</dt>
                <dd>Rooms close automatically 5 minutes after everyone leaves</dd>
              </div>
            </dl>
          </section>
        </aside>
      </main>

      <footer className="foyer-footer">
        <span>Browser-native WebRTC via LiveKit</span>
        <span>No sign-in or downloads required</span>
      </footer>
    </div>
  );
}