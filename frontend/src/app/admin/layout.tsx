import * as React from 'react';
import { RequireAdmin } from '@/components/auth/AuthGuards';
import { AdminShell } from '@/components/layout/AdminShell';
import { PageLoadingSkeleton } from '@/components/common/FeedbackBlocks';

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <React.Suspense
      fallback={
        <div className="mx-auto max-w-6xl p-6">
          <PageLoadingSkeleton />
        </div>
      }
    >
      <RequireAdmin>
        <AdminShell>{children}</AdminShell>
      </RequireAdmin>
    </React.Suspense>
  );
}
