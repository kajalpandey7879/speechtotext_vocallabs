import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import express from "express";
import { WebSocket, WebSocketServer } from "ws";

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const isProduction =
  process.argv.includes("--production") || process.env.NODE_ENV === "production";
const port = Number(process.env.PORT || 5173);
const deepgramUrl = "wss://api.deepgram.com/v1/listen";

const app = express();
const server = createServer(app);
const liveWss = new WebSocketServer({ noServer: true });

app.get("/api/health", (_request, response) => {
  response.json({
    ok: true,
    deepgramConfigured: Boolean(process.env.DEEPGRAM_API_KEY),
  });
});

liveWss.on("connection", (client) => {
  const apiKey = process.env.DEEPGRAM_API_KEY;

  if (!apiKey) {
    client.send(
      JSON.stringify({
        type: "Error",
        message: "DEEPGRAM_API_KEY is missing on the server.",
      }),
    );
    client.close(1011, "Deepgram API key missing");
    return;
  }

  const params = new URLSearchParams({
    model: "nova-3",
    language: "en-US",
    smart_format: "true",
    interim_results: "true",
    endpointing: "300",
    utterance_end_ms: "1000",
    vad_events: "true",
  });

  const deepgram = new WebSocket(`${deepgramUrl}?${params.toString()}`, {
    headers: {
      Authorization: `Token ${apiKey}`,
    },
  });

  const pendingAudio = [];
  let deepgramReady = false;

  const closeBoth = () => {
    if (deepgram.readyState === WebSocket.OPEN) {
      deepgram.send(JSON.stringify({ type: "CloseStream" }));
      deepgram.close();
    }
    if (client.readyState === WebSocket.OPEN) {
      client.close();
    }
  };

  deepgram.on("open", () => {
    deepgramReady = true;
    while (pendingAudio.length > 0 && deepgram.readyState === WebSocket.OPEN) {
      deepgram.send(pendingAudio.shift());
    }
  });

  deepgram.on("message", (data, isBinary) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(data, { binary: isBinary });
    }
  });

  deepgram.on("error", () => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(
        JSON.stringify({
          type: "Error",
          message: "Deepgram connection failed.",
        }),
      );
    }
  });

  deepgram.on("close", () => {
    if (client.readyState === WebSocket.OPEN) {
      client.close();
    }
  });

  client.on("message", (data, isBinary) => {
    if (deepgram.readyState === WebSocket.OPEN && deepgramReady) {
      deepgram.send(data, { binary: isBinary });
      return;
    }

    pendingAudio.push(data);
  });

  client.on("close", closeBoth);
  client.on("error", closeBoth);
});

server.on("upgrade", (request, socket, head) => {
  if (request.url?.startsWith("/api/deepgram/live")) {
    liveWss.handleUpgrade(request, socket, head, (ws) => {
      liveWss.emit("connection", ws, request);
    });
    return;
  }

  socket.destroy();
});

if (isProduction) {
  app.use(express.static(path.join(root, "dist")));
  app.get(/(.*)/, (_request, response) => {
    response.sendFile(path.join(root, "dist", "index.html"));
  });
} else {
  const { createServer: createViteServer } = await import("vite");
  const vite = await createViteServer({
    root,
    server: {
      middlewareMode: true,
      hmr: { server },
    },
    appType: "spa",
  });

  app.use(vite.middlewares);
}

server.listen(port, () => {
  console.log(`Live Speech Console running at http://localhost:${port}`);
});
