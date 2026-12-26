import { Line } from 'react-chartjs-2';
import {
  CategoryScale, Chart as ChartJS, Legend, LineElement, LinearScale, PointElement, Tooltip,
} from 'chart.js';
import { binSessions } from '../offline/stats';

ChartJS.register(CategoryScale, Legend, LineElement, LinearScale, PointElement, Tooltip);

const LATEST = '#257de0';
const EARLIER = '#f47230';
const GRID = '#e6e6e6';
const TEXT = '#666666';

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
  if (!sessions.length) {
    return (
      <p className="player-notice">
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

  const datasets = [line('Latest session', latest, LATEST)];
  if (earlier) datasets.push(line(`Average of ${past.length} earlier`, earlier, EARLIER));

  return (
    <figure className="focus-chart">
      <h3>Focus over the video</h3>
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
                title: { display: true, text: 'Video time', color: TEXT },
                ticks: { color: TEXT, maxTicksLimit: 10, maxRotation: 0 },
                grid: { display: false },
              },
              y: {
                min: 0,
                max: 100,
                title: { display: true, text: 'Focus', color: TEXT },
                ticks: { color: TEXT, stepSize: 25, callback: (value) => `${value}%` },
                grid: { color: GRID },
              },
            },
            plugins: {
              legend: { display: datasets.length > 1, labels: { color: TEXT, boxWidth: 12, boxHeight: 2 } },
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
