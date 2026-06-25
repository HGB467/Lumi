import { useRef, useEffect, useState } from 'react';

export function useWebTransport() {
  const wtRef = useRef(null);
  const wtStreamRef = useRef(null);
  const [error, setError] = useState('');

  const connect = async (role, targetUser) => {
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080';
      const res = await fetch(`${apiUrl}/hash`);
      const data = await res.json();
      const hashBuf = Uint8Array.from(atob(data.hash), c => c.charCodeAt(0));

      const wtBaseUrl = process.env.NEXT_PUBLIC_WT_URL || 'https://localhost:4433';
      const url = `${wtBaseUrl}/wt?role=${role}&username=${encodeURIComponent(targetUser)}`;
      const wt = new WebTransport(url, {
        serverCertificateHashes: [{ algorithm: 'sha-256', value: hashBuf }]
      });

      await wt.ready;
      wtRef.current = wt;
      return wt;
    } catch (e) {
      setError(e.message);
      throw e;
    }
  };

  const createWriter = async () => {
    if (!wtRef.current) return null;
    const uniStream = await wtRef.current.createUnidirectionalStream();
    const writer = uniStream.getWriter();
    wtStreamRef.current = writer;
    return writer;
  };

  const sendChunk = async (type, timestamp, data) => {
    if (!wtStreamRef.current) return;
    
    try {
      const payload = new Uint8Array(data);
      const chunk = new Uint8Array(13 + payload.length);
      chunk[0] = type;
      
      const dv = new DataView(chunk.buffer);
      dv.setUint32(1, payload.length, false);
      dv.setFloat64(5, timestamp, false);
      
      chunk.set(payload, 13);
      
      await wtStreamRef.current.write(chunk);
    } catch (e) {
      setError(e.message);
    }
  };

  const disconnect = () => {
    if (wtRef.current) {
      try {
        wtRef.current.close();
      } catch (e) {}
      wtRef.current = null;
    }
  };

  return { connect, createWriter, sendChunk, disconnect, error };
}
