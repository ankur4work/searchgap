import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Providers } from './providers';
import { BRAND } from './_components/brand';
import '@shopify/polaris/build/esm/styles.css';
import './globals.css';

// Force runtime rendering — layout reads SHOPIFY_API_KEY from process.env to
// inject the App Bridge `data-api-key`. If we let Next statically render this
// at build time the value is baked as empty (Coolify only passes secrets at
// runtime, not as build ARGs), which kills App Bridge → idToken() returns
// nothing → every tRPC call 401s → dashboard hangs on skeleton loader.
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: BRAND.name,
  description: BRAND.tagline,
};

export default function RootLayout({ children }: { children: ReactNode }): JSX.Element {
  const apiKey = process.env.SHOPIFY_API_KEY ?? '';
  return (
    <html lang="en">
      <head>
        {/* shopify-api-key meta tag must precede the App Bridge script (Shopify's
            own check verifies the order). Rendered server-side so both carry the
            runtime value. */}
        <meta name="shopify-api-key" content={apiKey} />
        {/* next/script's strategy="beforeInteractive" always creates this element
            via document.createElement + manual DOM insertion, which defaults the
            element's live `async` IDL property to true — and there is no prop
            that overrides it; passing async={false} is silently dropped by
            Next's loader. App Bridge's runtime reads that live property and
            aborts ("must not use async, defer or type=module"), so idToken()
            never exists and every session-token call hangs forever.
            document.write from a synchronous inline script is the only way to
            get a genuinely parser-inserted (non-async) <script> tag that still
            loads before anything else: the parser pauses on the write, inserts
            the markup in place, and continues from there — identical to the
            tag being hand-written in the original HTML. */}
        <script
          // eslint-disable-next-line react/no-danger
          dangerouslySetInnerHTML={{
            __html: `document.write('<script src="https://cdn.shopify.com/shopifycloud/app-bridge.js" data-api-key="${apiKey}"><\\/script>')`,
          }}
        />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
