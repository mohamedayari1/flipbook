import { Outlet, Link, useLocation } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { usePublisher } from '@/context/PublisherContext';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { Button } from '@/components/ui';
import { cn } from '@/lib/cn';
import {
  LayoutDashboard,
  Upload,
  BookOpen,
  Users,
  UserCog,
  BarChart3,
  CreditCard,
  LogOut,
  ChevronDown,
} from 'lucide-react';

const navigation = [
  { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { name: 'Upload', href: '/dashboard/upload', icon: Upload, requiresContent: true },
  { name: 'Flipbooks', href: '/dashboard/flipbooks', icon: BookOpen },
  { name: 'Viewers', href: '/dashboard/viewers', icon: Users, requiresTeam: true },
  { name: 'Team', href: '/dashboard/team', icon: UserCog, requiresTeam: true },
  { name: 'Analytics', href: '/dashboard/analytics', icon: BarChart3 },
  { name: 'Billing', href: '/dashboard/billing', icon: CreditCard, requiresOwner: true },
];

function DashboardLayoutContent() {
  const { user, signOut } = useAuth();
  const { activePublisher, publishers, setActivePublisher, canManageContent, canManageTeam, isOwner } = usePublisher();
  const location = useLocation();

  const filteredNav = navigation.filter((item) => {
    if (item.requiresContent && !canManageContent) return false;
    if (item.requiresTeam && !canManageTeam) return false;
    if (item.requiresOwner && !isOwner) return false;
    return true;
  });

  return (
    <div className="flex min-h-screen bg-gray-50">
      {/* Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-50 w-64 bg-white shadow-sm">
        <div className="flex h-full flex-col">
          {/* Logo */}
          <div className="flex h-16 items-center px-6">
            <Link to="/" className="text-xl font-bold text-primary-600">
              Fleepbook
            </Link>
          </div>

          {/* Publisher Selector */}
          {activePublisher && publishers.length > 0 && (
            <div className="px-4 pb-4">
              <div className="relative">
                <select
                  value={activePublisher.id}
                  onChange={(e) => {
                    const pub = publishers.find((p) => p.id === e.target.value);
                    if (pub) {
                      setActivePublisher({
                        id: pub.id,
                        name: pub.name,
                        slug: pub.slug,
                        role: pub.role,
                      });
                    }
                  }}
                  className="w-full appearance-none rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 pr-8 text-sm font-medium text-gray-900"
                >
                  {publishers.map((pub) => (
                    <option key={pub.id} value={pub.id}>
                      {pub.name}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" />
              </div>
              <p className="mt-1 px-1 text-xs text-gray-500">
                Role: {activePublisher.role}
              </p>
            </div>
          )}

          {/* Navigation */}
          <nav className="flex-1 space-y-1 px-4">
            {filteredNav.map((item) => {
              const isActive = location.pathname === item.href;
              return (
                <Link
                  key={item.name}
                  to={item.href}
                  className={cn(
                    'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-primary-50 text-primary-700'
                      : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                  )}
                >
                  <item.icon className="h-5 w-5" />
                  {item.name}
                </Link>
              );
            })}
          </nav>

          {/* User */}
          <div className="border-t border-gray-100 p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gray-100 text-sm font-medium text-gray-600">
                {user?.displayName?.[0]?.toUpperCase() || user?.email?.[0]?.toUpperCase() || '?'}
              </div>
              <div className="flex-1 truncate">
                <p className="truncate text-sm font-medium text-gray-900">
                  {user?.displayName || 'User'}
                </p>
                <p className="truncate text-xs text-gray-500">{user?.email}</p>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => signOut()}
                title="Sign out"
              >
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 pl-64">
        <div className="mx-auto max-w-7xl p-8">
          <Outlet />
        </div>
      </main>
    </div>
  );
}

export function DashboardLayout() {
  return (
    <ProtectedRoute>
      <DashboardLayoutContent />
    </ProtectedRoute>
  );
}
