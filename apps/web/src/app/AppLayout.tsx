import React, { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  BarChart3,
  Bell,
  Building2,
  Check,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  Clock,
  Code2,
  FileSearch,
  FileText,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Settings,
  Users,
  Webhook,
  Workflow,
  X,
} from 'lucide-react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { Logo } from '../components/ui/Logo';
import { Modal } from '../components/ui/Modal';
import { useOrgSocket } from '../hooks/useSocket';
import { useAuth } from '../lib/auth-context';
import { useToast } from '../lib/toast-context';
import { analyticsApi, orgApi } from '../services/api';

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  end?: boolean;
}

interface NavGroup {
  section: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    section: 'Daily Workspace',
    items: [
      { to: '/app', label: 'Overview', icon: LayoutDashboard, end: true },
      { to: '/app/documents', label: 'Upload & Files', icon: FileText },
      { to: '/app/reviews', label: 'Needs Review', icon: CheckSquare },
      { to: '/app/extractions', label: 'Saved Invoices', icon: FileSearch },
      { to: '/app/jobs', label: 'Live Progress', icon: Clock },
    ],
  },
  {
    section: 'Insights & Team',
    items: [
      { to: '/app/search', label: 'Ask & Search', icon: Search },
      { to: '/app/analytics', label: 'Reports', icon: BarChart3 },
      { to: '/app/workflows', label: 'Workflow Rules', icon: Workflow },
      { to: '/app/team', label: 'Team Members', icon: Users },
      { to: '/app/settings', label: 'Settings', icon: Settings },
    ],
  },
];

const DEVELOPER_ITEMS: NavItem[] = [
  { to: '/app/developer', label: 'Developer API', icon: KeyRound },
  { to: '/app/webhooks', label: 'Webhooks', icon: Webhook },
];

const FLAT_NAV = [...NAV_GROUPS.flatMap((g) => g.items), ...DEVELOPER_ITEMS];
const SIDEBAR_WIDTH_KEY = 'documind_sidebar_width';
const SIDEBAR_COLLAPSED_KEY = 'documind_sidebar_collapsed';
const MIN_SIDEBAR_WIDTH = 216;
const MAX_SIDEBAR_WIDTH = 380;
const COLLAPSED_WIDTH = 72;

