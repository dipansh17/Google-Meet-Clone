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

function WaitingRoom({ roomName, participantIdentity }) {
  const [admitted, setAdmitted] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const checkAdmission = async () => {
      try {
        const response = await fetch(`/api/rooms/${encodeURIComponent(roomName)}/participants`);
        const data = await response.json();
        const participant = data.participants?.find((item) => item.identity === participantIdentity);
        if (!cancelled && participant?.attributes?.admissionStatus === "admitted") setAdmitted(true);
      } catch (_error) {}
    };

    checkAdmission();
    const interval = setInterval(checkAdmission, 1000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [roomName, participantIdentity]);

  if (admitted) return <VideoConference />;

  return (
    <div className="waiting-room">
      <div className="waiting-card">
        <div className="waiting-spinner" />
        <h2>Waiting for the host</h2>
        <p>Your request to join <strong>{roomName}</strong> is pending.</p>
        <p className="waiting-note">Please keep this tab open.</p>
      </div>
    </div>
  );
}

function MeetingLeaveButton({ onLeave }) {
  const room = useRoomContext();

  const leave = () => {
    room.disconnect(true);
    onLeave();
  };

  return (
    <button className="meeting-leave-btn" type="button" onClick={leave}>
      Leave meeting
    </button>
  );
}

function HostAdmissionPanel({ roomName, hostIdentity }) {
  const participants = useParticipants();
  const [waiting, setWaiting] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    const loadWaiting = async () => {
      try {
        const response = await fetch(`/api/rooms/${encodeURIComponent(roomName)}/participants`);
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not load participants.");
        if (!cancelled) {
          setWaiting(data.participants.filter((participant) =>
            participant.attributes?.role === "guest" &&
            participant.attributes?.admissionStatus === "waiting"
          ));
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
    }
  };

  if (!waiting.length && !error) return null;

  return (
    <div className="admission-panel">
      <div className="admission-heading">
        <strong>Waiting room</strong>
        <span>{waiting.length}</span>
      </div>
      {error && <p className="admission-error">{error}</p>}
      {waiting.map((participant) => (
        <div className="admission-person" key={participant.identity}>
          <div>
            <strong>{participant.name}</strong>
            <small>Asking to join</small>
          </div>
          <button className="reject-btn" type="button" onClick={() => decide(participant, "reject")}>Reject</button>
          <button className="admit-btn" type="button" onClick={() => decide(participant, "admit")}>Admit</button>
        </div>
      ))}
      <small className="participant-count">{participants.length} in the meeting</small>
    </div>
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
        const endpoint = role === "host"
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
    return () => { cancelled = true; };
  }, [RoomId, role, hostIdentity]);

  if (error) return <div className="room-error" role="alert">{error}</div>;
  if (!token) return <div className="room-loading">Joining meeting...</div>;

  return (
    <LiveKitRoom
      token={token}
      serverUrl={process.env.REACT_APP_LIVEKIT_URL || "ws://localhost:7880"}
      connect
      video={false}
      audio={false}
      onError={(roomError) => setMediaNotice(roomError.message)}
      onMediaDeviceFailure={(failure, kind) =>
        setMediaNotice(`Could not access ${kind || "camera or microphone"}. ${failure ? "Check browser permissions and device availability." : ""}`)
      }
      data-lk-theme="default"
      style={{ height: "100vh" }}
    >
      <MeetingLeaveButton onLeave={() => navigate("/", { replace: true })} />
      <StartAudio label="Enable meeting audio" />
      {mediaNotice && (
        <div className="media-notice" role="status">
          <span>{mediaNotice}</span>
          <button type="button" onClick={() => setMediaNotice("")} aria-label="Dismiss">×</button>
        </div>
      )}
      {role === "host" ? (
        <>
          <HostAdmissionPanel roomName={RoomId} hostIdentity={hostIdentity} />
          <VideoConference />
        </>
      ) : (
        <WaitingRoom roomName={RoomId} participantIdentity={participantIdentity} />
      )}
    </LiveKitRoom>
  );
};

export default RoomPage;
