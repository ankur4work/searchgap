'use client';

import { useEffect, useRef, useState } from 'react';
import { Page, Layout, BlockStack, SkeletonBodyText, Card, Banner, Button } from '@shopify/polaris';
import { trpc } from '@/lib/trpc/client';
import { useTrpcAuth } from '@/lib/trpc/provider';
import { RevenueHero } from '../_components/RevenueHero';
import { DashboardOverview } from '../_components/DashboardOverview';
import { ProductGapsSection } from '../_components/ProductGapsSection';
import { KeywordFixesSection } from '../_components/KeywordFixesSection';
import { SearchTrendChart } from '../_components/SearchTrendChart';
import {
  InsufficientDataEmpty,
  NoGapsFoundEmpty,
} from '../_components/EmptyStates';
import { OnboardingToasts } from '../_components/OnboardingToasts';
import { TrackerSetupBanner } from '../_components/TrackerSetupBanner';
import { UpgradeModal } from '../_components/UpgradeModal';
import { analytics } from '../_components/analytics-client';

const MIN_MONTHLY_SEARCHES = 10;

export default function DashboardPage(): JSX.Element {
  const auth = useTrpcAuth();
  const utils = trpc.useUtils();
  // Timestamp when sync flipped to ready — used to keep polling summary for
  // a bit after completion so we catch the classify job finishing (~30-60s later).
  const [syncCompletedAt, setSyncCompletedAt] = useState<number | null>(null);
  const [syncInitiatedAt, setSyncInitiatedAt] = useState<number | null>(null);
  // One reporting window for the whole screen — the cards and the trend chart
  // must never describe different date ranges.
  const [range, setRange] = useState('30');

  const onboarding = trpc.onboarding.status.useQuery(undefined, {
    enabled: auth.ready,
    refetchInterval: (q) => {
      if (!q.state.data?.ready) return 3000;
      // Keep polling for 3 minutes after a manual sync so new job records
      // appear in the panel instead of the old stale ones.
      if (syncInitiatedAt !== null && Date.now() - syncInitiatedAt < 3 * 60 * 1000) return 3000;
      return false;
    },
  });
  // ONE polling rule for every surface that reads the same numbers. The cards
  // and the trend chart must never refresh on different schedules — that is how
  // the card reached 20 searches while the plot below it still showed 17.
  const pollMs = (): number | false => {
    if (onboarding.data?.ready === false) return 3000;
    // Keep polling for 2 minutes after sync completes to catch classify.
    if (syncCompletedAt !== null && Date.now() - syncCompletedAt < 2 * 60 * 1000) return 8000;
    return false;
  };

  const summary = trpc.dashboard.summary.useQuery({ days: Number(range) }, {
    enabled: auth.ready,
    refetchOnWindowFocus: false,
    refetchInterval: pollMs,
  });

  // When onboarding flips from in-progress → ready, record the time and
  // immediately invalidate so the first fresh fetch happens right away.
  const prevReady = useRef<boolean | undefined>(undefined);
  useEffect(() => {
    const ready = onboarding.data?.ready;
    if (prevReady.current === false && ready === true) {
      setSyncCompletedAt(Date.now());
      void utils.dashboard.summary.invalidate();
      void utils.dashboard.gaps.invalidate();
      void utils.dashboard.searchTrend.invalidate();
    }
    prevReady.current = ready;
  }, [onboarding.data?.ready, utils]);
  const trackerQ = trpc.dashboard.trackerStatus.useQuery(undefined, {
    enabled: auth.ready,
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });
  const [upgradeOpen, setUpgradeOpen] = useState(false);

  const openUpgrade = (): void => {
    analytics.track('upgrade_cta_clicked', { where: 'dashboard' });
    setUpgradeOpen(true);
  };

  useEffect(() => {
    if (summary.data) {
      analytics.identify(summary.data.shopDomain, {
        plan: summary.data.plan,
        category: summary.data.category,
      });
      analytics.track('dashboard_viewed', {
        plan: summary.data.plan,
        gaps: summary.data.totalClassifications,
      });
    }
  }, [summary.data]);

  // A session-token failure (see getFreshShopifyIdToken's timeout) lands here
  // as summary.isError, not as a perpetually-pending query — surface it rather
  // than showing the loading skeleton forever with nothing the merchant can do.
  if (auth.ready && summary.isError) {
    return (
      <Page title="Dashboard">
        <Layout>
          <Layout.Section>
            <Banner tone="critical" title="Couldn't load your dashboard">
              <BlockStack gap="200">
                <p>
                  {summary.error?.message ?? 'We lost the connection to Shopify for a moment.'}
                </p>
                <Button onClick={() => summary.refetch()}>Try again</Button>
              </BlockStack>
            </Banner>
          </Layout.Section>
        </Layout>
      </Page>
    );
  }

  if (!auth.ready || summary.isLoading || !summary.data) {
    return (
      <Page title="Dashboard">
        <Layout>
          <Layout.Section>
            <Card>
              <SkeletonBodyText lines={5} />
            </Card>
          </Layout.Section>
        </Layout>
      </Page>
    );
  }

  const ingestionReady = onboarding.data?.ready ?? true;
  const ingestJobs = onboarding.data?.jobs ?? [];
  const ingestHasError = onboarding.data?.hasError ?? false;

  const s = summary.data;
  const totalQueries = s.totalMonthlySearches ?? 0;
  // True zero state: ingestion finished but the tracker hasn't captured a
  // single search yet. Show an honest "waiting for first search" banner rather
  // than the generic "collecting" card, so the merchant knows to run a search.
  const isWaitingForFirstSearch = ingestionReady && totalQueries === 0;
  const showInsufficient =
    !isWaitingForFirstSearch && s.totalMonthlySearches < MIN_MONTHLY_SEARCHES;
  const showNoGaps =
    !isWaitingForFirstSearch && !showInsufficient && s.totalClassifications === 0;

  const hasGaps = !isWaitingForFirstSearch && !showInsufficient && !showNoGaps;

  return (
    <Page fullWidth>
      <BlockStack gap="500">
        <DashboardOverview
          storeName={s.storeName}
          plan={s.plan}
          lastSyncedAt={s.lastSyncedAt}
          totalQueries={totalQueries}
          totalGaps={s.totalClassifications}
          revenueImpactCents={s.revenueImpactCents}
          currency={s.currency}
          windowDays={s.windowDays}
          aovBasis={s.aovBasis}
          syncReady={ingestionReady}
          syncJobs={ingestJobs}
          hasError={ingestHasError}
          onUpgrade={openUpgrade}
          onSyncStarted={() => setSyncInitiatedAt(Date.now())}
        />

        {isWaitingForFirstSearch && (
          <TrackerSetupBanner
            shopDomain={s.shopDomain}
            embedEnabled={trackerQ.data?.enabled ?? null}
            passwordProtected={trackerQ.data?.passwordProtected ?? null}
          />
        )}

        {/* Deliberately NOT gated behind hasGaps: the trend is most reassuring
            exactly when the gap list is empty, because it shows tracking is
            alive. Hiding it then would make a working install look dead. */}
        {!isWaitingForFirstSearch && (
          <SearchTrendChart
            range={range}
            onRangeChange={setRange}
            refetchInterval={pollMs()}
          />
        )}

        {showInsufficient && <InsufficientDataEmpty />}
        {showNoGaps && <NoGapsFoundEmpty />}

        {hasGaps && (
          <Layout>
            <Layout.Section>
              <RevenueHero
                totalCents={s.revenueImpactCents}
                bandLowCents={s.bandLowCents}
                bandHighCents={s.bandHighCents}
                currency={s.currency}
                gapsCount={s.totalClassifications}
                storeId={s.shopDomain}
              />
            </Layout.Section>

            <Layout.Section>
              <ProductGapsSection onUpgrade={openUpgrade} />
            </Layout.Section>

            <Layout.Section>
              <KeywordFixesSection />
            </Layout.Section>

          </Layout>
        )}

        <OnboardingToasts
          firstDashboardViewAt={s.firstDashboardViewAt}
          gapsCount={s.totalClassifications}
          topQuery={s.topQuery}
          currency={s.currency}
          category={s.category}
        />

        <UpgradeModal
          open={upgradeOpen}
          onClose={() => setUpgradeOpen(false)}
          storeId={s.shopDomain}
        />
      </BlockStack>
    </Page>
  );
}
