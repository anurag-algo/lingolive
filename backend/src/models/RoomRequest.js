import mongoose from "mongoose";

const roomRequestSchema = new mongoose.Schema(
  {
    room: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Room",
      required: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    status: {
      type: String,
      enum: ["pending", "accepted", "rejected"],
      default: "pending",
    },
  },
  {
    timestamps: true,
  }
);

roomRequestSchema.index({ room: 1, user: 1 }, { unique: true });
roomRequestSchema.index({ room: 1, status: 1 });

const RoomRequest = mongoose.model("RoomRequest", roomRequestSchema);
export default RoomRequest;
