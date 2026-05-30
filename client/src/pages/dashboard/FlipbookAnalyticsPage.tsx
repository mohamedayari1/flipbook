import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  ArrowLeft,
  Eye,
  Users,
  Clock,
  BarChart3,
} from 'lucide-react';
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { Button, Spinner } from '@/components/ui';
import { analyticsApi, FlipbookAnalytics } from '@/api/analytics';

function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
}

export function FlipbookAnalyticsPage() {
  const { flipbookId } = useParams<{ flipbookId: string }>();
  const [analytics, setAnalytics] = useState<FlipbookAnalytics | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [period, setPeriod] = useState(30);

  useEffect(() => {
    if (!flipbookId) return;

    const fetchAnalytics = async () => {
      setIsLoading(true);
      try {
        const data = await analyticsApi.getFlipbookAnalytics(flipbookId, period);
        setAnalytics(data);
      } catch (err: any) {
        toast.error(err.message || 'Failed to load analytics');
      } finally {
        setIsLoading(false);
      }
    };

    fetchAnalytics();
  }, [flipbookId, period]);

  if (isLoading) {
    return (
      <div className="flex justify-center py-12">
        <Spinner size="lg" />
      </div>
    );
  }

  if (!analytics) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-600">Failed to load analytics</p>
        <Link to="/dashboard/analytics">
          <Button variant="secondary" className="mt-4">
            <ArrowLeft className="h-4 w-4" />
            Back to Analytics
          </Button>
        </Link>
      </div>
    );
  }

  const stats = [
    {
      label: 'Total Views',
      value: analytics.totalViews.toLocaleString(),
      icon: Eye,
      color: 'text-blue-600 bg-blue-100',
    },
    {
      label: 'Unique Viewers',
      value: analytics.uniqueViews.toLocaleString(),
      icon: Users,
      color: 'text-green-600 bg-green-100',
    },
    {
      label: 'Avg. Time Spent',
      value: formatDuration(analytics.avgTimeSeconds),
      icon: Clock,
      color: 'text-purple-600 bg-purple-100',
    },
  ];

  // Format chart data
  const viewsChartData = analytics.dailyStats.map((stat) => ({
    date: new Date(stat.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    views: stat.views,
    uniqueViews: stat.uniqueViews,
  }));

  const pageChartData = analytics.pageStats.map((stat) => ({
    page: `Page ${stat.pageNumber}`,
    views: stat.views,
    avgTime: stat.avgTimeSeconds,
  }));

  return (
    <div>
      {/* Header */}
      <div className="flex items-center gap-4 mb-6">
        <Link
          to="/dashboard/analytics"
          className="rounded-lg p-2 hover:bg-gray-100 transition-colors"
        >
          <ArrowLeft className="h-5 w-5 text-gray-600" />
        </Link>
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-gray-900">{analytics.flipbook.title}</h1>
          <p className="text-sm text-gray-500">
            {analytics.flipbook.pageCount} pages
          </p>
        </div>

        <select
          value={period}
          onChange={(e) => setPeriod(Number(e.target.value))}
          className="rounded-lg border border-gray-300 px-4 py-2 focus:border-primary-500 focus:outline-none"
        >
          <option value={7}>Last 7 days</option>
          <option value={30}>Last 30 days</option>
          <option value={90}>Last 90 days</option>
          <option value={365}>Last year</option>
        </select>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 sm:grid-cols-3 mb-8">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <div key={stat.label} className="rounded-xl bg-white p-6 shadow-sm">
              <div className="flex items-center gap-4">
                <div className={`flex h-12 w-12 items-center justify-center rounded-lg ${stat.color}`}>
                  <Icon className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-sm text-gray-600">{stat.label}</p>
                  <p className="text-2xl font-bold text-gray-900">{stat.value}</p>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Views Chart */}
      <div className="rounded-xl bg-white p-6 shadow-sm mb-8">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Views Over Time</h2>

        {viewsChartData.length > 0 ? (
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={viewsChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 12, fill: '#6B7280' }}
                  tickLine={false}
                  axisLine={{ stroke: '#E5E7EB' }}
                />
                <YAxis
                  tick={{ fontSize: 12, fill: '#6B7280' }}
                  tickLine={false}
                  axisLine={{ stroke: '#E5E7EB' }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#fff',
                    border: '1px solid #E5E7EB',
                    borderRadius: '8px',
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="views"
                  stroke="#3B82F6"
                  strokeWidth={2}
                  dot={false}
                  name="Total Views"
                />
                <Line
                  type="monotone"
                  dataKey="uniqueViews"
                  stroke="#10B981"
                  strokeWidth={2}
                  dot={false}
                  name="Unique Viewers"
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="h-64 flex items-center justify-center text-gray-500">
            No data for the selected period
          </div>
        )}
      </div>

      {/* Page Performance */}
      <div className="rounded-xl bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Page Performance</h2>

        {pageChartData.length > 0 ? (
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={pageChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                <XAxis
                  dataKey="page"
                  tick={{ fontSize: 12, fill: '#6B7280' }}
                  tickLine={false}
                  axisLine={{ stroke: '#E5E7EB' }}
                />
                <YAxis
                  tick={{ fontSize: 12, fill: '#6B7280' }}
                  tickLine={false}
                  axisLine={{ stroke: '#E5E7EB' }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#fff',
                    border: '1px solid #E5E7EB',
                    borderRadius: '8px',
                  }}
                  formatter={(value: number, name: string) => {
                    if (name === 'avgTime') return [formatDuration(value), 'Avg. Time'];
                    return [value, 'Views'];
                  }}
                />
                <Bar
                  dataKey="views"
                  fill="#3B82F6"
                  radius={[4, 4, 0, 0]}
                  name="Views"
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="h-64 flex items-center justify-center text-gray-500">
            <div className="text-center">
              <BarChart3 className="mx-auto h-8 w-8 text-gray-400" />
              <p className="mt-2">No page data available</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
