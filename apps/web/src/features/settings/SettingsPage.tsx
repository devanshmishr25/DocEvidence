import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, History, Lock, Save, User } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader } from '../../components/ui/Card';
import { useAuth } from '../../lib/auth-context';
import { useToast } from '../../lib/toast-context';
import { authApi, developerApi, orgApi } from '../../services/api';

export function SettingsPage() {
  const { user, activeOrganizationId, activeMembership, refreshUserSession } = useAuth();
  const { addToast } = useToast();
  const queryClient = useQueryClient();
  const isAdmin = activeMembership?.role === 'OWNER' || activeMembership?.role === 'ADMIN';

  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [orgName, setOrgName] = useState(activeMembership?.organizationName ?? '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  useEffect(() => {
    if (user?.fullName) setFullName(user.fullName);
  }, [user?.fullName]);

  useEffect(() => {
    if (activeMembership?.organizationName) setOrgName(activeMembership.organizationName);
  }, [activeMembership?.organizationName]);

  const { data: auditData } = useQuery({
    queryKey: ['audit-logs', activeOrganizationId],
    queryFn: () => developerApi.listAuditLogs(),
    enabled: Boolean(activeOrganizationId && isAdmin),
  });

  const profileMutation = useMutation({
    mutationFn: () => authApi.updateProfile(fullName.trim()),
    onSuccess: async () => {
      await refreshUserSession();
      addToast({ type: 'success', title: 'User profile updated' });
    },
  });

  const orgMutation = useMutation({
    mutationFn: () => orgApi.update(activeOrganizationId!, { name: orgName.trim() }),
    onSuccess: async () => {
      await refreshUserSession();
      void queryClient.invalidateQueries({ queryKey: ['organization', activeOrganizationId] });
      addToast({ type: 'success', title: 'Organization profile updated' });
    },
  });

  const pwMutation = useMutation({
    mutationFn: () => authApi.changePassword(currentPassword, newPassword),
    onSuccess: () => {
      setCurrentPassword('');
      setNewPassword('');
      addToast({ type: 'success', title: 'Password updated' });
    },
    onError: (err) => {
      addToast({
        type: 'error',
        title: 'Password update failed',
        description: err instanceof Error ? err.message : undefined,
      });
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">Settings</h1>
        <p className="mt-1 text-sm text-[#64748B]">
          Manage your account profile, organization workspace, password security, and audit history.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader
            icon={<User className="h-4 w-4" />}
            title="User Profile"
            description="Your personal display details across workspaces"
          />
          <form
            onSubmit={(e) => {
              e.preventDefault();
              profileMutation.mutate();
            }}
            className="space-y-4 p-6"
          >
            <div>
              <label className="block text-xs font-medium text-[#64748B]">Email Address</label>
              <input disabled value={user?.email ?? ''} className="dm-input mt-1.5" />
            </div>
            <div>
              <label htmlFor="user-fullname" className="block text-xs font-medium text-[#0F172A]">
                Full Name
              </label>
              <input
                id="user-fullname"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="dm-input mt-1.5"
              />
            </div>
            <div className="pt-1">
              <Button type="submit" loading={profileMutation.isPending}>
                <Save className="h-4 w-4" /> Save Profile
              </Button>
            </div>
          </form>
        </Card>

        <Card>
          <CardHeader
            icon={<Building2 className="h-4 w-4" />}
            title="Organization Profile"
            description="Workspace identity and tenant slug"
          />
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (isAdmin) orgMutation.mutate();
            }}
            className="space-y-4 p-6"
          >
            <div>
              <label htmlFor="org-name-input" className="block text-xs font-medium text-[#0F172A]">
                Organization Name
              </label>
              <input
                id="org-name-input"
                disabled={!isAdmin}
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
                className="dm-input mt-1.5"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B]">Workspace Slug</label>
              <input
                disabled
                value={activeMembership?.organizationSlug ?? ''}
                className="dm-input mt-1.5 font-mono text-xs"
              />
            </div>
            {isAdmin && (
              <div className="pt-1">
                <Button type="submit" loading={orgMutation.isPending}>
                  <Save className="h-4 w-4" /> Save Organization
                </Button>
              </div>
            )}
          </form>
        </Card>

        <Card>
          <CardHeader
            icon={<Lock className="h-4 w-4" />}
            title="Change Password"
            description="Updating your password signs out existing sessions"
          />
          <form
            onSubmit={(e) => {
              e.preventDefault();
              pwMutation.mutate();
            }}
            className="space-y-4 p-6"
          >
            <div>
              <label className="block text-xs font-medium text-[#0F172A]">Current Password</label>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="dm-input mt-1.5"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#0F172A]">New Password</label>
              <input
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="dm-input mt-1.5"
              />
            </div>
            <div className="pt-1">
              <Button type="submit" loading={pwMutation.isPending}>
                Update Password
              </Button>
            </div>
          </form>
        </Card>

        {isAdmin && (
          <Card>
            <CardHeader
              icon={<History className="h-4 w-4" />}
              title="Organization Audit Log"
              description="Recent security, upload, and review activity"
            />
            <div className="max-h-80 divide-y divide-slate-100 overflow-y-auto px-6">
              {(auditData?.items ?? []).length === 0 ? (
                <p className="py-8 text-center text-xs text-[#64748B]">
                  No audit entries recorded yet.
                </p>
              ) : (
                auditData?.items.map((log) => (
                  <div
                    key={String(log.id)}
                    className="flex items-center justify-between gap-3 py-3.5 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="inline-block rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-medium text-[#0F172A]">
                        {String(log.action)}
                      </span>
                      <p className="mt-1 text-[#64748B]">Resource: {String(log.resourceType)}</p>
                    </div>
                    <span className="shrink-0 text-[11px] text-[#64748B]">
                      {new Date(String(log.createdAt)).toLocaleString()}
                    </span>
                  </div>
                ))
              )}
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
