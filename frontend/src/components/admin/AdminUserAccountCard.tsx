'use client';

import * as React from 'react';
import { RotateCcw, Shield, UserCheck, UserX } from 'lucide-react';
import type { AdminUserDetail, Plan, PlanId } from '@/lib/api/api.types';
import type { PendingAdminAction } from '@/hooks/use-admin';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { formatUsd } from '@/lib/utils/format';

export function AdminUserAccountCard({
  user,
  plans,
  isSelf,
  selectedPlan,
  disabled,
  onSelectPlan,
  onRequestAction,
}: {
  user: AdminUserDetail['user'];
  plans: Plan[];
  isSelf: boolean;
  selectedPlan: PlanId;
  disabled: boolean;
  onSelectPlan: (planId: PlanId) => void;
  onRequestAction: (action: PendingAdminAction) => void;
}) {
  const planOptions = plans.length
    ? plans.map((p) => ({
        id: p.id,
        label: `${p.name} (${formatUsd(p.priceMonthlyUsd)}/mo)`,
      }))
    : [
        { id: 'free' as PlanId, label: 'Free' },
        { id: 'pro' as PlanId, label: 'Pro' },
        { id: 'business' as PlanId, label: 'Business' },
      ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Account &amp; Quota Controls</CardTitle>
        <CardDescription>
          Change subscription tier, role permissions, account status, or reset monthly quota.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-end gap-2.5">
          <div className="min-w-[160px] flex-1 space-y-1.5">
            <Label htmlFor="admin-plan-select">Subscription Plan</Label>
            <Select
              value={selectedPlan}
              onValueChange={(v) => {
                if (v) onSelectPlan(v as PlanId);
              }}
            >
              <SelectTrigger id="admin-plan-select" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {planOptions.map((opt) => (
                  <SelectItem key={opt.id} value={opt.id}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button
            variant="secondary"
            disabled={selectedPlan === user.planId || disabled}
            onClick={() => onRequestAction({ kind: 'plan', planId: selectedPlan })}
          >
            Apply Plan
          </Button>
        </div>

        <div className="flex flex-wrap gap-2 pt-1">
          <Button
            variant="outline"
            size="sm"
            disabled={isSelf && user.role === 'admin'}
            title={
              isSelf && user.role === 'admin'
                ? 'You cannot demote your own admin account'
                : undefined
            }
            onClick={() =>
              onRequestAction({
                kind: 'role',
                role: user.role === 'admin' ? 'user' : 'admin',
              })
            }
          >
            <Shield className="size-3.5" />
            {user.role === 'admin' ? 'Demote to User' : 'Promote to Admin'}
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => onRequestAction({ kind: 'resetUsage' })}
          >
            <RotateCcw className="size-3.5" />
            Reset Monthly Usage
          </Button>

          <Button
            variant={user.isActive ? 'destructive' : 'default'}
            size="sm"
            disabled={isSelf && user.isActive}
            title={
              isSelf && user.isActive
                ? 'You cannot suspend your own admin account'
                : undefined
            }
            onClick={() =>
              onRequestAction({
                kind: 'status',
                isActive: !user.isActive,
              })
            }
          >
            {user.isActive ? (
              <>
                <UserX className="size-3.5" />
                Suspend Account
              </>
            ) : (
              <>
                <UserCheck className="size-3.5" />
                Activate Account
              </>
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
