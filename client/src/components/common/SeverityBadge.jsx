const SEVERITY_STYLES = {
  critical: {
    dot: "bg-[#F43F8E]",
    pill: "bg-[#F43F8E]/15 text-[#F43F8E] border-[#F43F8E]/30",
    label: "Critical"
  },
  high: {
    dot: "bg-[#F59E0B]",
    pill: "bg-[#F59E0B]/15 text-[#F59E0B] border-[#F59E0B]/30",
    label: "High"
  },
  medium: {
    dot: "bg-[#3B5BFF]",
    pill: "bg-[#3B5BFF]/15 text-[#758EFF] border-[#3B5BFF]/30",
    label: "Medium"
  },
  low: {
    dot: "bg-[#22C55E]",
    pill: "bg-[#22C55E]/15 text-[#22C55E] border-[#22C55E]/30",
    label: "Low"
  }
};

const SeverityBadge = ({ severity }) => {
  const style = SEVERITY_STYLES[severity] || SEVERITY_STYLES.medium;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${style.pill}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
      {style.label}
    </span>
  );
};

export default SeverityBadge;
