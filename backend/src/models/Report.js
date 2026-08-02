import mongoose from "mongoose";

const reportSchema = new mongoose.Schema(
  {
    reporter: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    reported: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    reason: {
      type: String,
      enum: [
        "HARASSMENT",
        "SPAM",
        "INAPPROPRIATE_CONTENT",
        "HATE_SPEECH",
        "IMPERSONATION",
        "UNDERAGE",
        "OTHER",
      ],
      required: true,
    },
    description: {
      type: String,
      maxlength: [500, "Description cannot exceed 500 characters"],
      default: "",
    },
    // Optional session context
    sessionId: {
      type: String,
      default: null,
    },
    status: {
      type: String,
      enum: ["pending", "reviewed", "resolved", "dismissed"],
      default: "pending",
    },
  },
  {
    timestamps: true,
  }
);

reportSchema.index({ reported: 1, status: 1 });
reportSchema.index({ reporter: 1, reported: 1 });

const Report = mongoose.model("Report", reportSchema);
export default Report;
