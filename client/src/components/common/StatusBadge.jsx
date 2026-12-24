const STATUS_STYLES = {
  open: {
    pill: "bg-[#3B5BFF] text-white",
    label: "Open"
  },
  in_progress: {
    pill: "bg-[#F5F5F7] text-[#111114]",
    label: "In Progress"
  },
  resolved: {
    pill: "bg-[#22C55E]/20 text-[#22C55E] border border-[#22C55E]/30",
    label: "Resolved"
  },
  closed: {
    pill: "bg-[#292933] text-[#A3A3AD] border border-white/[0.08]",
    label: "Closed"
  }
};

const StatusBadge = ({ status }) => {
  const style = STATUS_STYLES[status] || STATUS_STYLES.open;

  return (
    <span
      className={`inline-flex items-center rounded-full px-3 py-1 text-[11px] font-semibold tracking-wide ${style.pill}`}
    >
      {style.label}
    </span>
  );
};

export default StatusBadge;
