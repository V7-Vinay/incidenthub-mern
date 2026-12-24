import { ChevronDown } from "lucide-react";

const FilterDropdown = ({
  label,
  value,
  onChange,
  options,
  allLabel = "All",
  className = ""
}) => (
  <div className={`relative inline-flex items-center ${className}`}>
    {label && (
      <span className="mr-2 hidden text-xs text-[#A3A3AD] sm:inline">
        {label}
      </span>
    )}
    <div className="relative">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={label || allLabel}
        className="appearance-none rounded-xl border border-white/[0.08] bg-[#292933] py-1.5 pr-8 pl-3 text-xs font-medium text-[#F5F5F7] transition hover:border-white/[0.16] focus:border-[#3B5BFF] focus:outline-none"
      >
        {allLabel && <option value="">{allLabel}</option>}
        {options.map((opt) => (
          <option key={opt.value} value={opt.value} className="bg-[#202027]">
            {opt.label}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#A3A3AD]" />
    </div>
  </div>
);

export default FilterDropdown;
