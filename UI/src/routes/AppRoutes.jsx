import { Routes, Route } from "react-router-dom";

import Home from "../pages/Home/Home";
import Login from "../pages/Login/Login";
import Dashboard from "../pages/Dashboard/Dashboard";
import PatientRecords from "../pages/PatientRecords/PatientRecords";
import DoctorRecords from "../pages/DoctorRecords/DoctorRecords";
import DoctorSchedulePage from "../pages/DoctorSchedule/DoctorSchedulePage";
import AdminDoctorSchedule from "../pages/DoctorSchedule/AdminDoctorSchedule";
import Appointments from "../pages/Appointments/Appointments"; // the appointment LIST page
import VisitReport from "../pages/Visit/VisitReport";          // patient report for one visit
import ProtectedRoute from "../components/common/ProtectedRoute";

// BookAppointments.jsx is the booking POPUP. It is opened from DoctorSchedulePage,
// so it has no route and is not imported here.
import TestMaster from "../pages/TestMaster/TestMaster"; // adjust to the real path
import MedicineMaster from "../pages/MedicineMaster/MedicineMaster";

 // adjust to the real path

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Login />} />

      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <Dashboard />
          </ProtectedRoute>
        }
      />

      <Route
        path="/appointments"
        element={
          
            <Appointments />
         
        }
      />

      <Route
        path="/visit-report"
        element={
        
            <VisitReport />
          
        }
      />

      <Route path="/test-master" element={<TestMaster />} />
      <Route path="/patients" element={<PatientRecords />} />
      <Route path="/doctors" element={<DoctorRecords />} />

      {/* Admin-facing, all-doctors weekly schedule grid (matches the
          "Doctor Schedule" nav item / design reference). Renders its
          own Sidebar, so App.jsx skips the outer shell for this path. */}
      <Route path="/doctor-schedule" element={<AdminDoctorSchedule />} />

      {/* Single-doctor detailed schedule view — kept as-is, not wired
          into the main nav, but still reachable directly and linked
          from the admin page's doctor card ("Open in My Schedule view"). */}
      <Route path="/myschedule" element={<DoctorSchedulePage />} />
    
<Route path="/medicine-master" element={<MedicineMaster />} />

    </Routes>
  );
}