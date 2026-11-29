import React, { useEffect, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  LiveKitRoom,
  VideoConference,
  StartAudio,
  useParticipants,
  useRoomContext,
} from "@livekit/components-react";
import "@livekit/components-styles";
import "./Room.css";

function formatElapsed(seconds) {
  const mins = String(Math.floor(seconds / 60)).padStart(2, "0");
  const secs = String(seconds % 60).padStart(2, "0");
  return `${mins}:${secs}`;
}

function StudioTopBar({ roomName, role, onLeave }) {
  const room = useRoomContext();
  const participants = useParticipants();
  const [copied, setCopied] = useState(false);

  const handleLeave = () => {
    room.disconnect(true);
    onLeave();
  };

  const handleCopyInvite = async () => {
    const inviteUrl = `${window.location.origin}/Room/${encodeURIComponent(roomName)}?role=guest`;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
    } catch (_error) {
      setCopied(false);
    }
  };

  useEffect(() => {
    if (!copied) return undefined;
    const timeout = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timeout);
  }, [copied]);

  return (
    <header className="studio-bar">
      <div className="studio-bar-left">
        <span className="studio-wordmark">Meetify</span>
        <span className="studio-sep" aria-hidden="true" />
        <span className="studio-room-code" title="Room code">
          {roomName}
        </span>
        {role === "host" && (
          <button
            type="button"
            className="studio-copy-btn"
            onClick={handleCopyInvite}
          >
            {copied ? "Invite copied" : "Copy invite"}
          </button>
        )}
        <span className="sr-only" aria-live="polite">
          {copied ? "Invite link copied to clipboard." : ""}
        </span>
      </div>

      <div className="studio-bar-right">
        <span className="studio-count" aria-label={`${participants.length} participants in room`}>
          <span className="studio-live-dot" aria-hidden="true" />
          {participants.length} {participants.length === 1 ? "person" : "people"}
        </span>
        <button className="studio-leave-btn" type="button" onClick={handleLeave}>
          Leave room
        </button>
      </div>
    </header>
  );
}

function WaitingRoom({ roomName, participantIdentity }) {
  const [admitted, setAdmitted] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    let cancelled = false;

    const checkAdmission = async () => {
      try {
        const response = await fetch(`/api/rooms/${encodeURIComponent(roomName)}/participants`);
        const data = await response.json();
        const participant = data.participants?.find((item) => item.identity === participantIdentity);
        if (!cancelled && participant?.attributes?.admissionStatus === "admitted") {
          setAdmitted(true);
        }
      } catch (_error) {}
    };

    checkAdmission();
    const interval = setInterval(checkAdmission, 1000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [roomName, participantIdentity]);

  if (admitted) {
    return (
      <div className="studio-conference-wrap">
        <VideoConference />
      </div>
    );
  }

  return (
    <main className="waiting-stage">
      <section className="waiting-panel" aria-labelledby="waiting-heading" aria-live="polite">
        <div className="waiting-status-row">
          <span className="waiting-pulse" aria-hidden="true" />
          <span className="waiting-kicker">Waiting room</span>
          <span className="waiting-timer">{formatElapsed(elapsedSeconds)}</span>
        </div>

        <h1 id="waiting-heading" className="waiting-title">
          Waiting for the host to admit you
        </h1>

        <p className="waiting-copy">
          Your request to join <code className="waiting-code">{roomName}</code> is active. Audio and camera stay off until you are admitted.
        </p>
      </section>
    </main>
  );
}

