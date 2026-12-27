// Per recording, never persist consent or infer it from browser permission.
export function consultMic() {
 let active: MediaStream | undefined;
 let pending = false;
 let closed = false;
 function stop() {
  active?.getTracks().forEach(track => track.stop());
  active = undefined;
 }
 return {
  async start(browserSpeech: boolean) {
   if (pending || closed || active) return;
   const notice = browserSpeech ? 'Your browser may send audio to its speech service before redaction. ' : 'This records audio for transcription on this device. ';
   if (!window.confirm(notice + 'Confirm everyone involved has agreed to recording and processing for this consultation. Cancel to continue without recording.')) return;
   pending = true;
   try {
    active = await navigator.mediaDevices.getUserMedia({audio:true});
    if (closed) { stop(); return; }
    return active;
   } finally { pending = false; }
  },
  stop,
  destroy() { closed = true; stop(); }
 };
}
