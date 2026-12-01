'use client';

import * as React from 'react';
import { CalendarClock, XCircle } from 'lucide-react';
import type { BillingUsage } from '@/lib/api/api.types';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { formatDate, formatUsd } from '@/lib/utils/format';

export function ScheduledDowngradeBanner({
  usage,
  cancelling,
  onCancel,
}: {
  usage: BillingUsage;
  cancelling: boolean;
  onCancel: () => void;
}) {
  if (!usage.pendingPlanId) return null;

  return (
    <Alert>
      <CalendarClock className="size-4" />
      <AlertTitle>
        Scheduled downgrade to {usage.pendingPlanName ?? usage.pendingPlanId}
      </AlertTitle>
      <AlertDescription className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <span>
          You keep full <strong>{usage.planName}</strong> access until{' '}
          <strong>{formatDate(usage.planExpiresAt)}</strong> ({usage.daysRemaining}{' '}
          day{usage.daysRemaining === 1 ? '' : 's'} remaining). Next monthly charge:{' '}
          <strong>{formatUsd(usage.nextBillingAmountUsd)}</strong>.
        </span>
        <Button
          variant="outline"
          size="sm"
          disabled={cancelling}
          onClick={onCancel}
        >
          <XCircle className="size-3.5" />
          {cancelling ? 'Cancelling...' : 'Cancel Switch'}
        </Button>
      </AlertDescription>
    </Alert>
  );
}
