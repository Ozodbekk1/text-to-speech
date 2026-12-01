'use client';

import * as React from 'react';
import { ExternalLink, Plus } from 'lucide-react';
import { useApiKeys } from '@/hooks/use-api-keys';
import { ApiKeyCreatedAlert } from '@/components/api-keys/ApiKeyCreatedAlert';
import { ApiKeysTable } from '@/components/api-keys/ApiKeysTable';
import { CreateApiKeyDialog } from '@/components/api-keys/CreateApiKeyDialog';
import { ErrorBanner, PageLoadingSkeleton } from '@/components/common/FeedbackBlocks';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { getSwaggerUrl } from '@/lib/utils/format';

export default function ApiKeysPage() {
  const apiKeys = useApiKeys();

  if (apiKeys.isLoading) return <PageLoadingSkeleton />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-primary">
            Programmatic Access
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight">
            Developer API Keys
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Authenticate server-to-server requests to <code>POST /v1/tts</code>. Active keys:{' '}
            {apiKeys.activeCount} / {apiKeys.maxKeys}.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            render={<a href={getSwaggerUrl()} target="_blank" rel="noreferrer" />}
          >
            Swagger Docs
            <ExternalLink className="size-3.5" />
          </Button>
          <Button
            className="voiceone-gradient-cta border-0 font-semibold"
            onClick={() => apiKeys.setCreateOpen(true)}
            disabled={apiKeys.activeCount >= apiKeys.maxKeys}
          >
            <Plus className="size-4" />
            Create API Key
          </Button>
        </div>
      </div>

      {apiKeys.newlyCreated && (
        <ApiKeyCreatedAlert
          created={apiKeys.newlyCreated}
          onDismiss={() => apiKeys.setNewlyCreated(null)}
        />
      )}

      {apiKeys.error && (
        <ErrorBanner
          message={(apiKeys.error as Error).message}
          onRetry={() => apiKeys.refetch()}
        />
      )}

      <ApiKeysTable
        keys={apiKeys.keys}
        onCreate={() => apiKeys.setCreateOpen(true)}
        onRevoke={(k) => apiKeys.setRevokeTarget(k)}
      />

      <CreateApiKeyDialog
        open={apiKeys.createOpen}
        submitting={apiKeys.createMutation.isPending}
        onOpenChange={apiKeys.setCreateOpen}
        onSubmitName={(name) => apiKeys.createMutation.mutate(name)}
      />

      <AlertDialog
        open={Boolean(apiKeys.revokeTarget)}
        onOpenChange={(open) => {
          if (!open && !apiKeys.revokeMutation.isPending) {
            apiKeys.setRevokeTarget(null);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Revoke &ldquo;{apiKeys.revokeTarget?.name}&rdquo;?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Any services using this API key will immediately receive 401 Unauthorized responses.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={apiKeys.revokeMutation.isPending}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={apiKeys.revokeMutation.isPending}
              onClick={() => {
                if (apiKeys.revokeTarget) {
                  apiKeys.revokeMutation.mutate(apiKeys.revokeTarget.id);
                }
              }}
            >
              {apiKeys.revokeMutation.isPending ? 'Revoking...' : 'Revoke Key'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
