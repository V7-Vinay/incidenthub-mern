export const formatShortId = (id) => {
  if (!id) return "INC-0000";
  return `INC-${id.slice(-4).toUpperCase()}`;
};

export const formatRelativeTime = (dateInput) => {
  if (!dateInput) return "";
  const diffMs = Date.now() - new Date(dateInput).getTime();
  const minutes = Math.max(0, Math.floor(diffMs / 60000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ${minutes % 60}m`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(dateInput).toLocaleDateString();
};

export const formatDateTime = (dateInput) => {
  if (!dateInput) return "—";
  return new Date(dateInput).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
};

export const getInitials = (name = "") => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};
