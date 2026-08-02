import { useEffect, useRef, useState } from "react";
import { useParams, useNavigate } from "react-router";
import useAuthUser from "../hooks/useAuthUser";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getConversations, getMessages, sendMessage, getUserProfile } from "../lib/api";
import { useSocket } from "../contexts/SocketContext";
import {
  SendIcon,
  VideoIcon,
  SearchIcon,
  ArrowLeftIcon,
  CheckCheckIcon,
  MessageSquareIcon,
} from "lucide-react";
import toast from "react-hot-toast";

const FLAG_MAP = {
  english: "🇬🇧", spanish: "🇪🇸", french: "🇫🇷", german: "🇩🇪",
  japanese: "🇯🇵", chinese: "🇨🇳", korean: "🇰🇷", portuguese: "🇧🇷",
  italian: "🇮🇹", russian: "🇷🇺", arabic: "🇸🇦", hindi: "🇮🇳",
};
const getFlag = (lang) => FLAG_MAP[lang?.toLowerCase()] || "🌐";

const ChatPage = () => {
  const { userId: targetUserId } = useParams();
  const navigate = useNavigate();
  const { authUser } = useAuthUser();
  const { socket, isOnline } = useSocket();
  const queryClient = useQueryClient();

  const [messageText, setMessageText] = useState("");
  const [messages, setMessages] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [isPartnerTyping, setIsPartnerTyping] = useState(false);

  const messagesEndRef = useRef(null);
  const typingTimeoutRef = useRef(null);

  // Load conversations list
  const { data: conversations = [], isLoading: loadingConvs } = useQuery({
    queryKey: ["conversations"],
    queryFn: getConversations,
    enabled: !!authUser,
  });

  // Load active partner info if selected
  const { data: partnerUser } = useQuery({
    queryKey: ["userProfile", targetUserId],
    queryFn: () => getUserProfile(targetUserId),
    enabled: !!targetUserId,
  });

  // Load messages for selected user
  const { data: fetchedMessages, isLoading: loadingMsgs } = useQuery({
    queryKey: ["messages", targetUserId],
    queryFn: () => getMessages(targetUserId),
    enabled: !!targetUserId,
  });

  // Sync fetchedMessages safely into local state
  useEffect(() => {
    if (fetchedMessages) {
      setMessages(fetchedMessages);
    } else {
      setMessages([]);
    }
  }, [fetchedMessages, targetUserId]);

  // Clean up typing timeout on unmount
  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    };
  }, []);

  // Auto-scroll to bottom on messages update
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isPartnerTyping]);

  // Real-time socket event listeners with strict deduplication
  useEffect(() => {
    if (!socket) return;

    const handleNewMessage = ({ message }) => {
      if (!message) return;

      const senderId = (message.sender?._id || message.sender)?.toString();
      const targetId = targetUserId?.toString();

      if (senderId === targetId || senderId === authUser?._id?.toString()) {
        setMessages((prev) => {
          if (prev.some((m) => m._id === message._id)) return prev;
          return [...prev, message];
        });
        setIsPartnerTyping(false);
      }
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
    };

    const handleUserTyping = ({ senderId }) => {
      if (senderId?.toString() === targetUserId?.toString()) {
        setIsPartnerTyping(true);
      }
    };

    const handleUserStopTyping = ({ senderId }) => {
      if (senderId?.toString() === targetUserId?.toString()) {
        setIsPartnerTyping(false);
      }
    };

    socket.on("NEW_MESSAGE", handleNewMessage);
    socket.on("USER_TYPING", handleUserTyping);
    socket.on("USER_STOP_TYPING", handleUserStopTyping);

    return () => {
      socket.off("NEW_MESSAGE", handleNewMessage);
      socket.off("USER_TYPING", handleUserTyping);
      socket.off("USER_STOP_TYPING", handleUserStopTyping);
    };
  }, [socket, targetUserId, authUser?._id, queryClient]);

  // Send message mutation
  const { mutate: doSendMessage, isPending: sending } = useMutation({
    mutationFn: ({ text }) => sendMessage(targetUserId, text),
    onSuccess: (newMsg) => {
      setMessages((prev) => {
        if (prev.some((m) => m._id === newMsg._id)) return prev;
        return [...prev, newMsg];
      });
      setMessageText("");
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
    },
    onError: (err) => {
      toast.error(err?.response?.data?.message || "Failed to send message");
    },
  });

  const handleInputChange = (e) => {
    setMessageText(e.target.value);
    if (!socket || !targetUserId) return;

    socket.emit("USER_TYPING", { targetUserId });

    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);

    typingTimeoutRef.current = setTimeout(() => {
      socket.emit("USER_STOP_TYPING", { targetUserId });
    }, 2000);
  };

  const handleSend = (e) => {
    e.preventDefault();
    if (!messageText.trim() || sending || !targetUserId) return;
    if (socket && targetUserId) {
      socket.emit("USER_STOP_TYPING", { targetUserId });
    }
    doSendMessage({ text: messageText });
  };

  // Start Call Handler — Sends link AND navigates caller immediately
  const handleStartCall = () => {
    if (!targetUserId) return;
    const sessionId = [authUser._id, targetUserId].sort().join("-");
    const callUrl = `/call/${sessionId}`;

    // Send call link message
    doSendMessage({
      text: `📹 I've started a video call session! Join me here: ${window.location.origin}${callUrl}`,
    });

    toast.success("Call link sent! Entering call...");

    // Navigate caller immediately to call page
    navigate(callUrl, {
      state: { role: "initiator", partner: activePartner },
    });
  };

  // Join Call Link click handler in chat bubble
  const handleJoinCallLink = (linkUrl) => {
    if (!linkUrl) return;
    const path = linkUrl.replace(window.location.origin, "");
    navigate(path, {
      state: { partner: activePartner },
    });
  };

  const filteredConvs = conversations.filter(
    (c) =>
      !searchTerm ||
      c.friend?.fullName?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const activePartner = partnerUser || conversations.find((c) => c.friend?._id === targetUserId)?.friend;

  return (
    <div className="h-screen flex overflow-hidden" style={{ background: "#0b0d17" }}>
      {/* Conversations Sidebar List */}
      <div
        className={`w-full md:w-80 flex-shrink-0 flex flex-col h-full border-r ${
          targetUserId ? "hidden md:flex" : "flex"
        }`}
        style={{
          background: "rgba(11,13,23,0.98)",
          borderColor: "rgba(255,255,255,0.06)",
        }}
      >
        {/* Sidebar Header */}
        <div className="p-4 border-b" style={{ borderColor: "rgba(255,255,255,0.06)" }}>
          <h1 className="text-xl font-bold mb-3 text-white" style={{ fontFamily: "'Outfit', sans-serif" }}>
            Messages
          </h1>
          <div className="relative">
            <SearchIcon size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search conversations..."
              className="w-full pl-8 pr-3 py-2 rounded-xl text-xs outline-none bg-white/5 border border-white/10 text-white"
            />
          </div>
        </div>

        {/* Conversation Items */}
        <div className="flex-1 overflow-y-auto p-2 space-y-1 scrollbar-thin">
          {loadingConvs ? (
            <div className="space-y-2 p-2">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="h-14 rounded-xl skeleton" />
              ))}
            </div>
          ) : filteredConvs.length === 0 ? (
            <div className="text-center py-12 px-4">
              <MessageSquareIcon size={36} className="mx-auto mb-3 opacity-20 text-purple-400" />
              <p className="text-xs font-semibold text-slate-400">No active chats</p>
              <p className="text-xs mt-1 text-slate-500">Connect with friends to start chatting!</p>
            </div>
          ) : (
            filteredConvs.map(({ friend, lastMessage, unreadCount }) => {
              const isSelected = friend._id === targetUserId;
              const online = isOnline(friend._id);
              return (
                <button
                  key={friend._id}
                  onClick={() => navigate(`/chat/${friend._id}`)}
                  className={`w-full flex items-center gap-3 p-3 rounded-xl transition-all text-left ${
                    isSelected ? "bg-purple-950/40 border-l-4 border-purple-500" : "hover:bg-white/5 border-l-4 border-transparent"
                  }`}
                >
                  <div className="relative flex-shrink-0">
                    <img
                      src={friend.profilePic || `https://api.dicebear.com/9.x/bottts/svg?seed=${friend._id}`}
                      alt={friend.fullName}
                      className="w-10 h-10 rounded-xl object-cover"
                    />
                    {online && (
                      <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 bg-emerald-400 border-slate-950" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-semibold truncate text-white">{friend.fullName}</p>
                      {lastMessage?.createdAt && (
                        <span className="text-[10px] text-slate-400">
                          {new Date(lastMessage.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                        </span>
                      )}
                    </div>
                    <p className="text-xs truncate mt-0.5 text-slate-400">
                      {lastMessage?.content || "Tap to chat..."}
                    </p>
                  </div>
                  {unreadCount > 0 && (
                    <span className="w-4 h-4 rounded-full text-[10px] font-bold flex items-center justify-center bg-purple-600 text-white flex-shrink-0">
                      {unreadCount}
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Active Conversation Right Pane */}
      <div className={`flex-1 flex flex-col h-full ${!targetUserId ? "hidden md:flex" : "flex"}`}>
        {targetUserId ? (
          <>
            {/* Header with Back Button */}
            <div className="px-6 py-3 border-b flex items-center justify-between flex-shrink-0 bg-slate-950/80 backdrop-blur-md border-white/10">
              <div className="flex items-center gap-3">
                {/* Back Button */}
                <button
                  onClick={() => navigate("/chat")}
                  className="p-1.5 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition-colors flex items-center gap-1 text-xs font-semibold"
                  title="Back to Conversations"
                >
                  <ArrowLeftIcon size={18} />
                  <span className="hidden sm:inline">Back</span>
                </button>

                <div className="relative">
                  <img
                    src={activePartner?.profilePic || `https://api.dicebear.com/9.x/bottts/svg?seed=${targetUserId}`}
                    alt="Partner"
                    className="w-9 h-9 rounded-xl object-cover"
                  />
                  {isOnline(targetUserId) && (
                    <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 bg-emerald-400 border-slate-950" />
                  )}
                </div>

                <div>
                  <h2 className="font-semibold text-sm text-white flex items-center gap-2">
                    {activePartner?.fullName || "Chat Partner"}
                    {activePartner?.nativeLanguage && (
                      <span className="text-xs">{getFlag(activePartner.nativeLanguage)}</span>
                    )}
                  </h2>
                  <p className="text-xs" style={{ color: isOnline(targetUserId) ? "#34d399" : "rgba(240,244,255,0.35)" }}>
                    {isOnline(targetUserId) ? "Online now" : "Offline"}
                  </p>
                </div>
              </div>

              {/* Start Call Button */}
              <div className="flex items-center gap-2">
                <button
                  onClick={handleStartCall}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-white transition-all shadow-lg"
                  style={{
                    background: "linear-gradient(135deg, #7c3aed, #0891b2)",
                  }}
                  title="Start video call"
                >
                  <VideoIcon size={14} />
                  <span>Start Call</span>
                </button>
              </div>
            </div>

            {/* Messages Scroll Area */}
            <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-3 scrollbar-thin">
              {loadingMsgs ? (
                <div className="space-y-4">
                  {[...Array(4)].map((_, i) => (
                    <div key={i} className={`h-12 w-48 rounded-2xl skeleton ${i % 2 === 0 ? "ml-auto" : "mr-auto"}`} />
                  ))}
                </div>
              ) : messages.length === 0 ? (
                <div className="text-center py-20">
                  <MessageSquareIcon size={40} className="mx-auto mb-3 opacity-20 text-purple-400" />
                  <p className="text-xs font-semibold text-slate-300">No messages yet</p>
                  <p className="text-xs mt-1 text-slate-500">Say hello to start practicing!</p>
                </div>
              ) : (
                messages.map((msg) => {
                  const senderIdStr = (msg.sender?._id || msg.sender)?.toString();
                  const authIdStr = authUser?._id?.toString();
                  const isMe = senderIdStr === authIdStr;
                  const isCallLink = msg.content?.includes("/call/");

                  return (
                    <div
                      key={msg._id || Math.random()}
                      className={`flex items-end gap-2.5 ${isMe ? "justify-end" : "justify-start"}`}
                    >
                      {!isMe && (
                        <img
                          src={activePartner?.profilePic || `https://api.dicebear.com/9.x/bottts/svg?seed=${targetUserId}`}
                          alt="Avatar"
                          className="w-7 h-7 rounded-full object-cover flex-shrink-0 mb-1 border border-white/10"
                        />
                      )}

                      <div
                        className="max-w-[75%] md:max-w-md px-4 py-2.5 rounded-2xl text-sm leading-relaxed shadow-lg relative group"
                        style={{
                          background: isMe ? "linear-gradient(135deg, #7c3aed, #6d28d9)" : "#1e2235",
                          border: isMe ? "1px solid rgba(167,139,250,0.3)" : "1px solid rgba(255,255,255,0.08)",
                          color: "#f0f4ff",
                          borderBottomRightRadius: isMe ? "4px" : "16px",
                          borderBottomLeftRadius: !isMe ? "4px" : "16px",
                        }}
                      >
                        {!isMe && activePartner?.fullName && (
                          <p className="text-[11px] font-bold text-teal-400 mb-0.5">
                            {activePartner.fullName.split(" ")[0]}
                          </p>
                        )}

                        {isCallLink ? (
                          <div>
                            <p className="font-semibold mb-1.5 flex items-center gap-1.5 text-xs text-amber-300">
                              <VideoIcon size={14} /> Video Call Invitation
                            </p>
                            <p className="text-xs mb-3 opacity-90">{msg.content}</p>
                            <button
                              onClick={() => handleJoinCallLink(msg.content.split(" ").pop())}
                              className="px-3.5 py-1.5 rounded-lg text-xs font-bold text-slate-950 bg-emerald-400 hover:bg-emerald-300 transition-colors shadow-md"
                            >
                              Join Video Call →
                            </button>
                          </div>
                        ) : (
                          <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                        )}

                        <div className={`flex items-center gap-1 mt-1 text-[10px] ${isMe ? "justify-end text-purple-200/70" : "justify-start text-slate-400"}`}>
                          <span>
                            {new Date(msg.createdAt || Date.now()).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                          {isMe && <CheckCheckIcon size={13} className="text-emerald-400" />}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}

              {isPartnerTyping && (
                <div className="flex items-center gap-2.5">
                  <img src={activePartner?.profilePic || `https://api.dicebear.com/9.x/bottts/svg?seed=${targetUserId}`} alt="Avatar" className="w-7 h-7 rounded-full object-cover flex-shrink-0" />
                  <div className="flex items-center gap-1.5 px-4 py-2.5 rounded-2xl rounded-bl-xs text-xs bg-slate-800 border border-white/10">
                    <span className="w-1.5 h-1.5 rounded-full bg-purple-400 animate-bounce" style={{ animationDelay: "0ms" }} />
                    <span className="w-1.5 h-1.5 rounded-full bg-purple-400 animate-bounce" style={{ animationDelay: "150ms" }} />
                    <span className="w-1.5 h-1.5 rounded-full bg-purple-400 animate-bounce" style={{ animationDelay: "300ms" }} />
                    <span className="text-[11px] text-slate-400 ml-1">
                      {activePartner?.fullName?.split(" ")[0]} is typing...
                    </span>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Input Bar */}
            <form onSubmit={handleSend} className="p-3 md:p-4 border-t flex items-center gap-3 flex-shrink-0 bg-slate-950/90 border-white/10">
              <input
                type="text"
                value={messageText}
                onChange={handleInputChange}
                placeholder={`Message ${activePartner?.fullName?.split(" ")[0] || "partner"}...`}
                className="flex-1 px-4 py-3 rounded-xl text-sm outline-none bg-white/5 border border-white/10 text-white"
              />
              <button
                type="submit"
                disabled={!messageText.trim() || sending}
                className="p-3 rounded-xl font-semibold text-white transition-all flex-shrink-0"
                style={{
                  background: !messageText.trim() || sending ? "rgba(124,58,237,0.3)" : "linear-gradient(135deg, #7c3aed, #0891b2)",
                }}
              >
                <SendIcon size={16} />
              </button>
            </form>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
            <MessageSquareIcon size={48} className="mb-4 opacity-15 text-purple-400" />
            <h2 className="text-xl font-bold mb-1 text-white" style={{ fontFamily: "'Outfit', sans-serif" }}>
              Your Conversations
            </h2>
            <p className="text-xs max-w-xs text-slate-400">
              Select a conversation from the sidebar to chat, or start a new conversation with a friend.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default ChatPage;
