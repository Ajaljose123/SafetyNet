import { Routes, Route } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';

import Login from './pages/Login';
import Register from './pages/Register';
import Home from './pages/Home';
import Dashboard from './pages/Dashboard';
import ReportIncident from './pages/ReportIncident';
import Alerts from './pages/Alerts';
import UsersManagement from './pages/UsersManagement';
import Notifications from './pages/Notifications';
import IncidentWorkflow from './pages/IncidentWorkflow';
import AdminOverview from './pages/AdminOverview';
import NearbyHelp from './pages/NearbyHelp';
import Profile from './pages/Profile';
import Departments from './pages/Departments';
import AIReports from './pages/AIReports';
import ManageWorkers from './pages/ManageWorkers';

function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/overview" element={<ProtectedRoute><AdminOverview /></ProtectedRoute>} />
        <Route path="/ai-reports" element={<ProtectedRoute><AIReports /></ProtectedRoute>} />
        <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
        <Route path="/manage-workers" element={<ProtectedRoute><ManageWorkers /></ProtectedRoute>} />
        <Route path="/departments" element={<ProtectedRoute><Departments /></ProtectedRoute>} />
        <Route path="/nearby-help" element={<ProtectedRoute><NearbyHelp /></ProtectedRoute>} />
        <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
        <Route path="/report" element={<ProtectedRoute><ReportIncident /></ProtectedRoute>} />
        <Route path="/alerts" element={<ProtectedRoute><Alerts /></ProtectedRoute>} />
        <Route path="/users" element={<ProtectedRoute><UsersManagement /></ProtectedRoute>} />
        <Route path="/notifications" element={<ProtectedRoute><Notifications /></ProtectedRoute>} />
        <Route path="/incident/:incidentId/workflow" element={<ProtectedRoute><IncidentWorkflow /></ProtectedRoute>} />
      </Routes>
      <ToastContainer position="bottom-right" />
    </Layout>
  );
}

export default App;