function HostAdmissionPanel({ roomName, hostIdentity }) {
  const participants = useParticipants();
  const [waiting, setWaiting] = useState([]);
  const [error, setError] = useState("");
  const [pendingId, setPendingId] = useState("");

  useEffect(() => {
    let cancelled = false;

    const loadWaiting = async () => {
      try {
        const response = await fetch(`/api/rooms/${encodeURIComponent(roomName)}/participants`);
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not load participants.");
        if (!cancelled) {
          setWaiting(
            data.participants.filter(
              (participant) =>
                participant.attributes?.role === "guest" &&
                participant.attributes?.admissionStatus === "waiting"
            )
          );
        }
      } catch (requestError) {
        if (!cancelled) setError(requestError.message);
      }
    };

    loadWaiting();
    const interval = setInterval(loadWaiting, 2000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [roomName, hostIdentity]);

  const decide = async (participant, action) => {
    setError("");
    setPendingId(participant.identity);
    try {
      const response = await fetch(
        `/api/rooms/${encodeURIComponent(roomName)}/participants/${encodeURIComponent(participant.identity)}/${action}`,
        { method: "POST" }
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || `Could not ${action} participant.`);
      setWaiting((current) => current.filter((item) => item.identity !== participant.identity));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setPendingId("");
    }
  };

  if (!waiting.length && !error) return null;

  return (
    <aside className="admission-drawer" aria-label="Guest admission requests">
      <div className="admission-header">
        <span className="admission-title">Waiting room</span>
        <span className="admission-badge">{waiting.length}</span>
      </div>

      {error && (
        <p className="admission-error" role="alert">
          {error}
        </p>
      )}

      <ul className="admission-list">
        {waiting.map((participant) => {
          const isBusy = pendingId === participant.identity;
          return (
            <li className="admission-item" key={participant.identity}>
              <div className="admission-person">
                <strong>{participant.name}</strong>
                <span>Asking to join</span>
              </div>
              <div className="admission-actions">
                <button
                  className="admission-reject-btn"
                  type="button"
                  disabled={isBusy}
                  onClick={() => decide(participant, "reject")}
                >
                  Reject
                </button>
                <button
                  className="admission-admit-btn"
                  type="button"
                  disabled={isBusy}
                  onClick={() => decide(participant, "admit")}
                >
                  {isBusy ? "..." : "Admit"}
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      <p className="admission-footer">
        {participants.length} {participants.length === 1 ? "person" : "people"} currently in room
      </p>
    </aside>
  );
}

const RoomPage = () => {
  const { RoomId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const role = searchParams.get("role") || "guest";
  const hostIdentity = searchParams.get("host") || "";
  const [token, setToken] = useState("");
  const [participantIdentity, setParticipantIdentity] = useState("");
  const [error, setError] = useState("");
  const [mediaNotice, setMediaNotice] = useState("");

  useEffect(() => {
    let cancelled = false;

    const getToken = async () => {
      try {
        const endpoint =
          role === "host"
            ? `/api/rooms/${encodeURIComponent(RoomId)}/host-token`
            : "/api/rooms/join";
        const response = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(role === "host" ? { hostIdentity } : { roomName: RoomId }),
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not create a room token.");
        if (!cancelled) {
          setToken(data.token);
          if (data.participantIdentity) setParticipantIdentity(data.participantIdentity);
        }
      } catch (requestError) {
        if (!cancelled) setError(requestError.message);
      }
    };

    getToken();
    return () => {
      cancelled = true;
    };
  }, [RoomId, role, hostIdentity]);

  const leaveToHome = () => navigate("/", { replace: true });

  if (error) {
    return (
      <main className="room-state-screen">
        <div className="room-state-panel" role="alert">
          <p className="room-state-kicker">Unable to enter room</p>
          <h1>Meeting unavailable</h1>
          <p className="room-state-message">{error}</p>
          <button type="button" className="room-state-btn" onClick={leaveToHome}>
            Return to foyer
          </button>
        </div>
      </main>
    );
  }

  if (!token) {
    return (
      <main className="room-state-screen">
        <div className="room-state-panel" role="status" aria-live="polite">
          <div className="room-state-spinner" aria-hidden="true" />
          <p className="room-state-kicker">Connecting</p>
          <h1>Preparing room {RoomId}</h1>
          <p className="room-state-message">Establishing an encrypted session...</p>
        </div>
      </main>
    );
  }

  return (
    <LiveKitRoom
      token={token}
      serverUrl={process.env.REACT_APP_LIVEKIT_URL || "ws://localhost:7880"}
      connect
      video={false}
      audio={false}
      onError={(roomError) => setMediaNotice(roomError.message)}
      onMediaDeviceFailure={(failure, kind) =>
        setMediaNotice(
          `Could not access ${kind || "camera or microphone"}. ${
            failure ? "Check browser permissions and device availability." : ""
          }`
        )
      }
      data-lk-theme="default"
      className="studio-shell"
    >
      <StudioTopBar roomName={RoomId} role={role} onLeave={leaveToHome} />
      <StartAudio label="Enable meeting audio" />

      {mediaNotice && (
        <div className="studio-notice" role="status">
          <span>{mediaNotice}</span>
          <button
            type="button"
            onClick={() => setMediaNotice("")}
            aria-label="Dismiss media notice"
          >
            ×
          </button>
        </div>
      )}

      {role === "host" ? (
        <div className="studio-conference-wrap">
          <HostAdmissionPanel roomName={RoomId} hostIdentity={hostIdentity} />
          <VideoConference />
        </div>
      ) : (
        <WaitingRoom roomName={RoomId} participantIdentity={participantIdentity} />
      )}
    </LiveKitRoom>
  );
};

export default RoomPage;
