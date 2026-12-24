import { ChevronLeft, ChevronRight } from "lucide-react";

const Pagination = ({ page, totalPages, total, onPageChange }) => {
  if (!totalPages || totalPages <= 1) return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pt-4 text-xs text-[#A3A3AD]">
      <span>
        Page <strong className="text-[#F5F5F7]">{page}</strong> of{" "}
        <strong className="text-[#F5F5F7]">{totalPages}</strong>
        {typeof total === "number" && ` (${total} total)`}
      </span>

      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="inline-flex items-center gap-1 rounded-xl border border-white/[0.08] bg-[#202027] px-3 py-1.5 font-medium text-[#F5F5F7] transition hover:bg-[#292933] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          Prev
        </button>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="inline-flex items-center gap-1 rounded-xl border border-white/[0.08] bg-[#202027] px-3 py-1.5 font-medium text-[#F5F5F7] transition hover:bg-[#292933] disabled:cursor-not-allowed disabled:opacity-40"
        >
          Next
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
};

export default Pagination;
