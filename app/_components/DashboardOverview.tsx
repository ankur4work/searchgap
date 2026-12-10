'use client';

import { Card, BlockStack, InlineStack, Text, Badge, Button, Toast, Frame, ProgressBar } from '@shopify/polaris';
import { formatDistanceToNow } from 'date-fns';
import { useState, useRef, useEffect } from 'react';
import type { Plan } from '@prisma/client';
import { trpc } from '@/lib/trpc/client';
import { BRAND, COLOR, RADIUS, SHADOW } from './brand';

interface StatCardProps {
  label: string;
  value: string;
  hint?: string;
  accent: string;
}

function StatCard({ label, value, hint, accent }: StatCardProps): JSX.Element {
  return (
    <div
      style={{
        flex: '1 1 220px',
        minWidth: 220,
        background: COLOR.surface,
        border: `1px solid ${COLOR.border}`,
        borderLeft: `4px solid ${accent}`,
        borderRadius: RADIUS.lg,
        boxShadow: SHADOW.sm,
        padding: '20px 24px',
      }}
    >
      <div style={{ fontSize: 12, fontWeight: 600, letterSpacing: 0.6, color: COLOR.inkSubtle }}>
        {label.toUpperCase()}
      </div>
      <div style={{ fontSize: 30, fontWeight: 700, color: accent, marginTop: 6, lineHeight: 1.2 }}>
        {value}
      </div>
      {hint && (
        <div style={{ fontSize: 14, color: COLOR.inkSubtle, marginTop: 6 }}>
          {hint}
        </div>
      )}
    </div>
  );
}

interface SyncJob {
  jobType: string;
  status: 'PENDING' | 'RUNNING' | 'DONE' | 'FAILED';
  progressPct: number;
  progressTotal: number | null;
  progressDone: number | null;
  errorMessage: string | null;
  startedAt: Date | null;
}

const JOB_LABELS: Record<string, string> = {
  INGEST_PRODUCTS: 'Products',
  INGEST_ORDERS: 'Orders',
  INGEST_SEARCH: 'Search analytics',
};

