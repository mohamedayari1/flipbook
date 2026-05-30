import { Link } from 'react-router-dom';
import { Button } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { BookOpen, Upload, Share2, BarChart3 } from 'lucide-react';

export function LandingPage() {
  const { isAuthenticated } = useAuth();

  return (
    <div className="min-h-screen bg-white">
      {/* Header */}
      <header className="border-b border-gray-100">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="text-xl font-bold text-primary-600">
            Fleepbook
          </Link>
          <div className="flex items-center gap-4">
            {isAuthenticated ? (
              <Link to="/dashboard">
                <Button>Dashboard</Button>
              </Link>
            ) : (
              <>
                <Link to="/login">
                  <Button variant="ghost">Sign In</Button>
                </Link>
                <Link to="/login">
                  <Button>Get Started</Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="mx-auto max-w-7xl px-4 py-24 text-center sm:px-6 lg:px-8">
        <h1 className="text-4xl font-bold tracking-tight text-gray-900 sm:text-5xl lg:text-6xl">
          Turn your PDFs into
          <br />
          <span className="text-primary-600">interactive flipbooks</span>
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-lg text-gray-600">
          Create beautiful, shareable flipbooks from your PDFs. Perfect for
          magazines, catalogs, brochures, and more.
        </p>
        <div className="mt-10 flex justify-center gap-4">
          <Link to="/login">
            <Button size="lg">Start for Free</Button>
          </Link>
          <Button variant="secondary" size="lg">
            See Demo
          </Button>
        </div>
      </section>

      {/* Features */}
      <section className="bg-gray-50 py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <h2 className="text-center text-3xl font-bold text-gray-900">
            Everything you need
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-center text-gray-600">
            Powerful features to create, share, and track your flipbooks.
          </p>

          <div className="mt-16 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl bg-white p-6 shadow-sm">
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary-100">
                <Upload className="h-6 w-6 text-primary-600" />
              </div>
              <h3 className="mt-4 font-semibold text-gray-900">Easy Upload</h3>
              <p className="mt-2 text-sm text-gray-600">
                Upload your PDF and we'll convert it into a beautiful flipbook
                in seconds.
              </p>
            </div>

            <div className="rounded-xl bg-white p-6 shadow-sm">
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary-100">
                <BookOpen className="h-6 w-6 text-primary-600" />
              </div>
              <h3 className="mt-4 font-semibold text-gray-900">
                Realistic Page Flip
              </h3>
              <p className="mt-2 text-sm text-gray-600">
                Smooth, realistic page-turning animations that engage your
                readers.
              </p>
            </div>

            <div className="rounded-xl bg-white p-6 shadow-sm">
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary-100">
                <Share2 className="h-6 w-6 text-primary-600" />
              </div>
              <h3 className="mt-4 font-semibold text-gray-900">Easy Sharing</h3>
              <p className="mt-2 text-sm text-gray-600">
                Share via link, embed on your website, or restrict access to
                specific viewers.
              </p>
            </div>

            <div className="rounded-xl bg-white p-6 shadow-sm">
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary-100">
                <BarChart3 className="h-6 w-6 text-primary-600" />
              </div>
              <h3 className="mt-4 font-semibold text-gray-900">Analytics</h3>
              <p className="mt-2 text-sm text-gray-600">
                Track views, page interactions, and reader engagement in
                real-time.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-24">
        <div className="mx-auto max-w-7xl px-4 text-center sm:px-6 lg:px-8">
          <h2 className="text-3xl font-bold text-gray-900">
            Ready to get started?
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-gray-600">
            Create your first flipbook for free. No credit card required.
          </p>
          <div className="mt-8">
            <Link to="/login">
              <Button size="lg">Create Free Account</Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-gray-100 py-12">
        <div className="mx-auto max-w-7xl px-4 text-center text-sm text-gray-600 sm:px-6 lg:px-8">
          <p>&copy; 2026 Fleepbook. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
