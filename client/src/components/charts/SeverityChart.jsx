import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";

const SEVERITY_COLORS = {
  critical: "#F43F8E",
  high: "#F59E0B",
  medium: "#3B5BFF",
  low: "#22C55E"
};

const SeverityChart = ({ bySeverity = {} }) => {
  const total =
    (bySeverity.critical || 0) +
    (bySeverity.high || 0) +
    (bySeverity.medium || 0) +
    (bySeverity.low || 0);

  const items = [
    { key: "critical", name: "Critical", value: bySeverity.critical || 0 },
    { key: "high", name: "High", value: bySeverity.high || 0 },
    { key: "medium", name: "Medium", value: bySeverity.medium || 0 },
    { key: "low", name: "Low", value: bySeverity.low || 0 }
  ];

  const chartData =
    total > 0
      ? items.filter((i) => i.value > 0)
      : [{ key: "empty", name: "No data", value: 1 }];

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row sm:justify-between">
      <div className="relative h-44 w-44 shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={chartData}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius={48}
              outerRadius={72}
              paddingAngle={total > 0 ? 3 : 0}
              stroke="none"
            >
              {chartData.map((entry) => (
                <Cell
                  key={entry.key}
                  fill={
                    entry.key === "empty"
                      ? "#292933"
                      : SEVERITY_COLORS[entry.key]
                  }
                />
              ))}
            </Pie>
            {total > 0 && (
              <Tooltip
                contentStyle={{
                  backgroundColor: "#292933",
                  border: "1px solid rgba(255,255,255,0.1)",
                  borderRadius: "12px",
                  fontSize: "12px",
                  color: "#F5F5F7"
                }}
              />
            )}
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-semibold text-[#F5F5F7]">{total}</span>
          <span className="text-[10px] uppercase tracking-wider text-[#A3A3AD]">
            Total
          </span>
        </div>
      </div>

      <div className="w-full space-y-2">
        {items.map((item) => {
          const pct = total > 0 ? Math.round((item.value / total) * 100) : 0;
          return (
            <div
              key={item.key}
              className="flex items-center justify-between rounded-xl bg-[#292933]/60 px-3 py-1.5 text-xs"
            >
              <div className="flex items-center gap-2">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: SEVERITY_COLORS[item.key] }}
                />
                <span className="text-[#F5F5F7]">{item.name}</span>
              </div>
              <span className="shrink-0 whitespace-nowrap font-mono text-[#A3A3AD]">
                <strong className="text-[#F5F5F7]">{item.value}</strong> ({pct}%)
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default SeverityChart;
