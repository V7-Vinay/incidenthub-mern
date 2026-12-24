const StatCard = ({ label, value, icon: Icon, accentColor = "text-[#F5F5F7]", sublabel }) => (
  <div className="flex items-center gap-3">
    {Icon && (
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/[0.08] bg-[#202027]">
        <Icon className={`h-4 w-4 ${accentColor}`} />
      </div>
    )}
    <div>
      <div className="text-3xl font-semibold tracking-tight text-[#F5F5F7] sm:text-4xl">
        {value ?? 0}
      </div>
      <div className="text-xs text-[#A3A3AD]">
        {label}
        {sublabel ? ` • ${sublabel}` : ""}
      </div>
    </div>
  </div>
);

export default StatCard;
