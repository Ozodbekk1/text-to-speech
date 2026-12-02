'use client';

import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Activity, Cpu, Music, RefreshCw, Volume2 } from 'lucide-react';
import { useTtsHealth } from '@/hooks/use-tts-catalog';
import { sfxApi } from '@/lib/api/sfx.api';
import {
  ErrorBanner,
  PageLoadingSkeleton,
  StatMetricCard,
} from '@/components/common/FeedbackBlocks';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { formatEngineLabel, formatEngineList } from '@/lib/utils/format';

export default function AdminSystemPage() {
  const healthQuery = useTtsHealth(15_000);
  const sfxHealthQuery = useQuery({
    queryKey: ['sfx', 'health'],
    queryFn: () => sfxApi.getHealth(),
    refetchInterval: 15_000,
  });

  if (healthQuery.isLoading) return <PageLoadingSkeleton />;
  const health = healthQuery.data;
  const sfxHealth = sfxHealthQuery.data;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-primary">
            Worker Health
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight">
            System Status
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Live telemetry reported by <code>GET /tts/health</code>.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => healthQuery.refetch()}
          disabled={healthQuery.isFetching}
        >
          <RefreshCw
            className={`size-3.5 ${healthQuery.isFetching ? 'animate-spin' : ''}`}
          />
          Refresh
        </Button>
      </div>

      {healthQuery.error && (
        <ErrorBanner
          message={(healthQuery.error as Error).message}
          onRetry={() => healthQuery.refetch()}
        />
      )}

      {health && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatMetricCard
              label="Worker Readiness"
              value={health.ready ? 'Ready' : 'Initializing'}
              icon={Activity}
              accent={health.ready}
            />
            <StatMetricCard
              label="Inference Device"
              value={health.device.toUpperCase()}
              icon={Cpu}
            />
            <StatMetricCard
              label="Loaded Engines"
              value={String(health.engines.length)}
              hint={formatEngineList(health.engines, ', ') || 'None'}
            />
            <StatMetricCard
              label="Preset Voices"
              value={String(health.voicesCount)}
              icon={Volume2}
            />
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Active Engines</CardTitle>
              <CardDescription>
                Internal filesystem storage paths are intentionally omitted for security.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {health.engines.length > 0 ? (
                health.engines.map((engine) => (
                  <Badge key={engine}>
                    {formatEngineLabel(engine)}
                  </Badge>
                ))
              ) : (
                <p className="text-xs text-muted-foreground">No engines reported.</p>
              )}
            </CardContent>
          </Card>

          {sfxHealth && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Music aria-hidden="true" className="size-4 text-primary" />
                  Sound FX &amp; Music Diffusion Models
                </CardTitle>
                <CardDescription>
                  Status reported by <code>GET /sfx/health</code> ({sfxHealth.device.toUpperCase()}).
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-3 sm:grid-cols-2">
                {sfxHealth.models.map((model) => (
                  <div
                    key={model.id}
                    className="flex items-center justify-between rounded-xl border p-3 text-xs"
                  >
                    <div>
                      <p className="font-semibold">{model.name}</p>
                      <p className="font-mono text-[11px] text-muted-foreground">
                        {model.repoId}
                      </p>
                    </div>
                    <Badge variant={model.installed ? 'default' : 'outline'}>
                      {model.installed ? 'Installed' : 'Pending HF_TOKEN'}
                    </Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
