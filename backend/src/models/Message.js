import mongoose from "mongoose";

const messageSchema = new mongoose.Schema(
  {
    // The conversation this message belongs to (sorted userId pair, e.g. "userId1_userId2")
    conversationId: {
      type: String,
      required: true,
      index: true,
    },
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    receiver: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    content: {
      type: String,
      required: true,
      maxlength: [2000, "Message cannot exceed 2000 characters"],
      trim: true,
    },
    messageType: {
      type: String,
      enum: ["text", "image", "emoji", "system"],
      default: "text",
    },
    // For image messages (future)
    mediaUrl: {
      type: String,
      default: null,
    },
    // Read receipt
    readAt: {
      type: Date,
      default: null,
    },
    isDeleted: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

// Compound index for conversation queries
messageSchema.index({ conversationId: 1, createdAt: -1 });

const Message = mongoose.model("Message", messageSchema);
export default Message;
