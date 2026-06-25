# Lumi

Lumi is an ultra low-latency live streaming platform built on top of WebTransport and WebCodecs. It is designed to provide near-instantaneous broadcast capabilities directly from the browser, bypassing the massive latency overheads associated with traditional HTTP Live Streaming (HLS) or RTMP ingestion.

## Architecture & Data Flow

The platform is designed around a direct client-to-server-to-client pipeline over HTTP/3 QUIC streams.

1. **Broadcaster Ingestion**
   When a user goes live, their browser captures raw media streams. Depending on browser capabilities, the application utilizes Insertable Streams APIs for highly efficient, direct frame access. When Insertable Streams are not available, it gracefully falls back to a Canvas and Web Audio API approach for frame extraction. These frames are compressed using WebCodecs and packaged into binary chunks.

2. **WebTransport Transport Layer**
   The binary chunks are streamed over a persistent, unidirectional WebTransport connection to the Go backend. WebTransport operates over HTTP/3 (QUIC), ensuring head-of-line blocking is eliminated and stream multiplexing is highly efficient.

3. **Backend Routing & GoP Caching**
   The backend acts as a lightweight, high-performance router. As it receives frames from a broadcaster, it maintains a cache of the most recent Keyframe and subsequent delta frames (a Group of Pictures, or GoP cache). When a new viewer joins the stream, the backend immediately flushes this cached state to them. This ensures the viewer can instantaneously decode and render the stream without having to wait for the broadcaster's next keyframe interval.

4. **Viewer Playback**
   Viewers connect via WebTransport. The incoming binary stream is parsed and fed directly into the browser's native WebCodecs (VideoDecoder/AudioDecoder). For rendering, it utilizes `MediaStreamTrackGenerator` to pipe frames directly into a standard `<video>` element for sub-second hardware-accelerated playback, gracefully falling back to drawing video frames onto an HTML5 `<canvas>` and playing audio through the Web Audio API if the track generator API is unavailable.

## Binary Protocol & Codecs

To achieve ultra low-latency, Lumi drops heavy container formats (like MP4 or WebM) in favor of a raw, custom binary protocol.

**Codecs:**
- **Video**: VP8 (configured for real-time, low-latency encoding)
- **Audio**: Opus (sample rate 48kHz, 2 channels)

**Custom Packet Structure:**
Each frame or configuration chunk sent over WebTransport is packed into a strict binary format:
- **Byte 0**: Frame Type (e.g., Video Keyframe, Video Delta, Audio, Config)
- **Bytes 1-4**: Payload Length (Uint32, big-endian)
- **Bytes 5-12**: Timestamp (Float64, big-endian)
- **Bytes 13+**: Raw Encoded Payload (VP8/Opus bitstream)

## Prerequisites

- **PostgreSQL**: A running PostgreSQL database is strictly required for the backend to persist user and stream metadata.
- **Go 1.20+**: Required to compile and run the backend.
- **Node.js 18+**: Required to run the Next.js frontend.

## Environment Configuration

You will need to configure environment variables for both the backend and frontend separately. Example files (`.env.example`) are provided in both directories.

For the backend, create a `.env` file in the `backend` directory:
```bash
DATABASE_URL="postgres://postgres:postgres@localhost:5432/postgres?sslmode=disable"
```

For the frontend, create a `.env.local` file in the `frontend` directory:
```bash
NEXT_PUBLIC_API_URL="http://localhost:8080"
NEXT_PUBLIC_WT_URL="https://localhost:4433"
```

## Running the Application

### 1. Start the Backend

Navigate to the `backend` directory and run the Go server:
```bash
cd backend
go run main.go
```
The backend will automatically connect to PostgreSQL and migrate the database schema upon startup.

### 2. Start the Frontend

Navigate to the `frontend` directory, install dependencies, and start the development server:
```bash
cd frontend
npm install
npm run dev
```

### 3. Usage

1. Open the application in a modern browser.
2. Enter a display name to securely generate your session.
3. Click "Go Live" to initiate a WebTransport broadcast session.
4. Open a second browser window to see the active stream on the dashboard and click to view.
