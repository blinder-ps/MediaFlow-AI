import { Outlet, NavLink, useLocation, useNavigate } from "react-router";
import {
  CheckSquare,
  Cog,
  Image,
  LayoutDashboard,
  LogOut,
  Menu,
  Tag,
  Upload,
  User,
} from "lucide-react";

import { Logo } from "./Logo";
import { Button } from "./ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "./ui/sheet";
import { useAuth } from "../state/auth/AuthProvider";

export function Layout() {
  const { state, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const navItems = [
    { path: "/", icon: LayoutDashboard, label: "Dashboard" },
    { path: "/models", icon: User, label: "Models" },
    { path: "/media", icon: Image, label: "Media" },
    { path: "/upload", icon: Upload, label: "Upload" },
    { path: "/review", icon: CheckSquare, label: "Review Queue" },
    { path: "/bulk-review", icon: CheckSquare, label: "Bulk Review" },
    { path: "/tags", icon: Tag, label: "Tags" },
    { path: "/settings", icon: Cog, label: "Settings" },
  ];

  const handleLogout = () => {
    logout();
    navigate(`/login?redirect=${encodeURIComponent(location.pathname + location.search)}`, {
      replace: true,
    });
  };

  return (
    <div className="min-h-screen bg-background flex">
      {/* Desktop sidebar */}
      <aside className="hidden md:flex w-64 bg-sidebar border-r border-sidebar-border flex-col">
        <div className="p-6 border-b border-sidebar-border">
          <div className="min-w-0">
            <h1 className="truncate">
              <Logo />
            </h1>
            <p className="text-muted-foreground mt-1 text-sm">AI Powered</p>
          </div>
        </div>

        <nav className="flex-1 p-4">
          {navItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === "/"}
              className={({ isActive }) =>
                `flex items-center gap-3 px-4 py-3 rounded-xl mb-1 transition-all duration-200 ${
                  isActive
                    ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-sm"
                    : "text-sidebar-foreground hover:bg-sidebar-accent/50"
                }`
              }
            >
              <item.icon className="w-5 h-5" />
              <span className="text-sm font-medium">{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="p-4 border-t border-sidebar-border">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-sm font-medium truncate">{state.user?.name ?? "User"}</div>
              <div className="text-xs text-muted-foreground truncate">{state.user?.email ?? ""}</div>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="icon"
                onClick={handleLogout}
                aria-label="Logout"
                title="Logout"
              >
                <LogOut className="size-4" />
              </Button>
            </div>
          </div>
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top bar */}
        <header className="sticky top-0 z-40 bg-background/80 backdrop-blur border-b border-border">
          <div className="h-14 px-4 md:px-6 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Sheet>
                <SheetTrigger asChild>
                  <Button variant="outline" size="icon" className="md:hidden" aria-label="Open navigation">
                    <Menu className="size-4" />
                  </Button>
                </SheetTrigger>
                <SheetContent side="left" className="p-0">
                  <SheetHeader className="border-b">
                    <SheetTitle className="px-2">
                      <Logo size="sm" />
                    </SheetTitle>
                  </SheetHeader>
                  <nav className="p-3">
                    {navItems.map((item) => (
                      <NavLink
                        key={item.path}
                        to={item.path}
                        end={item.path === "/"}
                        className={({ isActive }) =>
                          `flex items-center gap-3 px-3 py-2.5 rounded-xl mb-1 transition-all duration-200 ${
                            isActive ? "bg-accent text-foreground" : "text-foreground hover:bg-accent/50"
                          }`
                        }
                      >
                        <item.icon className="w-5 h-5" />
                        <span className="text-sm font-medium">{item.label}</span>
                      </NavLink>
                    ))}
                  </nav>
                </SheetContent>
              </Sheet>

              <div className="md:hidden">
                <Logo size="sm" />
                <div className="text-xs text-muted-foreground">AI Powered</div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="icon"
                onClick={handleLogout}
                aria-label="Logout"
                title="Logout"
              >
                <LogOut className="size-4" />
              </Button>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" className="gap-2">
                    <span className="hidden sm:inline">{state.user?.name ?? "Account"}</span>
                    <span className="sm:hidden">Menu</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuLabel className="space-y-0.5">
                    <div className="text-sm font-medium truncate">{state.user?.name ?? "User"}</div>
                    <div className="text-xs text-muted-foreground truncate">{state.user?.email ?? ""}</div>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => navigate("/settings")}>
                    <Cog className="size-4" />
                    Settings
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem variant="destructive" onClick={handleLogout}>
                    Sign out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
