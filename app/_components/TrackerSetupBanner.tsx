'use client';

import { Banner, BlockStack, Text, InlineStack, Button } from '@shopify/polaris';

interface Props {
  shopDomain: string;
  /** Whether the optional theme app embed is enabled (null = couldn't tell). */
  embedEnabled: boolean | null;
  /** Whether the storefront is password-protected (null = couldn't tell). */
  passwordProtected?: boolean | null;
}

/**
 * Setup state shown until the first search is captured.
 *
 * Tracking is NOT auto-enabled at install. It used to be, via a ScriptTag
 * (see lib/shopify/script-tag.ts), but Shopify now rejects scriptTagCreate
 * for this app outright ("This app can't create or update script tags. Use
 * theme app extensions instead") — enforced once an app ships a theme app
 * extension with an app embed block, which this one does. The ScriptTag call
 * still runs and still fails quietly every bootstrap; it is a harmless no-op,
 * not a working fallback.
 *
 * That makes the theme app embed the ONLY way tracking starts, not an
 * optional backup — so it is the primary required action here, not a
 * secondary hint below a "run a test search" button that would otherwise do
 * nothing.
 *
 * If the storefront is password-protected (default on dev/unpublished stores),
 * "Open storefront" would dead-end on Shopify's password gate — so we swap it
 * for a clear hint + a direct link to the password preferences page instead.
 */
export function TrackerSetupBanner({ shopDomain, embedEnabled, passwordProtected }: Props): JSX.Element {
  const themeEditorUrl = `https://${shopDomain}/admin/themes/current/editor?context=apps`;
  const passwordPrefsUrl = `https://${shopDomain}/admin/online_store/preferences`;
  // A search URL demonstrates the tracker capturing a real query, rather than
  // just opening the storefront home.
  const testSearchUrl = `https://${shopDomain}/search?q=test+product`;

  return (
    <Banner tone="warning" title="One setup step: turn on the SearchScope tracker">
      <BlockStack gap="200">
        <Text as="p" variant="bodyMd">
          Search tracking needs to be turned on in your theme before SearchScope can capture
          anything. Open the theme editor, find <strong>App embeds</strong> (puzzle-piece icon),
          toggle <strong>SearchScope Tracker</strong> ON, then <strong>Save</strong>.
        </Text>

        {passwordProtected === true && (
          <Banner tone="warning">
            <Text as="p" variant="bodyMd">
              Your storefront is <strong>password-protected</strong>, so it (and any test search)
              will ask for a password. This is a Shopify store setting — not SearchScope — and
              won&rsquo;t affect live, published stores. To test now, remove the password under{' '}
              <strong>Online Store → Preferences → Password protection</strong>.
            </Text>
          </Banner>
        )}

        <InlineStack gap="200">
          {embedEnabled !== true && (
            <Button url={themeEditorUrl} external target="_top" variant="primary">
              Open theme editor
            </Button>
          )}
          {passwordProtected === true ? (
            <Button url={passwordPrefsUrl} external target="_top">
              Remove storefront password
            </Button>
          ) : (
            <Button url={testSearchUrl} external target="_top">
              Run a test search
            </Button>
          )}
          <Button url="/methodology">What does it track?</Button>
        </InlineStack>
      </BlockStack>
    </Banner>
  );
}
