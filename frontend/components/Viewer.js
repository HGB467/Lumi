'use client';

import { useEffect, useRef, useState } from 'react';
import { useWebTransport } from '../hooks/useWebTransport';
import { useViewer } from '../hooks/useViewer';

export default function Viewer({ username }) {
  const [status, setStatus] = useState('Initializing...');
  const [error, setError] = useState('');
  const canvasRef = useRef(null);
  const videoRef = useRef(null);
  
  const { connect, disconnect } = useWebTransport();
  const { startViewing, stop } = useViewer();

  useEffect(() => {
    let active = true;

    const start = async () => {
      try {
        setStatus('Connecting to WebTransport as viewer...');
        const wt = await connect('viewer', username);
        
        if (!active) return;

        setStatus('Watching');
        const { videoTrack, audioTrack } = await startViewing(wt, canvasRef.current, () => {
          setStatus('Stream ended');
          setError('The broadcaster has ended the stream. Returning home...');
          setTimeout(() => {
            window.location.href = '/';
          }, 3000);
        });
        
        if (videoTrack || audioTrack) {
          const tracks = [];
          if (videoTrack) tracks.push(videoTrack);
          if (audioTrack) tracks.push(audioTrack);
          
          videoRef.current.srcObject = new MediaStream(tracks);
          videoRef.current.style.display = 'block';
          canvasRef.current.style.display = 'none';
          
          videoRef.current.play().catch(e => {
            console.error("Autoplay prevented:", e);
            setError("Autoplay was prevented by the browser. Please interact with the page to hear audio.");
          });
        } else {
          videoRef.current.style.display = 'none';
          canvasRef.current.style.display = 'block';
        }

      } catch (e) {
        console.error(e);
        setError(e.message || 'Error watching stream');
      }
    };

    start();

    return () => {
      active = false;
      stop();
      disconnect();
    };
  }, [username]);

  return (
    <>
      {error && (
        <div className="absolute top-24 left-1/2 -translate-x-1/2 bg-red-500/90 text-white px-6 py-3 rounded-full z-50 shadow-2xl flex items-center gap-3">
          <span>{error}</span>
          <button onClick={() => window.location.reload()} className="bg-white/20 hover:bg-white/30 px-3 py-1 rounded-full text-sm font-bold transition-colors">Retry</button>
        </div>
      )}
      {status !== 'Watching' && !error && (
        <div className="absolute top-24 left-1/2 -translate-x-1/2 bg-black/60 backdrop-blur-md text-white px-6 py-2 rounded-full z-50 shadow-2xl border border-white/10 text-sm font-bold flex items-center gap-2">
          <div className="w-2 h-2 bg-blue-400 rounded-full animate-pulse"></div>
          {status}
        </div>
      )}
      <div className="absolute inset-0 z-0 bg-black">
        <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover hidden"></video>
        <canvas ref={canvasRef} width={1280} height={720} className="w-full h-full object-cover"></canvas>
      </div>
    </>
  );
}
