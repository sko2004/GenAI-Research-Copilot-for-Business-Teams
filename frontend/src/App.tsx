import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import UploadPage from './pages/UploadPage';
import QAPage from './pages/QAPage';
import AuthPage from './pages/AuthPage';
import DocumentLibraryPage from './pages/DocumentLibraryPage';
import ComparisonPage from './pages/ComparisonPage';
import TrendsPage from './pages/TrendsPage';
import ReportExportPage from './pages/ReportExportPage';
import PrivateRoute from './components/PrivateRoute';
import { useAuth } from './hooks/useAuth';

function AppContent() {
  useAuth(); // Initialises Supabase auth listener + syncs session into Zustand
  return (
    <Routes>
      <Route path="/auth" element={<AuthPage />} />
      <Route
        path="/"
        element={
          <PrivateRoute>
            <Layout />
          </PrivateRoute>
        }
      >
        <Route index element={<Dashboard />} />
        <Route path="upload" element={<UploadPage />} />
        <Route path="documents" element={<DocumentLibraryPage />} />
        <Route path="qa" element={<QAPage />} />
        <Route path="comparison" element={<ComparisonPage />} />
        <Route path="trends" element={<TrendsPage />} />
        <Route path="export" element={<ReportExportPage />} />
      </Route>
    </Routes>
  );
}

function App() {
  return (
    <Router>
      <AppContent />
    </Router>
  );
}

export default App;
