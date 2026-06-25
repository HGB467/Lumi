'use client';

import { useEffect, useRef, useState } from 'react';
import { useWebTransport } from '../hooks/useWebTransport';
import { useBroadcaster } from '../hooks/useBroadcaster';

export default function Broadcaster({ username }) {
  const [status, setStatus] = useState('Initializing...');
  const [error, setError] = useState('');
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  
  const { connect, createWriter, sendChunk, disconnect } = useWebTransport();
  const { startVideoProcessing, stop } = useBroadcaster();

  useEffect(() => {
    let active = true;
    let localStream = null;

    const start = async () => {
      try {
        setStatus('Requesting camera/mic...');
        localStream = await navigator.mediaDevices.getUserMedia({ 
          video: { width: 1280, height: 720 }, 
          audio: { sampleRate: 48000, channelCount: 2 } 
        });
        
        if (!active) {
          localStream.getTracks().forEach(t => t.stop());
          return;
        }

        if (videoRef.current) {
          videoRef.current.srcObject = localStream;
        }

        setStatus('Connecting to WebTransport as broadcaster...');
        await connect('broadcaster', username);
        await createWriter();

        await startVideoProcessing(localStream, videoRef.current, canvasRef.current, sendChunk);
        setStatus('Live');
      } catch (e) {
        console.error(e);
        setError(e.message || 'Error starting broadcast');
      }
    };

    start();

    return () => {
      active = false;
      stop();
      disconnect();
      if (localStream) {
        localStream.getTracks().forEach(t => t.stop());
      }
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
      {status !== 'Live' && !error && (
        <div className="absolute top-24 left-1/2 -translate-x-1/2 bg-black/60 backdrop-blur-md text-white px-6 py-2 rounded-full z-50 shadow-2xl border border-white/10 text-sm font-bold flex items-center gap-2">
          <div className="w-2 h-2 bg-yellow-400 rounded-full animate-pulse"></div>
          {status}
        </div>
      )}
      <div className="absolute inset-0 z-0 bg-black">
        <video ref={videoRef} autoPlay muted playsInline className="w-full h-full object-cover opacity-90"></video>
      </div>
      <canvas ref={canvasRef} width={1280} height={720} className="hidden"></canvas>
    </>
  );
}
