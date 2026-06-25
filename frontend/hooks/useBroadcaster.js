import { useRef } from 'react';

export function useBroadcaster() {
  const encoderRef = useRef(null);
  const audioEncoderRef = useRef(null);
  const rafRef = useRef(null);

  const startVideoProcessing = async (stream, videoElement, canvasElement, sendChunk) => {
    const initVideoEncoder = new VideoEncoder({
      output: (chunk, metadata) => {
        if (metadata.decoderConfig) {
          const config = JSON.stringify({
            codec: metadata.decoderConfig.codec,
            codedWidth: metadata.decoderConfig.codedWidth,
            codedHeight: metadata.decoderConfig.codedHeight,
            description: metadata.decoderConfig.description ? Array.from(new Uint8Array(metadata.decoderConfig.description)) : null
          });
          const textEncoder = new TextEncoder();
          sendChunk(0, 0, textEncoder.encode(config).buffer);
        }
        const data = new ArrayBuffer(chunk.byteLength);
        chunk.copyTo(data);
        sendChunk(chunk.type === 'key' ? 1 : 2, chunk.timestamp, data);
      },
      error: (e) => console.error("VideoEncoder error:", e)
    });

    initVideoEncoder.configure({
      codec: 'vp8',
      width: 1280,
      height: 720,
      bitrate: 2_000_000,
      framerate: 30,
      latencyMode: 'realtime'
    });
    encoderRef.current = initVideoEncoder;

    const initAudioEncoder = new AudioEncoder({
      output: (chunk, metadata) => {
        if (metadata.decoderConfig) {
          const config = JSON.stringify({
            codec: metadata.decoderConfig.codec,
            sampleRate: metadata.decoderConfig.sampleRate,
            numberOfChannels: metadata.decoderConfig.numberOfChannels,
            description: metadata.decoderConfig.description ? Array.from(new Uint8Array(metadata.decoderConfig.description)) : null
          });
          const textEncoder = new TextEncoder();
          sendChunk(3, 0, textEncoder.encode(config).buffer);
        }
        const data = new ArrayBuffer(chunk.byteLength);
        chunk.copyTo(data);
        sendChunk(4, chunk.timestamp, data);
      },
      error: (e) => console.error("AudioEncoder error:", e)
    });

    initAudioEncoder.configure({
      codec: 'opus',
      sampleRate: 48000,
      numberOfChannels: 2,
      bitrate: 128000,
    });
    audioEncoderRef.current = initAudioEncoder;

    const audioTrack = stream.getAudioTracks()[0];
    if (audioTrack) {
      if (typeof MediaStreamTrackProcessor !== 'undefined') {
        const audioProcessor = new MediaStreamTrackProcessor({ track: audioTrack });
        const audioReader = audioProcessor.readable.getReader();
        const readAudio = async () => {
          try {
            while (true) {
              const { done, value: data } = await audioReader.read();
              if (done) break;
              if (audioEncoderRef.current && audioEncoderRef.current.state !== 'closed') {
                audioEncoderRef.current.encode(data);
              }
              data.close();
            }
          } catch(e) {}
        };
        readAudio();
      } else {
        const audioCtx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 48000 });
        const source = audioCtx.createMediaStreamSource(stream);
        const scriptNode = audioCtx.createScriptProcessor(4096, 2, 2);
        const gainNode = audioCtx.createGain();
        gainNode.gain.value = 0;
        
        let audioTimestamp = performance.now() * 1000;
        
        scriptNode.onaudioprocess = (e) => {
          const inputBuffer = e.inputBuffer;
          const numFrames = inputBuffer.length;
          const numChannels = inputBuffer.numberOfChannels;
          
          const channelData = new Float32Array(numFrames * numChannels);
          for (let i = 0; i < numChannels; i++) {
            channelData.set(inputBuffer.getChannelData(i), i * numFrames);
          }
          
          try {
            const audioData = new AudioData({
              format: 'f32-planar',
              sampleRate: inputBuffer.sampleRate,
              numberOfFrames: numFrames,
              numberOfChannels: numChannels,
              timestamp: audioTimestamp,
              data: channelData
            });
            
            if (audioEncoderRef.current && audioEncoderRef.current.state !== 'closed') {
              audioEncoderRef.current.encode(audioData);
            }
            audioData.close();
            audioTimestamp += (numFrames / inputBuffer.sampleRate) * 1000000;
          } catch (err) {
            console.error("AudioData fallback error:", err);
          }
        };
        
        source.connect(scriptNode);
        scriptNode.connect(gainNode);
        gainNode.connect(audioCtx.destination);
      }
    }

    const videoTrack = stream.getVideoTracks()[0];
    if (typeof MediaStreamTrackProcessor !== 'undefined') {
      const processor = new MediaStreamTrackProcessor({ track: videoTrack });
      const reader = processor.readable.getReader();
      let frameCount = 0;
      
      const readFrames = async () => {
        try {
          while (true) {
            const { done, value: frame } = await reader.read();
            if (done) break;
            
            if (encoderRef.current && encoderRef.current.state !== 'closed') {
              frameCount++;
              const keyFrame = (frameCount % 60 === 0);
              encoderRef.current.encode(frame, { keyFrame });
            }
            frame.close();
          }
        } catch (e) {}
      };
      readFrames();
    } else {
      const ctx = canvasElement.getContext('2d', { willReadFrequently: true });
      let frameCount = 0;
      
      const drawFrame = () => {
        if (videoElement && videoElement.readyState >= 2 && encoderRef.current && encoderRef.current.state !== 'closed') {
          ctx.drawImage(videoElement, 0, 0, 1280, 720);
          const frame = new VideoFrame(canvasElement, { timestamp: performance.now() * 1000 });
          frameCount++;
          const keyFrame = (frameCount % 60 === 0);
          encoderRef.current.encode(frame, { keyFrame });
          frame.close();
        }
        rafRef.current = requestAnimationFrame(drawFrame);
      };
      drawFrame();
    }
  };

  const stop = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    if (encoderRef.current) {
      if (encoderRef.current.state !== 'closed') encoderRef.current.close();
      encoderRef.current = null;
    }
    if (audioEncoderRef.current) {
      if (audioEncoderRef.current.state !== 'closed') audioEncoderRef.current.close();
      audioEncoderRef.current = null;
    }
  };

  return { startVideoProcessing, stop };
}
