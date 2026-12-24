import { Inbox } from "lucide-react";

const EmptyState = ({
  title = "No records found",
  description = "There is nothing to display here yet.",
  action
}) => (
  <div className="flex flex-col items-center justify-center rounded-2xl border border-white/[0.06] bg-[#202027] px-6 py-12 text-center">
    <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-[#292933] text-[#A3A3AD]">
      <Inbox className="h-5 w-5" />
    </div>
    <h3 className="text-sm font-semibold text-[#F5F5F7]">{title}</h3>
    <p className="mt-1 max-w-sm text-xs text-[#A3A3AD]">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export default EmptyState;
