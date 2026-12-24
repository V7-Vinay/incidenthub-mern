import { useState } from "react";
import { Send } from "lucide-react";
import { formatDateTime, getInitials } from "../../utils/formatters.js";

const CommentSection = ({
  comments,
  onAddComment,
  isSubmitting,
  readOnly = false
}) => {
  const [content, setContent] = useState("");
  const [localError, setLocalError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLocalError("");
    if (!content.trim()) {
      setLocalError("Comment cannot be empty.");
      return;
    }
    const ok = await onAddComment(content.trim());
    if (ok) {
      setContent("");
    }
  };

  return (
    <div className="space-y-4">
      {!readOnly && (
        <form onSubmit={handleSubmit} className="space-y-2">
          <textarea
            rows={3}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Add an investigation note or status update..."
            className="w-full rounded-xl border border-white/[0.08] bg-[#292933] px-3.5 py-2.5 text-sm text-[#F5F5F7] placeholder-[#6E6E7A] focus:border-[#3B5BFF] focus:outline-none"
          />
          {localError && (
            <p className="text-xs text-[#F43F8E]">{localError}</p>
          )}
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 rounded-xl bg-[#3B5BFF] px-4 py-2 text-xs font-medium text-white transition hover:bg-[#2F4CE6] disabled:opacity-60"
            >
              <Send className="h-3.5 w-3.5" />
              {isSubmitting ? "Posting..." : "Post comment"}
            </button>
          </div>
        </form>
      )}

      {comments.length === 0 ? (
        <p className="py-4 text-center text-xs text-[#A3A3AD]">
          No comments yet. Start the investigation thread above.
        </p>
      ) : (
        <div className="space-y-3">
          {comments.map((comment) => (
            <div
              key={comment._id}
              className="rounded-xl border border-white/[0.05] bg-[#292933]/60 p-3.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#3B5BFF]/20 text-[10px] font-semibold text-[#758EFF]">
                    {getInitials(comment.userId?.name)}
                  </div>
                  <div>
                    <span className="text-xs font-semibold text-[#F5F5F7]">
                      {comment.userId?.name || "Unknown"}
                    </span>
                    <span className="ml-2 text-[11px] capitalize text-[#A3A3AD]">
                      {comment.userId?.role}
                    </span>
                  </div>
                </div>
                <span className="text-[11px] text-[#A3A3AD]">
                  {formatDateTime(comment.createdAt)}
                </span>
              </div>
              <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-[#F5F5F7]/90">
                {comment.content}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default CommentSection;
