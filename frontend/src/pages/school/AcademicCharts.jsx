import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export function AttendanceTrendChart({ data }) {
  return (
    <div
      role="img"
      aria-label="Attendance percentage over time"
      style={{ width: '100%', height: 260 }}
    >
      <ResponsiveContainer>
        <LineChart data={data}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="date" />
          <YAxis domain={[0, 100]} unit="%" />
          <Tooltip />
          <Line type="monotone" dataKey="rate" stroke="var(--color-primary)" connectNulls={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function SubjectPerformanceChart({ data }) {
  return (
    <div role="img" aria-label="Average marks by subject" style={{ width: '100%', height: 260 }}>
      <ResponsiveContainer>
        <BarChart data={data}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="subjectName" />
          <YAxis domain={[0, 100]} unit="%" />
          <Tooltip />
          <Bar dataKey="averagePercentage" fill="var(--color-primary)" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ExaminationComparisonChart({ data }) {
  return (
    <div
      role="img"
      aria-label="Examination performance comparison"
      style={{ width: '100%', height: 260 }}
    >
      <ResponsiveContainer>
        <BarChart data={data}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="examination" />
          <YAxis domain={[0, 100]} unit="%" />
          <Tooltip />
          <Bar dataKey="percentage" fill="var(--color-primary)" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
