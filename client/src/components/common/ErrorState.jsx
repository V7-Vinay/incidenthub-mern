import { AlertTriangle, RefreshCw } from "lucide-react";

const ErrorState = ({
  title = "Unable to load data",
  message = "An unexpected error occurred.",
  onRetry
}) => (
  <div className="flex flex-col items-center justify-center rounded-2xl border border-[#F43F8E]/20 bg-[#202027] px-6 py-10 text-center">
    <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-[#F43F8E]/15 text-[#F43F8E]">
      <AlertTriangle className="h-5 w-5" />
    </div>
    <h3 className="text-sm font-semibold text-[#F5F5F7]">{title}</h3>
    <p className="mt-1 max-w-md text-xs text-[#A3A3AD]">{message}</p>
    {onRetry && (
      <button
        type="button"
        onClick={onRetry}
        className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#292933] px-4 py-2 text-xs font-medium text-[#F5F5F7] transition hover:bg-[#343442]"
      >
        <RefreshCw className="h-3.5 w-3.5" />
        Retry
      </button>
    )}
  </div>
);

export default ErrorState;
