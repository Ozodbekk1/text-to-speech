'use client';

import * as React from 'react';
import { toast } from 'sonner';

export function useCopyToClipboard(resetDelayMs = 2000) {
  const [copiedKey, setCopiedKey] = React.useState<string | null>(null);

  const copy = React.useCallback(
    async (text: string, label = 'Copied to clipboard', key = 'default') => {
      try {
        await navigator.clipboard.writeText(text);
        setCopiedKey(key);
        toast.success(label);
        setTimeout(() => {
          setCopiedKey((current) => (current === key ? null : current));
        }, resetDelayMs);
        return true;
      } catch {
        toast.error('Failed to copy to clipboard');
        return false;
      }
    },
    [resetDelayMs],
  );

  return {
    copiedKey,
    isCopied: (key = 'default') => copiedKey === key,
    copy,
  };
}