function getInitials(name?: string | null): string {
  if (!name) return 'U';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ''}${parts[parts.length - 1]![0] ?? ''}`.toUpperCase();
}

export function AppLayout() {
  const {
    user,
    memberships,
    activeOrganizationId,
    activeMembership,
    switchOrganization,
    refreshUserSession,
    logout,
  } = useAuth();
  const { connected, notifications, clearNotifications } = useOrgSocket();
  const { addToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(
    () => localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === 'true',
  );
  const [sidebarWidth, setSidebarWidth] = useState<number>(() => {
    const saved = Number(localStorage.getItem(SIDEBAR_WIDTH_KEY));
    if (Number.isFinite(saved) && saved >= MIN_SIDEBAR_WIDTH && saved <= MAX_SIDEBAR_WIDTH) {
      return saved;
    }
    return 264;
  });
  const [isResizing, setIsResizing] = useState(false);

  const [orgMenuOpen, setOrgMenuOpen] = useState(false);
  const orgMenuRef = useRef<HTMLDivElement | null>(null);

  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement | null>(null);

  const [createOrgOpen, setCreateOrgOpen] = useState(false);
  const [newOrgName, setNewOrgName] = useState('');
  const [creatingOrg, setCreatingOrg] = useState(false);
  const [devToolsOpen, setDevToolsOpen] = useState(() =>
    location.pathname.startsWith('/app/developer') || location.pathname.startsWith('/app/webhooks'),
  );

  const { data: overviewData } = useQuery({
    queryKey: ['analytics', 'overview', activeOrganizationId],
    queryFn: () => analyticsApi.overview(),
    enabled: Boolean(activeOrganizationId),
    staleTime: 30_000,
  });
  const pendingReviewCount = overviewData?.summary?.awaitingReview ?? 0;

  const currentNav =
    FLAT_NAV.find((item) =>
      item.end ? location.pathname === item.to : location.pathname.startsWith(item.to),
    ) ?? FLAT_NAV[0]!;

  // Close popovers on outside click or Escape
  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (orgMenuRef.current && !orgMenuRef.current.contains(e.target as Node)) {
        setOrgMenuOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOrgMenuOpen(false);
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  // Drag-to-resize sidebar handler
  useEffect(() => {
    if (!isResizing) return;
    const onMouseMove = (e: MouseEvent) => {
      const clamped = Math.min(MAX_SIDEBAR_WIDTH, Math.max(MIN_SIDEBAR_WIDTH, e.clientX));
      setSidebarWidth(clamped);
    };
    const onMouseUp = () => {
      setIsResizing(false);
      localStorage.setItem(SIDEBAR_WIDTH_KEY, String(sidebarWidth));
    };
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    return () => {
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, [isResizing, sidebarWidth]);

  useEffect(() => {
    localStorage.setItem(SIDEBAR_WIDTH_KEY, String(sidebarWidth));
  }, [sidebarWidth]);

  const toggleCollapsed = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(next));
      setOrgMenuOpen(false);
      return next;
    });
  };

  const handleCreateOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newOrgName.trim()) return;
    setCreatingOrg(true);
    try {
      const res = await orgApi.create({ name: newOrgName.trim() });
      await refreshUserSession();
      await switchOrganization(res.organization.id);
      setNewOrgName('');
      setCreateOrgOpen(false);
      addToast({ type: 'success', title: `Organization "${res.organization.name}" created` });
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Failed to create organization',
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setCreatingOrg(false);
    }
  };

  const desktopWidth = sidebarCollapsed ? COLLAPSED_WIDTH : sidebarWidth;

  return (
    <div className="flex h-screen overflow-hidden bg-[#F8FAFC] text-[#0F172A]">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/35 backdrop-blur-[1px] lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Fixed-height, Resizable & Collapsible Left Sidebar */}
      <aside
        style={{ '--dm-sidebar-w': `${desktopWidth}px` } as React.CSSProperties}
        className={`fixed inset-y-0 left-0 z-50 flex h-full w-[264px] shrink-0 flex-col border-r border-slate-200/90 bg-white transition-[transform,width] duration-150 lg:static lg:w-[var(--dm-sidebar-w)] lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Header */}
        <div
          className={`flex h-15 shrink-0 items-center border-b border-slate-100 ${
            sidebarCollapsed ? 'justify-center px-2' : 'justify-between px-4'
          }`}
        >
          {sidebarCollapsed ? (
            <button
              type="button"
              onClick={toggleCollapsed}
              title="Expand sidebar"
              aria-label="Expand sidebar"
              className="flex h-9 w-9 items-center justify-center rounded-none border border-[#E5E7EB] bg-white text-[#0B0F19] transition hover:bg-[#F8FAFC]"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          ) : (
            <>
              <Logo to="/app" size="sm" />
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={toggleCollapsed}
                  title="Collapse sidebar"
                  aria-label="Collapse sidebar"
                  className="hidden rounded-none p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-[#0B0F19] lg:inline-flex"
                >
                  <PanelLeftClose className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  className="rounded-none p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#0B0F19] lg:hidden"
                  onClick={() => setSidebarOpen(false)}
                  aria-label="Close sidebar"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </>
          )}
        </div>

        {/* Custom Organization Switcher (replaces native OS <select> popup) */}
        <div ref={orgMenuRef} className="relative shrink-0 border-b border-slate-100 px-3 py-3">
          {!sidebarCollapsed && (
            <span className="mb-1.5 block px-1 text-[10px] font-semibold uppercase tracking-wider text-[#64748B]">
              Active Organization
            </span>
          )}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-haspopup="listbox"
              aria-expanded={orgMenuOpen}
              onClick={() => setOrgMenuOpen((v) => !v)}
              title={activeMembership?.organizationName ?? 'Select organization'}
              className={`flex min-w-0 flex-1 items-center rounded-none border border-[#E5E7EB] bg-[#F8FAFC] text-left transition hover:border-slate-300 hover:bg-white focus:border-[#0B0F19] focus:outline-none ${
                sidebarCollapsed ? 'justify-center p-2' : 'justify-between gap-2 px-2.5 py-2'
              }`}
            >
              <div className="flex min-w-0 items-center gap-2">
                <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-none bg-[#EFF6FF] text-[#2563EB]">
                  <Building2 className="h-3.5 w-3.5" />
                </div>
                {!sidebarCollapsed && (
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[#0B0F19]">
                      {activeMembership?.organizationName ?? 'No organization'}
                    </p>
                  </div>
                )}
              </div>
              {!sidebarCollapsed && (
                <ChevronDown
                  className={`h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform ${
                    orgMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              )}
            </button>

            {!sidebarCollapsed && (
              <button
                type="button"
                onClick={() => {
                  setOrgMenuOpen(false);
                  setCreateOrgOpen(true);
                }}
                title="Create new organization"
                aria-label="Create organization"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-none border border-[#E5E7EB] bg-white text-[#475569] transition hover:bg-[#F8FAFC] hover:text-[#0B0F19]"
              >
                <Plus className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Clean Custom Dropdown Popover */}
          {orgMenuOpen && (
            <div
              role="listbox"
              aria-label="Organizations"
              className={`absolute top-full z-50 mt-1.5 rounded-none border border-[#E5E7EB] bg-white p-1.5 shadow-xl ${
                sidebarCollapsed ? 'left-3 w-64' : 'left-3 right-3'
              }`}
            >
              <div className="max-h-56 space-y-0.5 overflow-y-auto dm-scroll">
                {memberships.length === 0 ? (
                  <p className="px-3 py-2 text-xs text-[#64748B]">No organizations yet</p>
                ) : (
                  memberships.map((m) => {
                    const active = m.organizationId === activeOrganizationId;
                    return (
                      <button
                        key={m.organizationId}
                        type="button"
                        role="option"
                        aria-selected={active}
                        onClick={() => {
                          setOrgMenuOpen(false);
                          if (!active) void switchOrganization(m.organizationId);
                        }}
                        className={`flex w-full items-center justify-between gap-2 rounded-none px-2.5 py-2 text-left transition ${
                          active
                            ? 'bg-[#EFF6FF] text-[#0B0F19]'
                            : 'text-[#0B0F19] hover:bg-slate-50'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-semibold">{m.organizationName}</p>
                          <p className="text-[10px] font-medium text-[#64748B]">{m.role}</p>
                        </div>
                        {active && <Check className="h-3.5 w-3.5 shrink-0 text-[#2563EB]" />}
                      </button>
                    );
                  })
                )}
              </div>
              <div className="mt-1 border-t border-slate-100 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setOrgMenuOpen(false);
                    setCreateOrgOpen(true);
                  }}
                  className="flex w-full items-center gap-2 rounded-none px-2.5 py-2 text-xs font-medium text-[#0B0F19] transition hover:bg-[#EFF6FF]"
                >
                  <Plus className="h-3.5 w-3.5 text-[#2563EB]" />
                  <span>Create organization</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Navigation Links */}
        <nav aria-label="Workspace" className="dm-scroll flex-1 space-y-5 overflow-y-auto px-2.5 py-4">
          {NAV_GROUPS.map((group) => (
            <div key={group.section}>
              {!sidebarCollapsed && (
                <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  {group.section}
                </p>
              )}
              <div className="space-y-0.5">
                {group.items.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    title={sidebarCollapsed ? item.label : undefined}
                    onClick={() => setSidebarOpen(false)}
                    className={({ isActive }) =>
                      `group flex items-center justify-between rounded-none border-l-2 py-2 text-[13px] transition-colors ${
                        sidebarCollapsed ? 'justify-center px-2' : 'px-3'
                      } ${
                        isActive
                          ? 'border-[#2563EB] bg-[#EFF6FF] font-semibold text-[#0B0F19]'
                          : 'border-transparent font-medium text-[#475569] hover:bg-slate-100/80 hover:text-[#0B0F19]'
                      }`
                    }
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <item.icon className="h-4 w-4 shrink-0 text-[#475569] group-hover:text-[#0B0F19]" />
                      {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                    </span>
                    {!sidebarCollapsed && item.to === '/app/reviews' && pendingReviewCount > 0 && (
                      <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                        {pendingReviewCount}
                      </span>
                    )}
                  </NavLink>
                ))}
              </div>
            </div>
          ))}

          {/* Collapsible Developer Tools to keep everyday navigation uncluttered */}
          <div>
            {!sidebarCollapsed ? (
              <button
                type="button"
                onClick={() => setDevToolsOpen((v) => !v)}
                className="flex w-full items-center justify-between px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400 hover:text-[#0B0F19]"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Code2 className="h-3 w-3" />
                  Developer Tools
                </span>
                <ChevronDown
                  className={`h-3 w-3 transition-transform ${devToolsOpen ? 'rotate-180' : ''}`}
                />
              </button>
            ) : null}
            {(devToolsOpen || sidebarCollapsed) && (
              <div className="mt-1 space-y-0.5">
                {DEVELOPER_ITEMS.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    title={sidebarCollapsed ? item.label : undefined}
                    onClick={() => setSidebarOpen(false)}
                    className={({ isActive }) =>
                      `group flex items-center gap-3 rounded-none border-l-2 py-2 text-[13px] transition-colors ${
                        sidebarCollapsed ? 'justify-center px-2' : 'px-3'
                      } ${
                        isActive
                          ? 'border-[#2563EB] bg-[#EFF6FF] font-semibold text-[#0B0F19]'
                          : 'border-transparent font-medium text-[#475569] hover:bg-slate-100/80 hover:text-[#0B0F19]'
                      }`
                    }
                  >
                    <item.icon className="h-4 w-4 shrink-0 text-[#475569]" />
                    {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                  </NavLink>
                ))}
              </div>
            )}
          </div>
        </nav>

        {/* Pinned User Footer */}
        <div className="shrink-0 border-t border-slate-100 bg-slate-50/60 p-3">
          {sidebarCollapsed ? (
            <div className="flex flex-col items-center gap-2">
              <div
                title={`${user?.fullName ?? ''} (${user?.email ?? ''})`}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#2563EB] text-xs font-semibold text-white"
              >
                {getInitials(user?.fullName)}
              </div>
              <button
                type="button"
                onClick={async () => {
                  await logout();
                  navigate('/login');
                }}
                title="Sign out"
                aria-label="Sign out"
                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-white px-3 py-2 shadow-2xs">
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#2563EB] text-xs font-semibold text-white">
                    {getInitials(user?.fullName)}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[#0B0F19]">{user?.fullName}</p>
                    <p className="truncate text-[11px] text-[#64748B]">{user?.email}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await logout();
                    navigate('/login');
                  }}
                  title="Sign out"
                  aria-label="Sign out"
                  className="shrink-0 rounded-full p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
          )}
        </div>

        {/* Desktop Drag-to-Resize Handle */}
        {!sidebarCollapsed && (
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize sidebar"
            title="Drag left or right to resize sidebar"
            onMouseDown={(e) => {
              e.preventDefault();
              setIsResizing(true);
            }}
            className={`absolute inset-y-0 -right-1 hidden w-2 cursor-col-resize items-center justify-center lg:flex ${
              isResizing ? 'bg-[#2563EB]/20' : 'hover:bg-[#2563EB]/15'
            }`}
          >
            <div
              className={`h-8 w-0.5 rounded-full transition-colors ${
                isResizing ? 'bg-[#2563EB]' : 'bg-transparent group-hover:bg-slate-300'
              }`}
            />
          </div>
        )}
      </aside>

      {/* Right Pane: Fixed Topbar + Independently Scrollable Main Canvas */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="z-30 flex h-15 shrink-0 items-center justify-between border-b border-slate-200/90 bg-white/95 px-4 backdrop-blur-xs sm:px-7">
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="rounded-lg p-2 text-[#64748B] hover:bg-slate-100 lg:hidden"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-1.5 text-xs text-[#64748B]">
              <span>Workspace</span>
              <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
              <span className="font-semibold text-[#0F172A]">{currentNav.label}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span
              className={`hidden items-center gap-2 rounded-full border px-3 py-1 text-[11px] font-medium sm:inline-flex ${
                connected
                  ? 'border-emerald-200/80 bg-emerald-50/70 text-emerald-700'
                  : 'border-[#E5E7EB] bg-[#F8FAFC] text-[#64748B]'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  connected ? 'bg-emerald-500' : 'bg-slate-400'
                }`}
              />
              {connected ? 'Live Sync On' : 'Sync Offline'}
            </span>

            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                aria-label="Notifications"
                className="relative flex h-9 w-9 items-center justify-center rounded-full border border-[#E5E7EB] bg-white text-[#475569] transition hover:bg-[#F8FAFC] hover:text-[#0B0F19]"
              >
                <Bell className="h-4 w-4" />
                {notifications.length > 0 && (
                  <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[#2563EB]" />
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 top-full mt-2 w-80 rounded-2xl border border-[#E5E7EB] bg-white p-3.5 shadow-xl">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                    <span className="text-xs font-semibold text-[#0B0F19]">Notifications</span>
                    <button
                      type="button"
                      onClick={clearNotifications}
                      className="text-[11px] font-medium text-[#0B0F19] underline"
                    >
                      Clear
                    </button>
                  </div>
                  <div className="dm-scroll mt-2.5 max-h-64 space-y-2 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <p className="py-5 text-center text-xs text-[#64748B]">
                        No new updates yet in this session.
                      </p>
                    ) : (
                      notifications.map((n) => (
                        <div key={n.id} className="rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-2.5 text-xs">
                          <p className="font-medium text-[#0B0F19]">{n.title}</p>
                          <p className="mt-0.5 text-[11px] text-[#64748B]">
                            {n.status} &bull; {new Date(n.timestamp).toLocaleTimeString()}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {activeMembership && (
              <span className="hidden rounded-full border border-blue-100 bg-[#EFF6FF] px-3 py-1.5 text-[11px] font-semibold tracking-wide text-[#0B0F19] md:inline-block">
                {activeMembership.role}
              </span>
            )}
          </div>
        </header>

        <main className="dm-scroll flex-1 overflow-y-auto px-4 py-6 sm:px-7 sm:py-7">
          <div className="mx-auto w-full max-w-6xl">
            {!activeOrganizationId ? (
              <div className="mx-auto mt-10 max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EFF6FF] text-[#2563EB]">
                  <Building2 className="h-6 w-6" />
                </div>
                <h2 className="mt-4 text-lg font-semibold text-[#0F172A]">
                  Create Your First Organization
                </h2>
                <p className="mt-2 text-sm text-[#64748B]">
                  Every document, processing job, and API key belongs to an isolated organization
                  workspace.
                </p>
                <div className="mt-6">
                  <Button onClick={() => setCreateOrgOpen(true)}>
                    <Plus className="h-4 w-4" /> Create Organization
                  </Button>
                </div>
              </div>
            ) : (
              <Outlet />
            )}
          </div>
        </main>
      </div>

      <Modal
        open={createOrgOpen}
        onClose={() => setCreateOrgOpen(false)}
        title="Create Organization Workspace"
      >
        <form onSubmit={handleCreateOrg} className="space-y-4">
          <div>
            <label htmlFor="new-org-name" className="block text-xs font-medium text-[#0F172A]">
              Organization Name
            </label>
            <input
              id="new-org-name"
              type="text"
              required
              minLength={2}
              value={newOrgName}
              onChange={(e) => setNewOrgName(e.target.value)}
              placeholder="Acme Finance Pvt Ltd"
              className="dm-input mt-1.5"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setCreateOrgOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={creatingOrg}>
              Create Organization
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
