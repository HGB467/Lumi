import { useRef } from 'react';

export function useViewer() {
  const decoderRef = useRef(null);
  const audioDecoderRef = useRef(null);
  const writerRef = useRef(null);
  const audioWriterRef = useRef(null);
  const audioCtxRef = useRef(null);

  const startViewing = async (wt, canvasElement, onEnded) => {
    let writer = null;
    let audioWriter = null;
    let videoTrack = null;
    let audioTrack = null;
    let ctx = null;
    let audioCtx = null;
    let nextAudioTime = 0;

    if (typeof MediaStreamTrackGenerator !== 'undefined') {
      const generator = new MediaStreamTrackGenerator({ kind: 'video' });
      videoTrack = generator;
      writer = generator.writable.getWriter();
      writerRef.current = writer;

      const audioGenerator = new MediaStreamTrackGenerator({ kind: 'audio' });
      audioTrack = audioGenerator;
      audioWriter = audioGenerator.writable.getWriter();
      audioWriterRef.current = audioWriter;
    } else {
      ctx = canvasElement.getContext('2d');
      try {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 48000 });
        audioCtxRef.current = audioCtx;
      } catch (e) {
        console.error("Failed to create AudioContext fallback:", e);
      }
    }

    const initVideoDecoder = new VideoDecoder({
      output: (frame) => {
        if (writer) {
          writer.write(frame).catch(() => {
            frame.close();
          });
        } else if (ctx) {
          ctx.drawImage(frame, 0, 0, canvasElement.width, canvasElement.height);
          frame.close();
        }
      },
      error: (e) => console.error("VideoDecoder error:", e)
    });
    decoderRef.current = initVideoDecoder;

    const initAudioDecoder = new AudioDecoder({
      output: (data) => {
        if (audioWriter) {
          audioWriter.write(data).catch(() => {
            data.close();
          });
        } else if (audioCtx) {
          try {
            if (audioCtx.state === 'suspended') {
              audioCtx.resume();
            }

            const numChannels = data.numberOfChannels;
            const numFrames = data.numberOfFrames;
            const audioBuffer = audioCtx.createBuffer(numChannels, numFrames, data.sampleRate);

            for (let i = 0; i < numChannels; i++) {
              const channelData = new Float32Array(numFrames);
              data.copyTo(channelData, { planeIndex: i, format: 'f32-planar' });
              audioBuffer.copyToChannel(channelData, i);
            }

            const source = audioCtx.createBufferSource();
            source.buffer = audioBuffer;
            source.connect(audioCtx.destination);

            if (nextAudioTime < audioCtx.currentTime) {
              nextAudioTime = audioCtx.currentTime + 0.05;
            }
            source.start(nextAudioTime);
            nextAudioTime += audioBuffer.duration;
          } catch (e) {
            console.error("Audio fallback play error:", e);
          } finally {
            data.close();
          }
        } else {
          data.close();
        }
      },
      error: (e) => console.error("AudioDecoder error:", e)
    });
    audioDecoderRef.current = initAudioDecoder;

    const reader = wt.incomingUnidirectionalStreams.getReader();
    const { value: stream } = await reader.read();
    reader.releaseLock();

    const dataReader = stream.getReader();
    let buffer = new Uint8Array();
    let hasReceivedKeyframe = false;
    let hasReceivedAudioKeyframe = false;

    const processBuffer = () => {
      while (buffer.length >= 13) {
        const type = buffer[0];
        const dv = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
        const len = dv.getUint32(1, false);
        const timestamp = dv.getFloat64(5, false);

        if (buffer.length < 13 + len) {
          break;
        }

        const payload = buffer.slice(13, 13 + len);
        buffer = buffer.slice(13 + len);

        if (type === 0) {
          const str = new TextDecoder().decode(payload);
          const conf = JSON.parse(str);
          if (conf.description) {
            conf.description = new Uint8Array(conf.description).buffer;
          } else {
            delete conf.description;
          }
          initVideoDecoder.configure(conf);
        } else if (type === 1 || type === 2) {
          if (initVideoDecoder.state === 'configured') {
            if (type === 1) hasReceivedKeyframe = true;
            if (hasReceivedKeyframe) {
              const chunk = new EncodedVideoChunk({
                type: type === 1 ? 'key' : 'delta',
                timestamp: timestamp,
                data: payload
              });
              initVideoDecoder.decode(chunk);
            }
          }
        } else if (type === 3) {
          const str = new TextDecoder().decode(payload);
          const conf = JSON.parse(str);
          if (conf.description) {
            conf.description = new Uint8Array(conf.description).buffer;
          } else {
            delete conf.description;
          }
          initAudioDecoder.configure(conf);
        } else if (type === 4) {
          if (initAudioDecoder.state === 'configured') {
            hasReceivedAudioKeyframe = true;
            if (hasReceivedAudioKeyframe) {
              const chunk = new EncodedAudioChunk({
                type: 'key',
                timestamp: timestamp,
                data: payload
              });
              initAudioDecoder.decode(chunk);
            }
          }
        }
      }
    };

    const readLoop = async () => {
      try {
        while (true) {
          const { done, value } = await dataReader.read();
          if (done) {
            if (onEnded) onEnded();
            break;
          }

          const newBuf = new Uint8Array(buffer.length + value.length);
          newBuf.set(buffer);
          newBuf.set(value, buffer.length);
          buffer = newBuf;

          processBuffer();
        }
      } catch (e) {
        if (onEnded) onEnded();
      }
    };
    readLoop();

    return { videoTrack, audioTrack };
  };

  const stop = () => {
    if (decoderRef.current) {
      if (decoderRef.current.state !== 'closed') {
        decoderRef.current.close();
      }
      decoderRef.current = null;
    }
    if (audioDecoderRef.current) {
      if (audioDecoderRef.current.state !== 'closed') {
        audioDecoderRef.current.close();
      }
      audioDecoderRef.current = null;
    }
    if (writerRef.current) {
      writerRef.current.abort().catch(() => { });
      writerRef.current = null;
    }
    if (audioWriterRef.current) {
      audioWriterRef.current.abort().catch(() => { });
      audioWriterRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => { });
      audioCtxRef.current = null;
    }
  };

  return { startViewing, stop };
}
