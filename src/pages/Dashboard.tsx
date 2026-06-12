import {
  Activity,
  Download,
  LogOut,
  Mic,
  RotateCcw,
  Square,
  Trash2,
} from "lucide-react";
import { useMemo } from "react";
import { useLiveTranscription } from "../hooks/useLiveTranscription";
import { useAuth } from "../lib/AuthProvider";

function formatTime(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60)
    .toString()
    .padStart(2, "0");
  const seconds = (totalSeconds % 60).toString().padStart(2, "0");
  return `${minutes}:${seconds}`;
}

export function Dashboard() {
  const { signOut, user } = useAuth();
  const {
    elapsedSeconds,
    error,
    isRecording,
    reset,
    resultCount,
    start,
    status,
    stop,
    transcript,
  } = useLiveTranscription();

  const wordCount = useMemo(
    () => transcript.split(/\s+/).filter(Boolean).length,
    [transcript],
  );

  const downloadTranscript = () => {
    const blob = new Blob([transcript || ""], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `transcript-${new Date().toISOString()}.txt`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <main className="dashboard-shell">
      <header className="topbar">
        <div>
          <p className="eyebrow">Dashboard</p>
          <h1>Live Speech Console</h1>
        </div>
        <div className="user-cluster">
          <span title={user?.email || "Signed in"}>{user?.email}</span>
          <button className="icon-button" onClick={signOut} title="Sign out">
            <LogOut aria-hidden="true" size={18} />
          </button>
        </div>
      </header>

      <section className="workspace-grid" aria-label="Live transcription">
        <div className="control-panel">
          <div className="status-strip">
            <span className={`status-dot ${status}`} aria-hidden="true" />
            <span>{status === "idle" ? "Ready" : status}</span>
          </div>

          <div className="meter-stack">
            <div>
              <span className="metric-label">Time</span>
              <strong>{formatTime(elapsedSeconds)}</strong>
            </div>
            <div>
              <span className="metric-label">Words</span>
              <strong>{wordCount}</strong>
            </div>
            <div>
              <span className="metric-label">Updates</span>
              <strong>{resultCount}</strong>
            </div>
          </div>

          <div className="action-row">
            {isRecording ? (
              <button
                className="danger-button"
                onClick={stop}
                title="Stop recording"
                type="button"
              >
                <Square aria-hidden="true" size={18} />
                <span>Stop</span>
              </button>
            ) : (
              <button
                className="primary-button"
                onClick={start}
                title="Start recording"
                type="button"
              >
                <Mic aria-hidden="true" size={18} />
                <span>Start</span>
              </button>
            )}

            <button
              className="secondary-button"
              disabled={!transcript}
              onClick={reset}
              title="Clear transcript"
              type="button"
            >
              <Trash2 aria-hidden="true" size={18} />
              <span>Clear</span>
            </button>
          </div>

          <div className="mini-toolbar" aria-label="Transcript actions">
            <button
              className="icon-button"
              disabled={!transcript}
              onClick={downloadTranscript}
              title="Download transcript"
              type="button"
            >
              <Download aria-hidden="true" size={18} />
            </button>
            <button
              className="icon-button"
              disabled={isRecording}
              onClick={reset}
              title="Reset session"
              type="button"
            >
              <RotateCcw aria-hidden="true" size={18} />
            </button>
          </div>

          {error ? (
            <div className="form-message error" role="alert">
              {error}
            </div>
          ) : null}
        </div>

        <div className="transcript-panel">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">Transcript</p>
              <h2>Realtime stream</h2>
            </div>
            <Activity aria-hidden="true" size={20} />
          </div>
          <output className="transcript-output" aria-live="polite">
            {transcript || "Transcript will appear here."}
          </output>
        </div>
      </section>
    </main>
  );
}
