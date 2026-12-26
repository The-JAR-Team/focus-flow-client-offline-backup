import { Line } from 'react-chartjs-2';
import {
  CategoryScale, Chart as ChartJS, Legend, LineElement, LinearScale, PointElement, Tooltip,
} from 'chart.js';
import useTheme from '../hooks/useTheme';
import { binSessions } from '../offline/stats';

ChartJS.defaults.font.family = "'Rubik Variable', sans-serif";

ChartJS.register(CategoryScale, Legend, LineElement, LinearScale, PointElement, Tooltip);

// Checked for contrast and color blindness on each theme's background.
const COLORS = {
  light: { latest: '#257de0', earlier: '#f47230', grid: '#e2e5e9', text: '#5b626d' },
  dark: { latest: '#338ced', earlier: '#e76624', grid: '#2d3035', text: '#a3a8b0' },
};

const mean = (values) => {
  const known = values.filter((value) => value !== null);
  return known.length ? Math.round(known.reduce((a, b) => a + b, 0) / known.length) : null;
};

const line = (label, data, color) => ({
  label,
  data,
  borderColor: color,
  backgroundColor: color,
  borderWidth: 2,
  pointRadius: data.map((value, i) => (
    // A lone slice has no neighbour to draw a line to, so show it as a dot.
    value !== null && (data[i - 1] ?? null) === null && (data[i + 1] ?? null) === null ? 4 : 0)),
  pointHoverRadius: 5,
  pointHitRadius: 12,
});

const percent = (value) => (value === null ? '–' : `${value}%`);

/** Focus over video time: the latest session, optionally against the earlier ones. */
function FocusChart({ sessions, durationSeconds, compare }) {
  const colors = COLORS[useTheme().theme];
  if (!sessions.length) {
    return (
      <p className="notice">
        No focus data yet. Watch for at least 10 seconds with the camera on, then try again.
      </p>
    );
  }

  const { labels, series } = binSessions(sessions, durationSeconds);
  const latest = series[series.length - 1];
  const past = series.slice(0, -1);
  const earlier = compare && past.length
    ? labels.map((_, i) => mean(past.map((values) => values[i])))
    : null;

  const datasets = [line('Latest session', latest, colors.latest)];
  if (earlier) datasets.push(line(`Average of ${past.length} earlier`, earlier, colors.earlier));

  return (
    <figure className="focus-chart">
      <h2>Focus over the video</h2>
      <p>
        Latest session average: <strong>{percent(mean(latest))}</strong>
        {earlier && <> · Earlier average: <strong>{percent(mean(earlier))}</strong></>}
        {compare && !earlier && ' · No earlier sessions to compare with yet.'}
      </p>
      <div className="focus-chart-plot">
        <Line
          data={{ labels, datasets }}
          options={{
            maintainAspectRatio: false,
            interaction: { mode: 'index', intersect: false },
            scales: {
              x: {
                title: { display: true, text: 'Video time', color: colors.text },
                ticks: { color: colors.text, maxTicksLimit: 10, maxRotation: 0 },
                grid: { display: false },
              },
              y: {
                min: 0,
                max: 100,
                title: { display: true, text: 'Focus', color: colors.text },
                ticks: { color: colors.text, stepSize: 25, callback: (value) => `${value}%` },
                grid: { color: colors.grid },
              },
            },
            plugins: {
              legend: { display: datasets.length > 1, labels: { color: colors.text, boxWidth: 12, boxHeight: 2 } },
              tooltip: { callbacks: { label: (item) => `${item.dataset.label}: ${item.parsed.y}%` } },
            },
          }}
        />
      </div>
      <details>
        <summary>Show as table</summary>
        <table>
          <thead>
            <tr>
              <th>Video time</th>
              {datasets.map((dataset) => <th key={dataset.label}>{dataset.label}</th>)}
            </tr>
          </thead>
          <tbody>
            {labels.map((label, i) => (datasets.some((d) => d.data[i] !== null) ? (
              <tr key={label}>
                <td>{label}</td>
                {datasets.map((dataset) => <td key={dataset.label}>{percent(dataset.data[i])}</td>)}
              </tr>
            ) : null))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}

export default FocusChart;
