import * as React from 'react';
import { RequireAuth } from '@/components/auth/AuthGuards';
import { WorkspaceShell } from '@/components/layout/WorkspaceShell';
import { PageLoadingSkeleton } from '@/components/common/FeedbackBlocks';

export default function WorkspaceLayout({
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
      <RequireAuth>
        <WorkspaceShell>{children}</WorkspaceShell>
      </RequireAuth>
    </React.Suspense>
  );
}
