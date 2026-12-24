const LoadingSpinner = ({ label = "Loading...", size = "md" }) => {
  const dim =
    size === "sm" ? "h-5 w-5 border-2" : size === "lg" ? "h-10 w-10 border-3" : "h-7 w-7 border-2";

  return (
    <div className="flex flex-col items-center justify-center gap-3 py-8 text-[#A3A3AD]">
      <div
        className={`${dim} animate-spin rounded-full border-[#2E2E38] border-t-[#3B5BFF]`}
      />
      {label && <span className="text-xs font-medium">{label}</span>}
    </div>
  );
};

export default LoadingSpinner;
