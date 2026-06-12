import { useCallback, useEffect, useMemo, useRef, useState } from "react";

type StreamStatus = "idle" | "connecting" | "recording" | "stopping" | "error";

type DeepgramResult = {
  type: string;
  is_final?: boolean;
  speech_final?: boolean;
  channel?: {
    alternatives?: Array<{
      transcript?: string;
      confidence?: number;
    }>;
  };
  message?: string;
};

const mediaTypes = [
  "audio/webm;codecs=opus",
  "audio/webm",
  "audio/ogg;codecs=opus",
  "audio/mp4",
];

function selectMimeType() {
  if (!("MediaRecorder" in window)) {
    return "";
  }

  return mediaTypes.find((type) => MediaRecorder.isTypeSupported(type)) || "";
}

function websocketUrl() {
  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${protocol}//${window.location.host}/api/deepgram/live`;
}

export function useLiveTranscription() {
  const [status, setStatus] = useState<StreamStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [finalSegments, setFinalSegments] = useState<string[]>([]);
  const [interimSegment, setInterimSegment] = useState("");
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [resultCount, setResultCount] = useState(0);

  const socketRef = useRef<WebSocket | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const keepAliveRef = useRef<number | null>(null);

  const transcript = useMemo(
    () =>
      [...finalSegments, interimSegment]
        .filter(Boolean)
        .join(" ")
        .replace(/\s+/g, " ")
        .trim(),
    [finalSegments, interimSegment],
  );

  const elapsedSeconds = useMemo(() => {
    if (!startedAt) {
      return 0;
    }

    return Math.floor((Date.now() - startedAt) / 1000);
  }, [startedAt, status]);

  const clearKeepAlive = useCallback(() => {
    if (keepAliveRef.current) {
      window.clearInterval(keepAliveRef.current);
      keepAliveRef.current = null;
    }
  }, []);

  const stopTracks = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  }, []);

  const stop = useCallback(() => {
    setStatus((current) => (current === "idle" ? current : "stopping"));

    clearKeepAlive();

    const recorder = recorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      recorder.requestData();
      recorder.stop();
    }
    recorderRef.current = null;

    stopTracks();

    const socket = socketRef.current;
    if (socket?.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({ type: "Finalize" }));
      socket.send(JSON.stringify({ type: "CloseStream" }));
      window.setTimeout(() => socket.close(), 250);
    } else {
      socket?.close();
    }

    socketRef.current = null;
    setStartedAt(null);
    setInterimSegment("");
    setStatus("idle");
  }, [clearKeepAlive, stopTracks]);

  const start = useCallback(async () => {
    if (status === "connecting" || status === "recording") {
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setError("This browser cannot access the microphone.");
      setStatus("error");
      return;
    }

    if (!("MediaRecorder" in window)) {
      setError("This browser does not support MediaRecorder.");
      setStatus("error");
      return;
    }

    setError(null);
    setInterimSegment("");
    setStatus("connecting");

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      streamRef.current = stream;

      const socket = new WebSocket(websocketUrl());
      socket.binaryType = "arraybuffer";
      socketRef.current = socket;

      socket.onopen = () => {
        const mimeType = selectMimeType();
        const recorder = new MediaRecorder(
          stream,
          mimeType ? { mimeType } : undefined,
        );

        recorderRef.current = recorder;
        recorder.ondataavailable = async (event) => {
          if (!event.data.size || socket.readyState !== WebSocket.OPEN) {
            return;
          }

          socket.send(await event.data.arrayBuffer());
        };

        recorder.start(250);
        keepAliveRef.current = window.setInterval(() => {
          if (socket.readyState === WebSocket.OPEN) {
            socket.send(JSON.stringify({ type: "KeepAlive" }));
          }
        }, 8000);

        setStartedAt(Date.now());
        setStatus("recording");
      };

      socket.onmessage = (event) => {
        if (typeof event.data !== "string") {
          return;
        }

        const payload = JSON.parse(event.data) as DeepgramResult;

        if (payload.type === "Error") {
          setError(payload.message || "Deepgram returned an error.");
          setStatus("error");
          return;
        }

        if (payload.type !== "Results") {
          return;
        }

        setResultCount((count) => count + 1);
        const transcriptText =
          payload.channel?.alternatives?.[0]?.transcript?.trim() || "";

        if (!transcriptText) {
          return;
        }

        if (payload.is_final) {
          setFinalSegments((segments) => [...segments, transcriptText]);
          setInterimSegment("");
          return;
        }

        setInterimSegment(transcriptText);
      };

      socket.onerror = () => {
        setError("The live transcription socket failed.");
        setStatus("error");
        stopTracks();
      };

      socket.onclose = () => {
        clearKeepAlive();
        stopTracks();
        recorderRef.current = null;
        socketRef.current = null;
        setStartedAt(null);
        setStatus((current) => (current === "error" ? "error" : "idle"));
      };
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Microphone access failed.",
      );
      setStatus("error");
      stopTracks();
    }
  }, [clearKeepAlive, status, stopTracks]);

  const reset = useCallback(() => {
    setFinalSegments([]);
    setInterimSegment("");
    setError(null);
    setResultCount(0);
    if (status === "error") {
      setStatus("idle");
    }
  }, [status]);

  useEffect(() => stop, [stop]);

  return {
    elapsedSeconds,
    error,
    isRecording: status === "recording" || status === "connecting",
    resultCount,
    reset,
    start,
    status,
    stop,
    transcript,
  };
}
