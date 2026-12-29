// Sadhana Shield — Cross-browser Voice Recorder (iPhone Safari + Chrome/Edge)
// Uses native MediaRecorder API and returns base64-encoded audio + mimeType.

(function () {
  let mediaRecorder = null;
  let chunks = [];
  let activeStream = null;
  let startedAtMs = 0;

  function isSupported() {
    return (
      typeof window !== 'undefined' &&
      navigator.mediaDevices &&
      typeof navigator.mediaDevices.getUserMedia === 'function' &&
      typeof MediaRecorder !== 'undefined'
    );
  }

  function pickMimeType() {
    const candidates = [
      'audio/mp4',
      'audio/webm;codecs=opus',
      'audio/webm',
      'audio/ogg;codecs=opus',
    ];
    for (const m of candidates) {
      if (MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m)) {
        return m;
      }
    }
    return '';
  }

  async function start() {
    if (!isSupported()) {
      throw new Error('Voice recording is not supported on this browser.');
    }
    activeStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    chunks = [];
    const mimeType = pickMimeType();
    mediaRecorder = mimeType
      ? new MediaRecorder(activeStream, { mimeType: mimeType })
      : new MediaRecorder(activeStream);
    mediaRecorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    };
    startedAtMs = Date.now();
    mediaRecorder.start();
    return true;
  }

  function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const res = String(reader.result || '');
        const comma = res.indexOf(',');
        resolve(comma >= 0 ? res.slice(comma + 1) : res);
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }

  function cleanupStream() {
    if (activeStream) {
      activeStream.getTracks().forEach((t) => t.stop());
      activeStream = null;
    }
  }

  function stop() {
    return new Promise((resolve, reject) => {
      if (!mediaRecorder) {
        cleanupStream();
        resolve('');
        return;
      }
      const recorder = mediaRecorder;
      mediaRecorder = null;
      const durationSec = Math.max(1, Math.round((Date.now() - startedAtMs) / 1000));
      recorder.onstop = async () => {
        try {
          const mime = recorder.mimeType || 'audio/mp4';
          const blob = new Blob(chunks, { type: mime });
          chunks = [];
          cleanupStream();
          const b64 = await blobToBase64(blob);
          const ext = mime.includes('webm')
            ? 'webm'
            : mime.includes('ogg')
              ? 'ogg'
              : 'm4a';
          resolve(
            JSON.stringify({
              base64: b64,
              mimeType: mime,
              extension: ext,
              durationSec: durationSec,
            }),
          );
        } catch (err) {
          cleanupStream();
          reject(err);
        }
      };
      recorder.stop();
    });
  }

  function cancel() {
    if (mediaRecorder) {
      try {
        mediaRecorder.stop();
      } catch (_) {}
      mediaRecorder = null;
    }
    chunks = [];
    cleanupStream();
  }

  window.sadhanaVoiceRecorder = {
    isSupported: isSupported,
    start: start,
    stop: stop,
    cancel: cancel,
  };
})();
