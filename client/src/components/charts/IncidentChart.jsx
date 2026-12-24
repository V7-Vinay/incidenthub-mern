import { useMemo, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";

const RANGES = [
  { id: "12m", label: "12 months", days: 365 },
  { id: "30d", label: "30 days", days: 30 },
  { id: "7d", label: "7 days", days: 7 }
];

const buildTimeSeries = (incidents, rangeId) => {
  const now = new Date();

  if (rangeId === "12m") {
    const buckets = [];
    for (let i = 11; i >= 0; i -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      buckets.push({
        key,
        label: d.toLocaleDateString(undefined, { month: "short" }),
        total: 0,
        highPriority: 0
      });
    }
    const map = Object.fromEntries(buckets.map((b) => [b.key, b]));
    for (const inc of incidents) {
      const d = new Date(inc.createdAt);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      if (map[key]) {
        map[key].total += 1;
        if (inc.severity === "critical" || inc.severity === "high") {
          map[key].highPriority += 1;
        }
      }
    }
    return buckets;
  }

  const totalDays = rangeId === "7d" ? 7 : 30;
  const step = rangeId === "7d" ? 1 : 5;
  const buckets = [];

  for (let i = totalDays - 1; i >= 0; i -= step) {
    const end = new Date(now);
    end.setHours(23, 59, 59, 999);
    end.setDate(now.getDate() - i);

    const start = new Date(end);
    start.setDate(end.getDate() - (step - 1));
    start.setHours(0, 0, 0, 0);

    buckets.push({
      start: start.getTime(),
      end: end.getTime(),
      label: end.toLocaleDateString(undefined, {
        day: "numeric",
        month: "short"
      }),
      total: 0,
      highPriority: 0
    });
  }

  for (const inc of incidents) {
    const ts = new Date(inc.createdAt).getTime();
    const bucket = buckets.find((b) => ts >= b.start && ts <= b.end);
    if (bucket) {
      bucket.total += 1;
      if (inc.severity === "critical" || inc.severity === "high") {
        bucket.highPriority += 1;
      }
    }
  }

  return buckets;
};

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="rounded-xl border border-white/[0.1] bg-[#292933] px-3.5 py-2.5 text-xs shadow-xl">
      <p className="font-medium text-[#A3A3AD]">{label}</p>
      <div className="mt-1.5 space-y-1">
        {payload.map((entry) => (
          <div key={entry.dataKey} className="flex items-center gap-2">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: entry.color }}
            />
            <span className="font-semibold text-[#F5F5F7]">
              {entry.value} {entry.name}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

const IncidentChart = ({ incidents = [] }) => {
  const [range, setRange] = useState("30d");

  const chartData = useMemo(
    () => buildTimeSeries(incidents, range),
    [incidents, range]
  );

  return (
    <div className="flex h-full flex-col justify-between">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-medium text-[#F5F5F7]">
            Incident frequency
          </h3>
          <p className="text-[11px] text-[#A3A3AD]">
            Derived from {incidents.length} loaded backend incident records
          </p>
        </div>

        <div className="inline-flex items-center rounded-full border border-white/[0.06] bg-[#19191F] p-1">
          {RANGES.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setRange(r.id)}
              className={`rounded-full px-3.5 py-1 text-[11px] font-medium transition ${
                range === r.id
                  ? "bg-[#292933] text-[#F5F5F7]"
                  : "text-[#A3A3AD] hover:text-[#F5F5F7]"
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      <div className="h-56 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={chartData}
            margin={{ top: 8, right: 12, left: -20, bottom: 0 }}
          >
            <CartesianGrid
              stroke="rgba(255,255,255,0.06)"
              vertical={false}
            />
            <XAxis
              dataKey="label"
              stroke="#A3A3AD"
              tick={{ fill: "#A3A3AD", fontSize: 11 }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              allowDecimals={false}
              stroke="#A3A3AD"
              tick={{ fill: "#A3A3AD", fontSize: 11 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip content={<CustomTooltip />} />
            <Line
              type="monotone"
              dataKey="total"
              name="Incidents"
              stroke="#3B5BFF"
              strokeWidth={2.5}
              dot={false}
              activeDot={{ r: 5, fill: "#3B5BFF", stroke: "#F5F5F7", strokeWidth: 2 }}
            />
            <Line
              type="monotone"
              dataKey="highPriority"
              name="Critical / High"
              stroke="#F43F8E"
              strokeWidth={2.5}
              dot={false}
              activeDot={{ r: 5, fill: "#F43F8E", stroke: "#F5F5F7", strokeWidth: 2 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

export default IncidentChart;
