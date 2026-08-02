import { useEffect, useRef, useState } from "react";
import { useSocket } from "../contexts/SocketContext";
import toast from "react-hot-toast";

const ICE_SERVERS = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
    { urls: "stun:stun2.l.google.com:19302" },
  ],
};

/**
 * Acquire media stream with robust fallback for missing camera hardware or overconstrained devices.
 */
async function acquireUserMedia() {
  let hasVideoDevice = false;

  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    hasVideoDevice = devices.some((d) => d.kind === "videoinput");
  } catch (e) {
    console.warn("[MediaDevice] Enumerate devices failed:", e);
  }

  if (hasVideoDevice || !navigator.mediaDevices.enumerateDevices) {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: { echoCancellation: true, noiseSuppression: true },
      });
      return { stream, isVideoOff: false };
    } catch (err) {
      console.warn("[MediaDevice] High-res video stream failed, trying basic video:", err.message);
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        return { stream, isVideoOff: false };
      } catch (videoErr) {
        console.warn("[MediaDevice] Video device unavailable, falling back to audio-only:", videoErr.message);
      }
    }
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true },
      video: false,
    });
    toast.success("Connected in Voice-only mode.");
    return { stream, isVideoOff: true };
  } catch (audioErr) {
    console.error("[MediaDevice] Audio stream access failed:", audioErr);
    toast.error("Microphone access failed.");
    return { stream: null, isVideoOff: true };
  }
}

/**
 * Single Unified 1-on-1 Native WebRTC Hook for Quick Match, Direct Calls, and Personal Message Links.
 */
