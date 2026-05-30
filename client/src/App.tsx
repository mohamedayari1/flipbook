import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from '@/context/AuthContext';
import { PublisherProvider } from '@/context/PublisherContext';

// Layouts
import { DashboardLayout } from '@/components/layout/DashboardLayout';

// Public pages
import { LandingPage } from '@/pages/public/LandingPage';
import { LoginPage } from '@/pages/public/LoginPage';

// Dashboard pages
import { DashboardPage } from '@/pages/dashboard/DashboardPage';
import { UploadPage } from '@/pages/dashboard/UploadPage';
import { FlipbooksPage } from '@/pages/dashboard/FlipbooksPage';
import { FlipbookDetailPage } from '@/pages/dashboard/FlipbookDetailPage';
import { TeamPage } from '@/pages/dashboard/TeamPage';
import { ViewersPage } from '@/pages/dashboard/ViewersPage';
import { AnalyticsPage } from '@/pages/dashboard/AnalyticsPage';
import { FlipbookAnalyticsPage } from '@/pages/dashboard/FlipbookAnalyticsPage';

// Viewer
import { ViewerPage } from '@/pages/viewer/ViewerPage';

// Placeholder pages for routes not yet implemented
function PlaceholderPage({ title }: { title: string }) {
  return (
    <div className="rounded-xl bg-white p-8 shadow-sm">
      <h1 className="text-xl font-semibold text-gray-900">{title}</h1>
      <p className="mt-2 text-gray-600">This page is under construction.</p>
    </div>
  );
}

export function App() {
  return (
    <AuthProvider>
      <PublisherProvider>
        <BrowserRouter>
          <Routes>
            {/* Public routes */}
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />

            {/* Dashboard routes */}
            <Route path="/dashboard" element={<DashboardLayout />}>
              <Route index element={<DashboardPage />} />
              <Route path="upload" element={<UploadPage />} />
              <Route path="flipbooks" element={<FlipbooksPage />} />
              <Route path="flipbooks/:id" element={<FlipbookDetailPage />} />
              <Route path="viewers" element={<ViewersPage />} />
              <Route path="team" element={<TeamPage />} />
              <Route path="analytics" element={<AnalyticsPage />} />
              <Route path="analytics/:flipbookId" element={<FlipbookAnalyticsPage />} />
              <Route path="billing" element={<PlaceholderPage title="Billing" />} />
              <Route path="subscription" element={<PlaceholderPage title="Subscription Management" />} />
            </Route>

            {/* Flipbook viewer (public) */}
            <Route path="/view/:flipbookId" element={<ViewerPage />} />

            {/* Publisher profile (public) */}
            <Route path="/p/:slug" element={<PlaceholderPage title="Publisher Profile" />} />

            {/* 404 */}
            <Route path="*" element={<PlaceholderPage title="404 - Not Found" />} />
          </Routes>
        </BrowserRouter>
        <Toaster
          position="top-right"
          toastOptions={{
            duration: 4000,
            style: {
              background: '#363636',
              color: '#fff',
            },
            success: {
              duration: 3000,
              iconTheme: { primary: '#10B981', secondary: '#fff' },
            },
            error: {
              duration: 5000,
              iconTheme: { primary: '#EF4444', secondary: '#fff' },
            },
          }}
        />
      </PublisherProvider>
    </AuthProvider>
  );
}

export default App;
