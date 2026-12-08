import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth, isPlatformAdmin, isSchoolAdmin, isTeacher, isStudent, roleHome } from './auth.jsx';
import Layout from './components/Layout.jsx';
import Login from './pages/Login.jsx';
import ChangePassword from './pages/ChangePassword.jsx';
import PlatformSchools from './pages/platform/Schools.jsx';
import SchoolDashboard from './pages/school/Dashboard.jsx';
import Departments from './pages/school/Departments.jsx';
import Classes from './pages/school/Classes.jsx';
import Teachers from './pages/school/Teachers.jsx';
import Students from './pages/school/Students.jsx';
import Timetable from './pages/school/Timetable.jsx';
import CalendarPage from './pages/school/Calendar.jsx';
import Leaves from './pages/school/Leaves.jsx';
import Attendance from './pages/school/Attendance.jsx';
import TeacherDashboard from './pages/teacher/Dashboard.jsx';
import StudentDashboard from './pages/student/Dashboard.jsx';

function AuthedOnly({ children }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

function Protected({ children }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (user.mustChangePassword) return <Navigate to="/change-password" replace />;
  return children;
}

function HomeRedirect() {
  const { user } = useAuth();
  return <Navigate to={roleHome(user)} replace />;
}

function PlatformOnly({ children }) {
  const { user } = useAuth();
  if (!isPlatformAdmin(user)) return <Navigate to={roleHome(user)} replace />;
  return children;
}
function SchoolAdminOnly({ children }) {
  const { user } = useAuth();
  if (!isSchoolAdmin(user)) return <Navigate to={roleHome(user)} replace />;
  return children;
}
function TeacherOnly({ children }) {
  const { user } = useAuth();
  if (!isTeacher(user)) return <Navigate to={roleHome(user)} replace />;
  return children;
}
function StudentOnly({ children }) {
  const { user } = useAuth();
  if (!isStudent(user)) return <Navigate to={roleHome(user)} replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/change-password" element={<AuthedOnly><ChangePassword /></AuthedOnly>} />

      <Route element={<Protected><Layout /></Protected>}>
        <Route path="/" element={<HomeRedirect />} />

        <Route path="/platform/schools" element={<PlatformOnly><PlatformSchools /></PlatformOnly>} />

        <Route path="/school" element={<SchoolAdminOnly><SchoolDashboard /></SchoolAdminOnly>} />
        <Route path="/school/departments" element={<SchoolAdminOnly><Departments /></SchoolAdminOnly>} />
        <Route path="/school/classes" element={<SchoolAdminOnly><Classes /></SchoolAdminOnly>} />
        <Route path="/school/teachers" element={<SchoolAdminOnly><Teachers /></SchoolAdminOnly>} />
        <Route path="/school/students" element={<SchoolAdminOnly><Students /></SchoolAdminOnly>} />
        <Route path="/school/timetable" element={<SchoolAdminOnly><Timetable /></SchoolAdminOnly>} />
        <Route path="/school/calendar" element={<SchoolAdminOnly><CalendarPage /></SchoolAdminOnly>} />
        <Route path="/school/leaves" element={<SchoolAdminOnly><Leaves /></SchoolAdminOnly>} />
        <Route path="/school/attendance" element={<SchoolAdminOnly><Attendance /></SchoolAdminOnly>} />

        <Route path="/teacher" element={<TeacherOnly><TeacherDashboard /></TeacherOnly>} />
        <Route path="/teacher/timetable" element={<TeacherOnly><Timetable /></TeacherOnly>} />
        <Route path="/teacher/attendance" element={<TeacherOnly><Attendance /></TeacherOnly>} />
        <Route path="/teacher/leaves" element={<TeacherOnly><Leaves /></TeacherOnly>} />
        <Route path="/teacher/calendar" element={<TeacherOnly><CalendarPage /></TeacherOnly>} />

        <Route path="/student" element={<StudentOnly><StudentDashboard /></StudentOnly>} />
        <Route path="/student/timetable" element={<StudentOnly><Timetable /></StudentOnly>} />
        <Route path="/student/leaves" element={<StudentOnly><Leaves /></StudentOnly>} />
        <Route path="/student/calendar" element={<StudentOnly><CalendarPage /></StudentOnly>} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
