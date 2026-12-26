import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { OrganizationRole } from '@documind/contracts';
import { Trash2, UserPlus } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader } from '../../components/ui/Card';
import { Skeleton } from '../../components/ui/Skeleton';
import { useAuth } from '../../lib/auth-context';
import { useToast } from '../../lib/toast-context';
import { orgApi } from '../../services/api';

export function TeamPage() {
  const { activeOrganizationId, activeMembership } = useAuth();
  const { addToast } = useToast();
  const queryClient = useQueryClient();
  const isAdmin = activeMembership?.role === 'OWNER' || activeMembership?.role === 'ADMIN';

  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'ADMIN' | 'MEMBER' | 'REVIEWER'>('MEMBER');

  const { data, isLoading } = useQuery({
    queryKey: ['team', activeOrganizationId],
    queryFn: () => orgApi.listMembers(activeOrganizationId!),
    enabled: Boolean(activeOrganizationId),
  });

  const addMutation = useMutation({
    mutationFn: () => orgApi.addMember(activeOrganizationId!, { email: email.trim(), role }),
    onSuccess: () => {
      setEmail('');
      addToast({ type: 'success', title: 'Team member added' });
      void queryClient.invalidateQueries({ queryKey: ['team', activeOrganizationId] });
    },
    onError: (err) => {
      addToast({
        type: 'error',
        title: 'Unable to add member',
        description: err instanceof Error ? err.message : undefined,
      });
    },
  });

  const roleMutation = useMutation({
    mutationFn: ({
      memberId,
      nextRole,
    }: {
      memberId: string;
      nextRole: 'ADMIN' | 'MEMBER' | 'REVIEWER';
    }) => orgApi.updateMemberRole(activeOrganizationId!, memberId, nextRole),
    onSuccess: () => {
      addToast({ type: 'success', title: 'Member role updated' });
      void queryClient.invalidateQueries({ queryKey: ['team', activeOrganizationId] });
    },
  });

  const removeMutation = useMutation({
    mutationFn: (memberId: string) => orgApi.removeMember(activeOrganizationId!, memberId),
    onSuccess: () => {
      addToast({ type: 'success', title: 'Member removed' });
      void queryClient.invalidateQueries({ queryKey: ['team', activeOrganizationId] });
    },
  });

  const members = data?.items ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0F172A]">Team Members</h1>
        <p className="text-sm text-[#64748B]">
          Manage organization access and RBAC roles (Owner, Admin, Member, Reviewer).
        </p>
      </div>

      {isAdmin && (
        <Card className="p-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (email.trim()) addMutation.mutate();
            }}
            className="flex flex-wrap items-end gap-3"
          >
            <div className="w-full min-w-0 sm:min-w-[220px] sm:flex-1">
              <label htmlFor="member-email" className="block text-xs font-medium text-[#0F172A]">
                Registered User Email
              </label>
              <input
                id="member-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="colleague@company.com"
                className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="member-role" className="block text-xs font-medium text-[#0F172A]">
                Role
              </label>
              <select
                id="member-role"
                value={role}
                onChange={(e) => setRole(e.target.value as 'ADMIN' | 'MEMBER' | 'REVIEWER')}
                className="mt-1 rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm"
              >
                <option value="ADMIN">Admin</option>
                <option value="MEMBER">Member</option>
                <option value="REVIEWER">Reviewer</option>
              </select>
            </div>
            <Button type="submit" loading={addMutation.isPending}>
              <UserPlus className="h-4 w-4" /> Add Member
            </Button>
          </form>
        </Card>
      )}

      <Card>
        <CardHeader title="Organization Members" />
        {isLoading ? (
          <div className="p-5">
            <Skeleton className="h-32 w-full" />
          </div>
        ) : (
          <div className="divide-y divide-[#E2E8F0]">
            {members.map((m) => (
              <div key={m.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
                <div>
                  <p className="text-sm font-semibold text-[#0F172A]">{m.fullName}</p>
                  <p className="text-xs text-[#64748B]">{m.email}</p>
                </div>
                <div className="flex items-center gap-2">
                  {m.role === 'OWNER' || !isAdmin ? (
                    <span className="rounded-lg bg-[#EFF6FF] px-2.5 py-1 text-xs font-semibold text-[#2563EB]">
                      {m.role}
                    </span>
                  ) : (
                    <>
                      <select
                        aria-label={`Role for ${m.fullName}`}
                        value={m.role}
                        onChange={(e) =>
                          roleMutation.mutate({
                            memberId: m.id,
                            nextRole: e.target.value as 'ADMIN' | 'MEMBER' | 'REVIEWER',
                          })
                        }
                        className="rounded-lg border border-[#E2E8F0] px-2.5 py-1 text-xs font-medium"
                      >
                        <option value="ADMIN">ADMIN</option>
                        <option value="MEMBER">MEMBER</option>
                        <option value="REVIEWER">REVIEWER</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => removeMutation.mutate(m.id)}
                        aria-label={`Remove ${m.fullName}`}
                        className="rounded-lg border border-[#E2E8F0] p-1.5 text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
