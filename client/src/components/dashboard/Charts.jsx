import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { BarChart3, PieChart as PieIcon } from 'lucide-react';
import { EmptyState } from '../common/ui';

const HEALTH_COLOURS = { Healthy: '#5dbb3a', Diseased: '#dc2626', Uncertain: '#f59e0b' };

export function HealthDonut({ stats }) {
  const data = [
    { name: 'Healthy', value: stats?.healthyPlants || 0 },
    { name: 'Diseased', value: stats?.diseasedPlants || 0 },
    { name: 'Uncertain', value: stats?.uncertainDetections || 0 },
  ].filter((d) => d.value > 0);

  return (
    <section className="card p-6" aria-label="Healthy versus diseased detections">
      <h2 className="mb-4 font-semibold">Healthy vs diseased</h2>
      {data.length === 0 ? (
        <EmptyState icon={PieIcon} title="No detections yet" message="Run your first leaf scan and the breakdown will appear here." />
      ) : (
        <ResponsiveContainer width="100%" height={280}>
          <PieChart>
            <Pie data={data} dataKey="value" nameKey="name" innerRadius={62} outerRadius={98} paddingAngle={3} strokeWidth={0}>
              {data.map((entry) => <Cell key={entry.name} fill={HEALTH_COLOURS[entry.name]} />)}
            </Pie>
            <Tooltip formatter={(value, name) => [`${value} detection${value === 1 ? '' : 's'}`, name]} />
            <Legend />
          </PieChart>
        </ResponsiveContainer>
      )}
    </section>
  );
}

export function DiseaseDistributionChart({ distribution }) {
  const data = (distribution || []).slice(0, 8).map((d) => ({
    name: d.crop ? `${d.crop} — ${d.name}` : d.name,
    count: d.count,
    percentage: d.percentage,
  }));

  return (
    <section className="card p-6" aria-label="Disease distribution">
      <h2 className="mb-4 font-semibold">Disease distribution</h2>
      {data.length === 0 ? (
        <EmptyState icon={BarChart3} title="Nothing to chart yet" message="Detected diseases from your scans will be summarised here." />
      ) : (
        <ResponsiveContainer width="100%" height={280}>
          <BarChart data={data} layout="vertical" margin={{ left: 8, right: 24 }}>
            <CartesianGrid strokeDasharray="3 3" horizontal={false} />
            <XAxis type="number" allowDecimals={false} />
            <YAxis type="category" dataKey="name" width={170} tick={{ fontSize: 11 }} />
            <Tooltip
              formatter={(value, _name, item) => [
                `${value} detection${value === 1 ? '' : 's'}${item?.payload?.percentage != null ? ` (${Number(item.payload.percentage).toFixed(1)}%)` : ''}`,
                'Count',
              ]}
            />
            <Bar dataKey="count" fill="#45884f" radius={[0, 8, 8, 0]} />
          </BarChart>
        </ResponsiveContainer>
      )}
    </section>
  );
}
