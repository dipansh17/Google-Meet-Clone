// // import { React, useState, useCallback } from "react";
// // import { useNavigate } from "react-router-dom";
// // const HomePage = () => {
// //   const [value, setValue] = useState();
// //   const navigate = useNavigate();
// //   const handleJoinRoom = useCallback(() => {
// //     navigate(`/Room/${value}`);
// //   }, [navigate, value]);
// //   return (
// //     <div>
// //       <h1 style={{ color: "red" }}>For testing Purpose use room code 12!</h1>
// //       <input
// //         value={value}
// //         onChange={(e) => setValue(e.target.value)}
// //         type="text"
// //         placeholder="Enter Room Code"
// //       />
// //       <button onClick={handleJoinRoom}>Join</button>
// //     </div>
// //   );
// // };
// // export default HomePage;
// import React, { useState, useCallback } from "react";
// import { useNavigate } from "react-router-dom";

// const HomePage = () => {
//   const [value, setValue] = useState("");
//   const navigate = useNavigate();

//   const handleJoinRoom = useCallback(() => {
//     navigate(`/Room/${value}`);
//   }, [navigate, value]);

//   return (
//     <div>
//       <h1 style={{ color: "red" }}>For testing Purpose use room code 12!</h1>

//       <input
//         value={value}
//         onChange={(e) => setValue(e.target.value)}
//         type="text"
//         placeholder="Enter Room Code"
//         style={{
//           padding: "8px",
//           fontSize: "16px",
//           marginBottom: "16px",
//         }}
//       />
//       <button
//         onClick={handleJoinRoom}
//         style={{
//           padding: "8px 16px",
//           fontSize: "16px",
//           backgroundColor: "blue",
//           color: "white",
//           border: "none",
//           borderRadius: "4px",
//         }}
//       >
//         Join
//       </button>
//     </div>
//   );
// };

// export default HomePage;

import { useState } from "react";
import { useNavigate } from "react-router-dom";
import "./Home.css";

function VideoIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M14.5 7.5H5.75A2.75 2.75 0 0 0 3 10.25v3.5A2.75 2.75 0 0 0 5.75 16.5h8.75A2.75 2.75 0 0 0 17.25 13.75v-3.5A2.75 2.75 0 0 0 14.5 7.5Z" />
      <path d="m17.25 10.35 3.1-2.08c.72-.48 1.65.03 1.65.91v5.64c0 .88-.93 1.39-1.65.91l-3.1-2.08v-3.3Z" />
    </svg>
  );
}

function ShieldIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 2.75 19 5.5v5.25c0 4.7-2.85 8.8-7 10.5-4.15-1.7-7-5.8-7-10.5V5.5l7-2.75Z" />
      <path d="m9.1 12.05 1.85 1.85 4-4" />
    </svg>
  );
}

export default function HomePage() {
  const [roomCode, setRoomCode] = useState("");
  const [error, setError] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [isChecking, setIsChecking] = useState(false);
  const navigate = useNavigate();

  const handleHost = async () => {
    setError("");
    setIsCreating(true);
    try {
      const response = await fetch("/api/rooms/create", { method: "POST" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not create the meeting.");
      navigate(`/Room/${encodeURIComponent(data.roomName)}?role=host&host=${encodeURIComponent(data.hostIdentity)}`);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsCreating(false);
    }
  };

  const handleJoin = async () => {
    const code = roomCode.trim().toLowerCase();
    if (!code) {
      setError("Please enter a meeting code.");
      return;
    }
    setError("");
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
      setError(requestError.message);
    } finally {
      setIsChecking(false);
    }
  };

  const handleKeyDown = (event) => {
    if (event.key === "Enter") handleJoin();
  };

  return (
    <div className="home">
      <header className="home-header">
        <div className="brand" aria-label="Meetify">
          <div className="brand-mark" aria-hidden="true"><VideoIcon /></div>
          <span>Meetify</span>
        </div>
        <div className="header-status"><span /> Rooms are private</div>
      </header>

      <main className="home-main">
        <section className="home-intro">
          <p className="eyebrow">Simple, private video calls</p>
          <h1>Make room for<br />a real conversation.</h1>
          <p className="intro-copy">Create a meeting in one click, share the code, and talk face to face—without the clutter.</p>

          <div className="action-stack">
            <button className="host-btn" type="button" onClick={handleHost} disabled={isCreating}>
              <span className="button-icon" aria-hidden="true">＋</span>
              {isCreating ? "Opening room..." : "Start a meeting"}
            </button>
            <span className="action-note">No account needed</span>
          </div>
        </section>

        <section className="join-panel" aria-labelledby="join-heading">
          <div className="join-panel-top">
            <div>
              <p className="panel-kicker">Have an invite?</p>
              <h2 id="join-heading">Join a meeting</h2>
            </div>
            <div className="lock-mark" aria-hidden="true"><ShieldIcon /></div>
          </div>

          <label htmlFor="room-code">Meeting code</label>
          <div className="join-row">
            <input
              id="room-code"
              type="text"
              className="room-input"
              placeholder="Enter code"
              value={roomCode}
              onChange={(event) => setRoomCode(event.target.value)}
              onKeyDown={handleKeyDown}
              autoComplete="off"
            />
            <button className="join-btn" type="button" onClick={handleJoin} disabled={isChecking}>
              {isChecking ? "Checking..." : "Join room"}
              {!isChecking && <span aria-hidden="true">→</span>}
            </button>
          </div>
          {error && <p className="home-error" role="alert">{error}</p>}
        </section>
      </main>

      <div className="home-footer" aria-hidden="true">
        <span>01</span>
        <div />
        <span>Private by default</span>
      </div>
    </div>
  );
}