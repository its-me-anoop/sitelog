'use client';

import { useState, useTransition } from 'react';
import type { Membership, Role } from '@sitelog/core';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { changeRole } from '@/actions/membership/changeRole';

const CHANGEABLE_ROLES: Exclude<Role, 'owner'>[] = ['manager', 'staff', 'auditor'];

export function MembersTable({
  orgId,
  members,
  canChangeRoles,
  currentUserId,
}: {
  orgId: string;
  members: Membership[];
  canChangeRoles: boolean;
  currentUserId: string | null;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [changingId, setChangingId] = useState<string | null>(null);

  function handleRoleChange(userId: string, newRole: Exclude<Role, 'owner'>) {
    setError(null);
    setChangingId(userId);
    startTransition(async () => {
      const result = await changeRole({ orgId, userId, newRole });
      if (!result.ok) {
        setError(result.error.message);
      }
      setChangingId(null);
    });
  }

  return (
    <div className="flex flex-col gap-3">
      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
      <div className="rounded-2xl border border-border bg-surface">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Member</TableHead>
              <TableHead>Role</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {members.map((member) => (
              <TableRow key={member.userId}>
                <TableCell className="text-text-primary">
                  {member.email}
                  {member.userId === currentUserId ? (
                    <span className="ml-2 text-xs text-text-muted">(you)</span>
                  ) : null}
                </TableCell>
                <TableCell>
                  {member.role === 'owner' || !canChangeRoles ? (
                    <Badge variant={member.role === 'owner' ? 'default' : 'outline'}>
                      {roleLabel(member.role)}
                    </Badge>
                  ) : (
                    <select
                      aria-label={`Role for ${member.email}`}
                      value={member.role}
                      disabled={pending && changingId === member.userId}
                      onChange={(e) =>
                        handleRoleChange(member.userId, e.target.value as Exclude<Role, 'owner'>)
                      }
                      className="h-7 rounded-md border border-input bg-transparent px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                    >
                      {CHANGEABLE_ROLES.map((role) => (
                        <option key={role} value={role}>
                          {roleLabel(role)}
                        </option>
                      ))}
                    </select>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

function roleLabel(role: Role): string {
  return role.charAt(0).toUpperCase() + role.slice(1);
}
