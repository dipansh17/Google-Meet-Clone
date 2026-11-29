import { useEffect, useRef, useState } from "react";
import "./PreCallCheck.css";

function CameraIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <rect x="2.5" y="5.25" width="10.5" height="9.5" rx="2" stroke="currentColor" strokeWidth="1.5" />
      <path d="M13 8.5 17.5 6v8L13 11.5v-3Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  );
}

export default function PreCallCheck() {
  const [isOpen, setIsOpen] = useState(false);
  const [status, setStatus] = useState("idle"); // idle | requesting | active | error
  const [errorMessage, setErrorMessage] = useState("");
  const [audioLevel, setAudioLevel] = useState(0);
  const [devices, setDevices] = useState({ video: "", audio: "" });

  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(0);
  const audioCtxRef = useRef(null);

  const stopPreview = () => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setAudioLevel(0);
  };

  useEffect(() => {
    return () => {
      stopPreview();
    };
  }, []);

  useEffect(() => {
    if (status === "active" && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
    }
  }, [status]);

  const startPreview = async () => {
    if (!navigator?.mediaDevices?.getUserMedia) {
      setStatus("error");
      setErrorMessage("Camera and microphone preview is not supported in this browser context.");
      return;
    }

    setStatus("requesting");
    setErrorMessage("");

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      streamRef.current = stream;

      const videoTrack = stream.getVideoTracks()[0];
      const audioTrack = stream.getAudioTracks()[0];
      setDevices({
        video: videoTrack?.label || "Camera ready",
        audio: audioTrack?.label || "Microphone ready",
      });

      const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
      if (AudioContextCtor && audioTrack) {
        try {
          const ctx = new AudioContextCtor();
          audioCtxRef.current = ctx;
          const source = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 256;
          source.connect(analyser);

          const data = new Uint8Array(analyser.frequencyBinCount);
          const updateLevel = () => {
            analyser.getByteFrequencyData(data);
            const sum = data.reduce((acc, value) => acc + value, 0);
            const avg = sum / data.length;
            setAudioLevel(Math.min(100, Math.round((avg / 96) * 100)));
            rafRef.current = requestAnimationFrame(updateLevel);
          };
          updateLevel();
        } catch (_audioError) {
          setAudioLevel(0);
        }
      }

      setStatus("active");
    } catch (err) {
      stopPreview();
      setStatus("error");
      if (err?.name === "NotAllowedError" || err?.name === "PermissionDeniedError") {
        setErrorMessage("Camera or microphone access was blocked. Allow permissions in your browser address bar and try again.");
      } else if (err?.name === "NotFoundError") {
        setErrorMessage("No camera or microphone was detected on this device.");
      } else {
        setErrorMessage(err?.message || "Could not start the local device preview.");
      }
    }
  };

  const handleToggle = () => {
    if (isOpen) {
      stopPreview();
      setStatus("idle");
      setErrorMessage("");
      setIsOpen(false);
    } else {
      setIsOpen(true);
      startPreview();
    }
  };

  return (
    <div className="precall">
      <button
        type="button"
        className="precall-trigger"
        onClick={handleToggle}
        aria-expanded={isOpen}
        aria-controls="precall-drawer"
      >
        <CameraIcon />
        <span>{isOpen ? "Close device check" : "Check camera & mic"}</span>
      </button>

      {isOpen && (
        <div id="precall-drawer" className="precall-drawer" role="region" aria-label="Camera and microphone check">
          {status === "requesting" && (
            <p className="precall-status" role="status">
              Waiting for browser camera and microphone permission...
            </p>
          )}

          {status === "error" && (
            <div className="precall-error-box" role="alert">
              <p>{errorMessage}</p>
              <button type="button" className="precall-retry" onClick={startPreview}>
                Retry check
              </button>
            </div>
          )}

          {status === "active" && (
            <div className="precall-active">
              <div className="precall-video-frame">
                <video ref={videoRef} autoPlay playsInline muted aria-label="Local camera preview" />
              </div>
              <div className="precall-meta">
                <div className="precall-device-row">
                  <span className="precall-label">Camera</span>
                  <span className="precall-value">{devices.video}</span>
                </div>
                <div className="precall-device-row">
                  <span className="precall-label">Microphone</span>
                  <span className="precall-value">{devices.audio}</span>
                </div>
                <div className="precall-meter-wrap" aria-label="Microphone input level">
                  <span className="precall-label">Input level</span>
                  <div className="precall-meter" role="progressbar" aria-valuenow={audioLevel} aria-valuemin={0} aria-valuemax={100}>
                    <div className="precall-meter-fill" style={{ width: `${audioLevel}%` }} />
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
