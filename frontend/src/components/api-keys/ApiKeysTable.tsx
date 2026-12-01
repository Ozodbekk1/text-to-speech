'use client';

import * as React from 'react';
import { KeyRound, Plus, Trash2 } from 'lucide-react';
import type { ApiKey } from '@/lib/api/api.types';
import { EmptyCard } from '@/components/common/FeedbackBlocks';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatDateTime } from '@/lib/utils/format';

export function ApiKeysTable({
  keys,
  onCreate,
  onRevoke,
}: {
  keys: ApiKey[];
  onCreate: () => void;
  onRevoke: (key: ApiKey) => void;
}) {
  if (keys.length === 0) {
    return (
      <EmptyCard
        icon={KeyRound}
        title="No developer API keys yet"
        description="Create an API key to integrate Voiceone speech synthesis into your applications."
        action={
          <Button onClick={onCreate}>
            <Plus className="size-4" />
            Create API Key
          </Button>
        }
      />
    );
  }

  return (
    <Card className="overflow-hidden">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Prefix</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Last Used</TableHead>
            <TableHead>Created</TableHead>
            <TableHead className="text-right">Action</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {keys.map((k) => (
            <TableRow key={k.id}>
              <TableCell className="font-medium">{k.name}</TableCell>
              <TableCell className="font-mono text-xs">{k.keyPrefix}••••</TableCell>
              <TableCell>
                <Badge variant={k.active ? 'default' : 'destructive'}>
                  {k.active ? 'Active' : 'Revoked'}
                </Badge>
              </TableCell>
              <TableCell className="text-xs text-muted-foreground">
                {k.lastUsedAt ? formatDateTime(k.lastUsedAt) : 'Never'}
              </TableCell>
              <TableCell className="text-xs text-muted-foreground">
                {formatDateTime(k.createdAt)}
              </TableCell>
              <TableCell className="text-right">
                {k.active ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-destructive hover:text-destructive"
                    onClick={() => onRevoke(k)}
                  >
                    <Trash2 className="size-3.5" />
                    Revoke
                  </Button>
                ) : (
                  <span className="text-xs text-muted-foreground">—</span>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  );
}