export default function useWebRTC(sessionId, initialIsInitiator, initialPartnerUserId) {
  const { socket } = useSocket();

  const [localStream, setLocalStream] = useState(null);
  const [remoteStream, setRemoteStream] = useState(null);
  const [isAudioMuted, setIsAudioMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [callConnected, setCallConnected] = useState(false);
  const [partnerMediaState, setPartnerMediaState] = useState({ isMuted: false, isVideoOff: false });
  const [partnerUser, setPartnerUser] = useState(null);
  const [isInitiator, setIsInitiator] = useState(() => (initialIsInitiator !== undefined ? Boolean(initialIsInitiator) : undefined));
  const [isPartnerConnected, setIsPartnerConnected] = useState(false);

  const pcRef = useRef(null);
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const pendingCandidatesRef = useRef([]);
  const hasOfferedRef = useRef(false);

  // 1. Media Stream Initialization
  useEffect(() => {
    let activeStream = null;

    async function initMedia() {
      console.log("[WebRTC Debug] Initializing camera & microphone...");
      const { stream, isVideoOff: videoOff } = await acquireUserMedia();
      if (stream) {
        activeStream = stream;
        setLocalStream(stream);
        setIsVideoOff(videoOff);
        console.log("[WebRTC Debug] Local stream acquired successfully!");
      }
    }

    initMedia();

    return () => {
      if (activeStream) {
        console.log("[WebRTC Debug] Stopping local stream tracks...");
        activeStream.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  // 2. Bind local stream to local video element
  useEffect(() => {
    if (localVideoRef.current && localStream) {
      localVideoRef.current.srcObject = localStream;
      localVideoRef.current.play().catch(() => {});
    }
  }, [localStream, localVideoRef]);

  // 3. Bind remote stream to remote video element
  useEffect(() => {
    if (remoteVideoRef.current && remoteStream) {
      console.log("[WebRTC Debug] Remote stream attached to video element!");
      remoteVideoRef.current.srcObject = remoteStream;
      remoteVideoRef.current.play().catch(() => {});
    }
  }, [remoteStream, remoteVideoRef]);

  // 4. Native RTCPeerConnection & Signaling Setup
  useEffect(() => {
    if (!localStream || !socket || !sessionId) return;

    console.log(`[WebRTC Debug] User joining call session: ${sessionId}`);

    // Create RTCPeerConnection
    const pc = new RTCPeerConnection(ICE_SERVERS);
    pcRef.current = pc;

    // Add local tracks
    localStream.getTracks().forEach((track) => {
      pc.addTrack(track, localStream);
    });

    // Remote track event
    pc.ontrack = (event) => {
      console.log("[WebRTC Debug] ontrack fired! Remote track received:", event.track.kind);
      const [incomingStream] = event.streams;
      if (incomingStream) {
        setRemoteStream(incomingStream);
        setCallConnected(true);
        console.log("[WebRTC Debug] Remote stream set to state!");
      }
    };

    // ICE Candidate event
    pc.onicecandidate = (event) => {
      if (event.candidate) {
        console.log("[WebRTC Debug] Local ICE candidate generated.");
        socket.emit("WEBRTC_SIGNAL", {
          sessionId,
          targetUserId: initialPartnerUserId,
          signal: { candidate: event.candidate },
        });
      }
    };

    // Connection state change
    pc.onconnectionstatechange = () => {
      console.log(`[WebRTC Debug] Peer connection state: ${pc.connectionState}`);
      if (pc.connectionState === "connected") {
        setCallConnected(true);
      } else if (pc.connectionState === "disconnected" || pc.connectionState === "failed") {
        setCallConnected(false);
      }
    };

    // Helper: Create and send Offer
    const createAndSendOffer = async () => {
      if (hasOfferedRef.current || !pcRef.current || pcRef.current.signalingState === "closed") return;
      try {
        console.log("[WebRTC Debug] Creating SDP Offer...");
        hasOfferedRef.current = true;
        const offer = await pcRef.current.createOffer();
        await pcRef.current.setLocalDescription(offer);
        console.log("[WebRTC Debug] Local description set. Emitting SDP offer to partner...");
        socket.emit("WEBRTC_SIGNAL", {
          sessionId,
          targetUserId: initialPartnerUserId,
          signal: { sdp: pcRef.current.localDescription },
        });
      } catch (err) {
        console.error("[WebRTC Debug] Error creating offer:", err);
        hasOfferedRef.current = false;
      }
    };

    // Process incoming WebRTC signal (SDP Offer/Answer or ICE Candidate)
    const handleIncomingSignal = async ({ signal }) => {
      if (!pc || pc.signalingState === "closed") return;

      try {
        if (signal?.sdp) {
          if (signal.sdp.type === "offer") {
            console.log("[WebRTC Debug] Offer received. Setting remote description...");
            await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
            console.log("[WebRTC Debug] Answer creating...");
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            console.log("[WebRTC Debug] Emitting SDP answer to partner...");
            socket.emit("WEBRTC_SIGNAL", {
              sessionId,
              targetUserId: initialPartnerUserId,
              signal: { sdp: pc.localDescription },
            });

            // Flush pending ICE candidates
            while (pendingCandidatesRef.current.length > 0) {
              const cand = pendingCandidatesRef.current.shift();
              console.log("[WebRTC Debug] Adding buffered ICE candidate after offer.");
              await pc.addIceCandidate(new RTCIceCandidate(cand));
            }
          } else if (signal.sdp.type === "answer") {
            console.log("[WebRTC Debug] Answer received. Setting remote description...");
            await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));

            // Flush pending ICE candidates
            while (pendingCandidatesRef.current.length > 0) {
              const cand = pendingCandidatesRef.current.shift();
              console.log("[WebRTC Debug] Adding buffered ICE candidate after answer.");
              await pc.addIceCandidate(new RTCIceCandidate(cand));
            }
          }
        } else if (signal?.candidate) {
          console.log("[WebRTC Debug] ICE candidate received.");
          if (pc.remoteDescription) {
            await pc.addIceCandidate(new RTCIceCandidate(signal.candidate));
          } else {
            console.log("[WebRTC Debug] Buffering ICE candidate before remote description.");
            pendingCandidatesRef.current.push(signal.candidate);
          }
        }
      } catch (err) {
        console.error("[WebRTC Debug] Signal processing error:", err);
      }
    };

    const handlePartnerState = ({ isMuted, isVideoOff }) => {
      setPartnerMediaState({ isMuted, isVideoOff });
    };

    const handlePartnerJoined = ({ user, readyToOffer }) => {
      console.log("[WebRTC Debug] Partner joined call session!", user?.fullName);
      if (user) setPartnerUser(user);
      setIsPartnerConnected(true);

      // If we are initiator and partner just joined, send SDP offer now!
      if (isInitiator) {
        createAndSendOffer();
      }
    };

    // Register Socket Listeners immediately
    socket.on("WEBRTC_SIGNAL", handleIncomingSignal);
    socket.on("PARTNER_MEDIA_STATE_CHANGED", handlePartnerState);
    socket.on("PARTNER_JOINED_SESSION", handlePartnerJoined);

    // Join Session socket room
    socket.emit("JOIN_CALL_SESSION", { sessionId }, (res) => {
      if (res?.success) {
        console.log("[WebRTC Debug] JOIN_CALL_SESSION response:", res);
        if (res.partner) setPartnerUser(res.partner);
        if (res.isPartnerConnected) setIsPartnerConnected(true);

        const resolvedIsInitiator = initialIsInitiator !== undefined ? Boolean(initialIsInitiator) : res.role === "initiator";
        setIsInitiator(resolvedIsInitiator);

        // If initiator and partner is already connected, send offer!
        if (resolvedIsInitiator && res.isPartnerConnected) {
          createAndSendOffer();
        }
      }
    });

    return () => {
      console.log("[WebRTC Debug] Cleaning up RTCPeerConnection...");
      socket.off("WEBRTC_SIGNAL", handleIncomingSignal);
      socket.off("PARTNER_MEDIA_STATE_CHANGED", handlePartnerState);
      socket.off("PARTNER_JOINED_SESSION", handlePartnerJoined);
      if (pcRef.current) {
        pcRef.current.close();
      }
    };
  }, [localStream, socket, sessionId, initialIsInitiator, initialPartnerUserId, isInitiator]);

  // Controls: Toggle Audio
  const toggleAudio = () => {
    if (localStream) {
      const audioTrack = localStream.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled;
        const newMuted = !audioTrack.enabled;
        setIsAudioMuted(newMuted);

        if (socket) {
          socket.emit("TOGGLE_MEDIA_STATE", {
            targetUserId: initialPartnerUserId,
            sessionId,
            isMuted: newMuted,
            isVideoOff,
          });
        }
      }
    }
  };

  // Controls: Toggle Video
  const toggleVideo = () => {
    if (localStream) {
      const videoTrack = localStream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.enabled = !videoTrack.enabled;
        const newVideoOff = !videoTrack.enabled;
        setIsVideoOff(newVideoOff);

        if (socket) {
          socket.emit("TOGGLE_MEDIA_STATE", {
            targetUserId: initialPartnerUserId,
            sessionId,
            isMuted: isAudioMuted,
            isVideoOff: newVideoOff,
          });
        }
      }
    }
  };

  // Leave Call
  const leaveCall = () => {
    console.log("[WebRTC Debug] Leaving call...");
    if (socket) {
      socket.emit("LEAVE_CALL", { targetUserId: initialPartnerUserId, sessionId });
    }
    if (localStream) {
      localStream.getTracks().forEach((t) => t.stop());
    }
    if (pcRef.current) {
      pcRef.current.close();
    }
  };

  return {
    localVideoRef,
    remoteVideoRef,
    localStream,
    remoteStream,
    isAudioMuted,
    isVideoOff,
    callConnected,
    partnerMediaState,
    partnerUser,
    toggleAudio,
    toggleVideo,
    leaveCall,
  };
}
