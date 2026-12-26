import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ErrorBoundary } from '../components/ui/ErrorBoundary';
import { AnalyticsPage } from '../features/analytics/AnalyticsPage';
import { LoginPage } from '../features/auth/LoginPage';
import { ProtectedRoute } from '../features/auth/ProtectedRoute';
import { RegisterPage } from '../features/auth/RegisterPage';
import { OverviewPage } from '../features/dashboard/OverviewPage';
import { DeveloperApiPage } from '../features/developer/DeveloperApiPage';
import { WebhooksPage } from '../features/developer/WebhooksPage';
import { DocumentsPage } from '../features/documents/DocumentsPage';
import { ExtractionDetailPage } from '../features/extraction/ExtractionDetailPage';
import { ExtractionsIndexPage } from '../features/extraction/ExtractionsIndexPage';
import { AboutPage } from '../features/marketing/AboutPage';
import { HomePage } from '../features/marketing/HomePage';
import { ProductPage } from '../features/marketing/ProductPage';
import { ResourcesPage } from '../features/marketing/ResourcesPage';
import { SolutionsPage } from '../features/marketing/SolutionsPage';
import { ProcessingJobsPage } from '../features/processing/ProcessingJobsPage';
import { ReviewQueuePage } from '../features/reviews/ReviewQueuePage';
import { SearchPage } from '../features/search/SearchPage';
import { SettingsPage } from '../features/settings/SettingsPage';
import { TeamPage } from '../features/team/TeamPage';
import { WorkflowsPage } from '../features/workflows/WorkflowsPage';
import { AuthProvider } from '../lib/auth-context';
import { ToastProvider } from '../lib/toast-context';
import { AppLayout } from './AppLayout';
import { PublicLayout } from './PublicLayout';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      retry: 1,
    },
  },
});

export function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <AuthProvider>
            <BrowserRouter>
              <Routes>
                {/* Public Marketing Website (with Navbar & Footer) */}
                <Route element={<PublicLayout />}>
                  <Route path="/" element={<HomePage />} />
                  <Route path="/about" element={<AboutPage />} />
                  <Route path="/product" element={<ProductPage />} />
                  <Route path="/solutions" element={<SolutionsPage />} />
                  <Route path="/docs" element={<ResourcesPage />} />
                </Route>

                {/* Standalone Split-Screen Authentication Routes (No Navbar or Footer) */}
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />

                {/* Authenticated SaaS Application */}
                <Route element={<ProtectedRoute />}>
                  <Route path="/app" element={<AppLayout />}>
                    <Route index element={<OverviewPage />} />
                    <Route path="documents" element={<DocumentsPage />} />
                    <Route path="documents/:id" element={<ExtractionDetailPage />} />
                    <Route path="jobs" element={<ProcessingJobsPage />} />
                    <Route path="extractions" element={<ExtractionsIndexPage />} />
                    <Route path="reviews" element={<ReviewQueuePage />} />
                    <Route path="workflows" element={<WorkflowsPage />} />
                    <Route path="search" element={<SearchPage />} />
                    <Route path="analytics" element={<AnalyticsPage />} />
                    <Route path="developer" element={<DeveloperApiPage />} />
                    <Route path="webhooks" element={<WebhooksPage />} />
                    <Route path="team" element={<TeamPage />} />
                    <Route path="settings" element={<SettingsPage />} />
                  </Route>
                </Route>

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </BrowserRouter>
          </AuthProvider>
        </ToastProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
export default App;
