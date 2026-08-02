import mongoose from "mongoose";

const roomSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Room name is required"],
      trim: true,
      maxlength: [60, "Room name cannot exceed 60 characters"],
    },
    description: {
      type: String,
      default: "",
      maxlength: [300, "Description cannot exceed 300 characters"],
    },
    topic: {
      type: String,
      default: "Open Conversation",
      maxlength: [100, "Topic cannot exceed 100 characters"],
    },
    language: {
      type: String,
      required: [true, "Room language is required"],
    },
    host: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    participants: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],
    maxParticipants: {
      type: Number,
      default: 4,
      min: 2,
      max: 5,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    roomType: {
      type: String,
      enum: ["video", "voice"],
      default: "video",
    },
  },
  {
    timestamps: true,
  }
);

roomSchema.index({ language: 1, isActive: 1 });
roomSchema.index({ isActive: 1, createdAt: -1 });

const Room = mongoose.model("Room", roomSchema);
export default Room;
