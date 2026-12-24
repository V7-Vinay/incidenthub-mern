import { Search, X } from "lucide-react";

const SearchBar = ({
  value,
  onChange,
  placeholder = "Search incidents...",
  className = ""
}) => (
  <div className={`relative ${className}`}>
    <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#A3A3AD]" />
    <input
      type="text"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="w-full rounded-xl border border-white/[0.08] bg-[#202027] py-2 pr-9 pl-10 text-sm text-[#F5F5F7] placeholder-[#6E6E7A] transition focus:border-[#3B5BFF] focus:outline-none"
    />
    {value && (
      <button
        type="button"
        aria-label="Clear search"
        onClick={() => onChange("")}
        className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-full p-1 text-[#A3A3AD] hover:bg-[#292933] hover:text-[#F5F5F7]"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    )}
  </div>
);

export default SearchBar;
