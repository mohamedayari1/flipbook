import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  BarChart3,
  Eye,
  Users,
  Clock,
  TrendingUp,
  BookOpen,
} from 'lucide-react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { Spinner } from '@/components/ui';
import { usePublisher } from '@/context/PublisherContext';
import { analyticsApi, PublisherAnalytics } from '@/api/analytics';

export function AnalyticsPage() {
  const { activePublisher } = usePublisher();
  const [analytics, setAnalytics] = useState<PublisherAnalytics | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [period, setPeriod] = useState(30);

  useEffect(() => {
    if (!activePublisher) return;

    const fetchAnalytics = async () => {
      setIsLoading(true);
      try {
        const data = await analyticsApi.getPublisherAnalytics(activePublisher.id, period);
        setAnalytics(data);
      } catch (err: any) {
        toast.error(err.message || 'Failed to load analytics');
      } finally {
        setIsLoading(false);
      }
    };

    fetchAnalytics();
  }, [activePublisher?.id, period]);

  if (!activePublisher) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-600">Please select a publisher first.</p>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex justify-center py-12">
        <Spinner size="lg" />
      </div>
    );
  }

  const stats = [
    {
      label: 'Total Views',
      value: analytics?.totalViews.toLocaleString() || '0',
      icon: Eye,
      color: 'text-blue-600 bg-blue-100',
    },
    {
      label: 'Unique Viewers',
      value: analytics?.uniqueViews.toLocaleString() || '0',
      icon: Users,
      color: 'text-green-600 bg-green-100',
    },
    {
      label: 'Flipbooks',
      value: analytics?.flipbookCount.toString() || '0',
      icon: BookOpen,
      color: 'text-purple-600 bg-purple-100',
    },
  ];

  // Format chart data
  const chartData = analytics?.dailyStats.map((stat) => ({
    date: new Date(stat.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    views: stat.views,
    uniqueViews: stat.uniqueViews,
  })) || [];

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Analytics</h1>
          <p className="mt-1 text-gray-600">
            Track your flipbook performance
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

      {/* Chart */}
      <div className="rounded-xl bg-white p-6 shadow-sm mb-8">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Views Over Time</h2>

        {chartData.length > 0 ? (
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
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
                    boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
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
          <div className="h-80 flex items-center justify-center text-gray-500">
            <div className="text-center">
              <BarChart3 className="mx-auto h-12 w-12 text-gray-400" />
              <p className="mt-4">No data for the selected period</p>
            </div>
          </div>
        )}
      </div>

      {/* Top Flipbooks */}
      <div className="rounded-xl bg-white shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100">
          <h2 className="font-semibold text-gray-900">Top Performing Flipbooks</h2>
        </div>

        {analytics?.topFlipbooks.length === 0 ? (
          <div className="p-8 text-center text-gray-500">
            <TrendingUp className="mx-auto h-8 w-8 text-gray-400" />
            <p className="mt-2">No flipbooks to display</p>
          </div>
        ) : (
          <ul className="divide-y divide-gray-100">
            {analytics?.topFlipbooks.map((flipbook, index) => (
              <li key={flipbook.id} className="px-6 py-4">
                <Link
                  to={`/dashboard/analytics/${flipbook.id}`}
                  className="flex items-center gap-4 hover:bg-gray-50 -mx-6 -my-4 px-6 py-4 transition-colors"
                >
                  <span className="text-lg font-semibold text-gray-400 w-6">
                    {index + 1}
                  </span>

                  <div className="h-12 w-16 rounded bg-gray-100 overflow-hidden flex-shrink-0">
                    {flipbook.thumbnailUrl ? (
                      <img
                        src={flipbook.thumbnailUrl}
                        alt={flipbook.title}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="h-full w-full flex items-center justify-center">
                        <BookOpen className="h-5 w-5 text-gray-400" />
                      </div>
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-gray-900 truncate">{flipbook.title}</p>
                  </div>

                  <div className="flex items-center gap-1 text-gray-600">
                    <Eye className="h-4 w-4" />
                    <span className="font-medium">{flipbook.views.toLocaleString()}</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
