"use client";
import { useRef, useState, useCallback, useEffect } from "react";

// Free public STUN only — no paid TURN relay. Calls usually connect fine on
// normal home wifi / mobile data, but can fail to connect on strict networks
// (hotel wifi, office firewalls) since there's no paid fallback relay.
const ICE_SERVERS = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" },
];

export function useCall({ send, selfId, selfName }) {
  const pcRef = useRef(null);
  const localStreamRef = useRef(null);
  const pendingCandidates = useRef([]);
  const [status, setStatus] = useState("idle"); // idle | calling | ringing | connected
  const [isVideo, setIsVideo] = useState(true);
  const [incoming, setIncoming] = useState(null); // {from, name, video, sdp}
  const [localStream, setLocalStream] = useState(null);
  const [remoteStream, setRemoteStream] = useState(null);
  const [error, setError] = useState("");

  function emit(payload) { send({ ...payload, from: selfId }); }

  function makePeer() {
    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    pc.onicecandidate = (e) => { if (e.candidate) emit({ type: "ice", candidate: e.candidate }); };
    pc.ontrack = (e) => setRemoteStream(e.streams[0]);
    pc.onconnectionstatechange = () => {
      if (["disconnected", "failed", "closed"].includes(pc.connectionState)) cleanup();
    };
    pcRef.current = pc;
    return pc;
  }

  async function getMedia(video) {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video });
    localStreamRef.current = stream;
    setLocalStream(stream);
    return stream;
  }

  function cleanup() {
    pcRef.current?.close();
    pcRef.current = null;
    localStreamRef.current?.getTracks().forEach(t => t.stop());
    localStreamRef.current = null;
    setLocalStream(null);
    setRemoteStream(null);
    setStatus("idle");
    setIncoming(null);
    pendingCandidates.current = [];
  }

  const startCall = useCallback(async (video) => {
    setError(""); setIsVideo(video);
    try {
      const stream = await getMedia(video);
      const pc = makePeer();
      stream.getTracks().forEach(t => pc.addTrack(t, stream));
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      emit({ type: "offer", sdp: offer, video, name: selfName });
      setStatus("calling");
    } catch (e) { setError("Couldn't access camera/microphone."); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selfName]);

  const accept = useCallback(async () => {
    if (!incoming) return;
    setError("");
    try {
      const stream = await getMedia(incoming.video);
      const pc = makePeer();
      stream.getTracks().forEach(t => pc.addTrack(t, stream));
      await pc.setRemoteDescription(new RTCSessionDescription(incoming.sdp));
      for (const c of pendingCandidates.current) await pc.addIceCandidate(new RTCIceCandidate(c));
      pendingCandidates.current = [];
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      emit({ type: "answer", sdp: answer });
      setStatus("connected");
      setIncoming(null);
    } catch (e) { setError("Couldn't access camera/microphone."); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [incoming]);

  const decline = useCallback(() => {
    emit({ type: "end" });
    setIncoming(null);
    setStatus("idle");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const hangUp = useCallback(() => {
    emit({ type: "end" });
    cleanup();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSignal = useCallback(async (payload) => {
    if (!payload || payload.from === selfId) return;
    if (payload.type === "offer") {
      setIncoming({ from: payload.from, name: payload.name, video: payload.video, sdp: payload.sdp });
      setIsVideo(payload.video);
      setStatus("ringing");
    } else if (payload.type === "answer") {
      if (pcRef.current) {
        await pcRef.current.setRemoteDescription(new RTCSessionDescription(payload.sdp));
        for (const c of pendingCandidates.current) await pcRef.current.addIceCandidate(new RTCIceCandidate(c));
        pendingCandidates.current = [];
        setStatus("connected");
      }
    } else if (payload.type === "ice") {
      if (pcRef.current && pcRef.current.remoteDescription) {
        try { await pcRef.current.addIceCandidate(new RTCIceCandidate(payload.candidate)); } catch {}
      } else {
        pendingCandidates.current.push(payload.candidate);
      }
    } else if (payload.type === "end") {
      cleanup();
    }
  }, [selfId]);

  useEffect(() => () => cleanup(), []);

  return { status, isVideo, incoming, localStream, remoteStream, error, startCall, accept, decline, hangUp, handleSignal };
}

export function CallOverlay({ call, otherName }) {
  const localRef = useRef(null);
  const remoteRef = useRef(null);
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);

  useEffect(() => { if (localRef.current) localRef.current.srcObject = call.localStream; }, [call.localStream]);
  useEffect(() => { if (remoteRef.current) remoteRef.current.srcObject = call.remoteStream; }, [call.remoteStream]);

  function toggleMic() {
    call.localStream?.getAudioTracks().forEach(t => { t.enabled = !t.enabled; });
    setMicOn(on => !on);
  }
  function toggleCam() {
    call.localStream?.getVideoTracks().forEach(t => { t.enabled = !t.enabled; });
    setCamOn(on => !on);
  }

  if (call.status === "idle") return null;

  if (call.status === "ringing" && call.incoming) {
    return (
      <div className="call-overlay">
        <div className="call-ring">
          <div className="call-avatar">📞</div>
          <h2>{call.incoming.name || otherName || "Incoming call"}</h2>
          <p className="muted">{call.incoming.video ? "Video call" : "Voice call"}…</p>
          <div className="call-actions">
            <button className="call-btn call-accept" onClick={call.accept}>Accept</button>
            <button className="call-btn call-end" onClick={call.decline}>Decline</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="call-overlay">
      {call.isVideo ? (
        <>
          <video ref={remoteRef} autoPlay playsInline className="call-video-remote" />
          <video ref={localRef} autoPlay playsInline muted className="call-video-local" />
        </>
      ) : (
        <div className="call-ring">
          <div className="call-avatar">🎙️</div>
          <h2>{otherName || "Call"}</h2>
          <p className="muted">{call.status === "calling" ? "Calling…" : "Connected"}</p>
          <audio ref={remoteRef} autoPlay />
        </div>
      )}
      {call.error && <p className="call-error">{call.error}</p>}
      <div className="call-actions call-actions-bottom">
        <button className="call-btn call-toggle" onClick={toggleMic}>{micOn ? "🎤" : "🔇"}</button>
        {call.isVideo && <button className="call-btn call-toggle" onClick={toggleCam}>{camOn ? "📷" : "🚫"}</button>}
        <button className="call-btn call-end" onClick={call.hangUp}>End</button>
      </div>
    </div>
  );
}
