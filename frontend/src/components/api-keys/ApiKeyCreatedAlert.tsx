'use client';

import * as React from 'react';
import { AlertTriangle, Check, Copy } from 'lucide-react';
import type { CreateApiKeyResponse } from '@/lib/api/api.types';
import { useCopyToClipboard } from '@/hooks/use-copy-to-clipboard';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';

export function ApiKeyCreatedAlert({
  created,
  onDismiss,
}: {
  created: CreateApiKeyResponse;
  onDismiss: () => void;
}) {
  const { copy, isCopied } = useCopyToClipboard();

  return (
    <Alert>
      <AlertTriangle className="size-4" />
      <AlertTitle className="flex items-center justify-between gap-2">
        <span>Save your new API key now — it will not be shown again</span>
        <Button variant="ghost" size="xs" onClick={onDismiss}>
          Dismiss
        </Button>
      </AlertTitle>
      <AlertDescription className="space-y-3">
        <p>{created.warning}</p>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <code className="flex-1 overflow-x-auto rounded-lg border bg-muted px-3 py-2 font-mono text-xs text-foreground">
            {created.apiKey}
          </code>
          <Button
            size="sm"
            onClick={() => copy(created.apiKey, 'Copied API key to clipboard')}
          >
            {isCopied() ? (
              <>
                <Check className="size-3.5" />
                Copied
              </>
            ) : (
              <>
                <Copy className="size-3.5" />
                Copy Key
              </>
            )}
          </Button>
        </div>
      </AlertDescription>
    </Alert>
  );
}