function SyncProgressPanel({
  jobs,
  hasError,
  syncStartedAt,
}: {
  jobs: SyncJob[];
  hasError: boolean;
  syncStartedAt: number | null;
}): JSX.Element {
  // A run is stale (from a previous sync) only when it is NOT currently RUNNING.
  // If it is RUNNING we always show real progress — hiding an active job produces
  // the confusing "Waiting…" + "81% complete" split the user saw.
  const effectiveJobs = jobs.map((job) => {
    const stale =
      syncStartedAt !== null &&
      job.startedAt !== null &&
      new Date(job.startedAt).getTime() < syncStartedAt &&
      job.status !== 'RUNNING';
    return {
      ...job,
      effectiveStatus: stale ? ('PENDING' as const) : job.status,
      effectivePct: stale ? 0 : job.progressPct,
    };
  });


  return (
    <Card>
      <BlockStack gap="300">
        <InlineStack align="space-between" blockAlign="center">
          <Text as="h3" variant="headingMd">
            {hasError ? 'Sync completed with errors' : 'Syncing your store…'}
          </Text>
        </InlineStack>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 4 }}>
          {effectiveJobs.map((job) => {
            const { effectiveStatus, effectivePct } = job;

            const icon =
              effectiveStatus === 'DONE'
                ? '✓'
                : effectiveStatus === 'FAILED'
                  ? '✗'
                  : effectiveStatus === 'RUNNING'
                    ? '↻'
                    : '○';

            const color =
              effectiveStatus === 'DONE'
                ? '#16a34a'
                : effectiveStatus === 'FAILED'
                  ? '#dc2626'
                  : effectiveStatus === 'RUNNING'
                    ? COLOR.primary
                    : COLOR.inkSubtle;

            return (
              <div key={job.jobType}>
                <InlineStack align="space-between" blockAlign="center">
                  <InlineStack gap="200" blockAlign="center">
                    <span style={{ color, fontWeight: 700, fontSize: 14, width: 16, textAlign: 'center' }}>
                      {icon}
                    </span>
                    <Text as="span" variant="bodySm">
                      {JOB_LABELS[job.jobType] ?? job.jobType}
                    </Text>
                  </InlineStack>
                  <Text as="span" variant="bodySm" tone="subdued">
                    {effectiveStatus === 'DONE'
                      ? 'Done'
                      : effectiveStatus === 'FAILED'
                        ? 'Failed'
                        : effectiveStatus === 'RUNNING'
                          ? `${effectivePct}%`
                          : 'Waiting…'}
                  </Text>
                </InlineStack>
                {effectiveStatus === 'RUNNING' &&
                  job.jobType === 'INGEST_PRODUCTS' &&
                  job.progressTotal !== null &&
                  job.progressDone !== null &&
                  job.progressDone > 0 && (
                    <div style={{ marginTop: 4, paddingLeft: 24 }}>
                      <ProgressBar progress={effectivePct} size="small" tone="primary" animated />
                      <Text as="span" variant="bodySm" tone="subdued">
                        {job.progressDone.toLocaleString()} / {job.progressTotal.toLocaleString()} products synced
                      </Text>
                    </div>
                  )}
                {effectiveStatus === 'FAILED' && job.errorMessage && (
                  <div style={{ paddingLeft: 24, marginTop: 4 }}>
                    <Text as="span" variant="bodySm" tone="critical">
                      {job.errorMessage}
                    </Text>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </BlockStack>
    </Card>
  );
}

interface Props {
  storeName: string;
  plan: Plan;
  lastSyncedAt: Date | null;
  totalQueries: number;
  totalGaps: number;
  revenueImpactCents: number;
  currency: string;
  /** Reporting window in days — shared with the trend chart below the cards. */
  windowDays: number;
  /**
   * What the revenue figure rests on. The card must say which, instead of
   * printing three different provenances as one confident total:
   *   'orders'    — this store's own recent orders
   *   'estimated' — too few recent orders; a stand-in AOV was used
   *   'none'      — no figure could be produced honestly (see revenue.ts)
   */
  aovBasis: 'orders' | 'estimated' | 'none';
  syncReady: boolean;
  syncJobs: SyncJob[];
  hasError: boolean;
  onUpgrade: () => void;
  onSyncStarted?: () => void;
}

export function DashboardOverview({
  storeName,
  plan,
  lastSyncedAt,
  totalQueries,
  totalGaps,
  revenueImpactCents,
  currency,
  windowDays,
  aovBasis,
  syncReady,
  syncJobs,
  hasError,
  onUpgrade,
  onSyncStarted,
}: Props): JSX.Element {
  const utils = trpc.useUtils();
  const [toast, setToast] = useState<string | null>(null);
  // Timestamp of the last "Sync now" click — used to detect stale runs that
  // predate this sync session and show 0% until fresh runs appear.
  const syncStartedAtRef = useRef<number | null>(null);
  const [syncStartedAt, setSyncStartedAt] = useState<number | null>(null);

  const syncNow = trpc.ingestion.syncNow.useMutation({
    onMutate: () => {
      const now = Date.now();
      syncStartedAtRef.current = now;
      setSyncStartedAt(now);
      onSyncStarted?.();
    },
    onSuccess: () => {
      // Be precise about what this does: it re-pulls catalog + orders and
      // re-scores gaps from searches the storefront tracker has ALREADY
      // captured. It does NOT (and cannot) reach out and fetch storefront
      // searches — those stream in continuously from the tracker on their own.
      setToast('Refreshing catalog and re-scoring search gaps…');
      void utils.onboarding.status.invalidate();
    },
    onError: (err) => {
      setSyncStartedAt(null);
      setToast(`Sync failed: ${err.message}`);
    },
  });

  // Clear syncStartedAt once every job is fresh/running — or as a safety net
  // when syncReady=true and no mutation is in flight (jobs all done but arrived
  // too fast to update syncJobs with fresh startedAt values).
  useEffect(() => {
    if (syncStartedAt === null) return;
    if (syncReady && !syncNow.isPending) {
      setSyncStartedAt(null);
      return;
    }
    if (syncJobs.length === 0) return;
    const allAccountedFor = syncJobs.every(
      (j) =>
        j.status === 'RUNNING' ||
        (j.startedAt !== null && new Date(j.startedAt).getTime() >= syncStartedAt),
    );
    if (allAccountedFor) setSyncStartedAt(null);
  }, [syncJobs, syncStartedAt, syncReady, syncNow.isPending]);

  const isSyncing = !syncReady || syncNow.isPending || syncStartedAt !== null;
  const relative = lastSyncedAt ? formatDistanceToNow(lastSyncedAt, { addSuffix: true }) : 'never';
  const formatMoney = (cents: number): string => {
    const fmt = new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency || 'USD',
      maximumFractionDigits: 0,
    });
    return fmt.format(cents / 100);
  };
  const planTone: Record<Plan, 'info' | 'success' | 'attention'> = {
    FREE: 'info',
    GROWTH: 'success',
    PRO: 'attention',
  };

  const planAccent = COLOR.primary;
  const queriesAccent = COLOR.accentStrong;
  const revenueAccent = revenueImpactCents > 0 ? COLOR.criticalFg : COLOR.inkSubtle;

  return (
    <BlockStack gap="500">
      {/* HEADER */}
      <Card>
        <InlineStack align="space-between" blockAlign="center" wrap={false}>
          <InlineStack gap="300" blockAlign="center">
            <div
              style={{
                width: 56,
                height: 56,
                borderRadius: RADIUS.lg,
                background: `linear-gradient(135deg, ${COLOR.primary}, ${COLOR.primaryInk})`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: COLOR.surface,
                fontSize: 24,
                fontWeight: 700,
              }}
            >
              SS
            </div>
            <BlockStack gap="050">
              <Text as="h1" variant="headingXl">
                {BRAND.name} Dashboard
              </Text>
              <Text as="p" tone="subdued" variant="bodySm">
                Recover revenue from failed shopper searches on {storeName}
              </Text>
            </BlockStack>
          </InlineStack>
          <InlineStack gap="200" blockAlign="center">
            <Badge tone={planTone[plan]}>{plan}</Badge>
            <Button
              loading={syncNow.isPending}
              onClick={() => syncNow.mutate()}
            >
              {syncNow.isPending ? 'Refreshing…' : 'Refresh data'}
            </Button>
            {plan === 'FREE' && (
              <Button variant="primary" onClick={onUpgrade}>
                Upgrade
              </Button>
            )}
          </InlineStack>
        </InlineStack>
      </Card>

      {/* SYNC PROGRESS PANEL — visible only while a sync is actively in flight */}
      {isSyncing && syncJobs.length > 0 && (
        <SyncProgressPanel
          jobs={syncJobs}
          hasError={hasError}
          syncStartedAt={syncStartedAt}
        />
      )}

      {/* STAT CARDS ROW */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16 }}>
        <StatCard
          label="Plan"
          value={plan}
          hint={plan === 'FREE' ? 'Top 5 gaps visible' : 'Full coverage'}
          accent={planAccent}
        />
        <StatCard
          label="Status"
          value={isSyncing ? 'Syncing' : hasError ? 'Error' : 'Active'}
          hint={
            isSyncing
              ? 'In progress…'
              : hasError
                ? 'Refresh error — click Refresh data to retry'
                : `Last refreshed ${relative}`
          }
          accent={isSyncing ? '#d97706' : hasError ? '#dc2626' : '#16a34a'}
        />
        <StatCard
          label="Searches tracked"
          value={totalQueries.toLocaleString()}
          hint={syncReady ? `Tracked automatically · last ${windowDays} days` : 'Collecting…'}
          accent={queriesAccent}
        />
        <StatCard
          label={aovBasis === 'estimated' ? 'Revenue at risk (estimated)' : 'Revenue at risk'}
          value={revenueImpactCents > 0 ? formatMoney(revenueImpactCents) : '—'}
          // "gaps" here counts DISTINCT failing queries, while the trend chart
          // below counts search occurrences that hit a gap. Both are correct and
          // they are different numbers, so each says which it means rather than
          // leaving two unequal "gaps" figures facing each other on one screen.
          //
          // The 'none' branch matters: we would rather show no figure than one
          // denominated in the wrong currency, and the merchant is owed the
          // reason plus the thing they can do about it.
          hint={
            aovBasis === 'estimated'
              ? `${totalGaps} distinct gaps · estimated — too few recent orders to use your own average order value`
              : aovBasis === 'none' && totalGaps > 0
                ? `${totalGaps} distinct gaps · no revenue estimate yet — needs recent orders or product prices`
                : `${totalGaps} distinct gaps · last ${windowDays} days`
          }
          accent={revenueAccent}
        />
      </div>

      {/* PLAN CTA — full comparison lives on /pricing */}
      {plan === 'FREE' && (
        <Card>
          <InlineStack align="space-between" blockAlign="center" wrap={false} gap="400">
            <BlockStack gap="100">
              <Text as="h3" variant="headingMd">
                See the full picture
              </Text>
              <Text as="p" tone="subdued" variant="bodySm">
                Free shows your top 15 gaps. Growth unlocks every gap with revenue estimates,
                keyword fix suggestions and the weekly digest. Cancel anytime.
              </Text>
            </BlockStack>
            <InlineStack gap="200">
              <a
                href="/pricing"
                style={{
                  textDecoration: 'none',
                  color: COLOR.primary,
                  fontWeight: 600,
                  fontSize: 14,
                  whiteSpace: 'nowrap',
                }}
              >
                Compare plans
              </a>
              <Button variant="primary" onClick={onUpgrade}>
                Upgrade
              </Button>
            </InlineStack>
          </InlineStack>
        </Card>
      )}

      {toast && (
        <Frame>
          <Toast content={toast} onDismiss={() => setToast(null)} duration={3500} />
        </Frame>
      )}
    </BlockStack>
  );
}
