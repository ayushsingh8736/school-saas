import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth, isPlatformAdmin, isTeacher, isStudent } from "../auth.jsx";
import { Badge, Button } from "./ui.jsx";

const navByRole = (user) => {
  if (isPlatformAdmin(user)) return { title: "Platform Console", items: [{ to: "/platform/schools", label: "Schools" }] };
  if (isTeacher(user)) return { title: "Teacher Console", items: [
    { to: "/teacher", label: "Dashboard", end: true },
    { to: "/teacher/attendance", label: "Attendance" },
    { to: "/teacher/timetable", label: "Timetable" },
    { to: "/teacher/leaves", label: "Leaves" },
    { to: "/teacher/calendar", label: "Calendar" },
  ]};
  if (isStudent(user)) return { title: "Student Console", items: [
    { to: "/student", label: "Dashboard", end: true },
    { to: "/student/timetable", label: "Timetable" },
    { to: "/student/leaves", label: "Leaves" },
    { to: "/student/calendar", label: "Calendar" },
  ]};
  return { title: "School Console", items: [
    { to: "/school", label: "Overview", end: true },
    { to: "/school/departments", label: "Departments" },
    { to: "/school/classes", label: "Classes" },
    { to: "/school/teachers", label: "Teachers" },
    { to: "/school/students", label: "Students" },
    { to: "/school/attendance", label: "Attendance" },
    { to: "/school/timetable", label: "Timetable" },
    { to: "/school/calendar", label: "Calendar" },
    { to: "/school/leaves", label: "Leaves" },
  ]};
};

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { title, items } = navByRole(user);

  async function handleLogout() {
    await logout();
    navigate("/login", { replace: true });
  }

  const linkClass = ({ isActive }) => "block rounded-lg px-3 py-2 text-sm font-medium transition " + (isActive ? "bg-brand-50 text-brand-700" : "text-slate-600 hover:bg-slate-100");
  const mobileLinkClass = ({ isActive }) => "whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium " + (isActive ? "bg-brand-50 text-brand-700" : "text-slate-600");

  return (
    <div className="flex min-h-screen bg-slate-50">
      <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-200 bg-white md:flex">
        <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-4">
          <div className="grid h-9 w-9 place-items-center rounded-lg bg-brand-600 text-sm font-bold text-white">SA</div>
          <div>
            <div className="text-sm font-semibold text-slate-900">School SaaS</div>
            <div className="text-xs text-slate-400">{title}</div>
          </div>
        </div>
        <nav className="flex-1 space-y-1 p-3">
          {items.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} className={linkClass}>
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-slate-200 p-3 text-xs text-slate-400">Connected to API v1</div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3 md:px-6">
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold text-slate-800">{user?.firstName} {user?.lastName}</div>
            <div className="truncate text-xs text-slate-400">{user?.school?.name ? user.school.name + " · " : ""}{user?.loginId}</div>
          </div>
          <div className="flex items-center gap-3">
            <Badge tone={isPlatformAdmin(user) ? "blue" : isTeacher(user) ? "amber" : isStudent(user) ? "purple" : "green"}>{user?.role?.replaceAll("_", " ")}</Badge>
            <Button variant="secondary" onClick={handleLogout}>Sign out</Button>
          </div>
        </header>

        <nav className="flex gap-1 overflow-x-auto border-b border-slate-200 bg-white px-2 py-2 md:hidden">
          {items.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} className={mobileLinkClass}>
              {item.label}
            </NavLink>
          ))}
        </nav>

        <main className="flex-1 p-4 md:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
