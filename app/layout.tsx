import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import Script from 'next/script';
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
        {/* strategy="beforeInteractive" is the only Next.js mechanism that injects
            a script into the served HTML ahead of Next's own framework/hydration
            bundles — a plain <script> tag here still gets rendered after those,
            even though it's the first JSX child, which fails Shopify's "App
            Bridge loads before any other script" check.
            next/script inserts this element via document.createElement, which
            defaults the DOM `async` property to true even with no `async`
            attribute in the markup. App Bridge's runtime now reads that live
            property and aborts ("must not use async, defer or type=module")
            — explicit async={false} is required to actually clear it. */}
        <Script
          src="https://cdn.shopify.com/shopifycloud/app-bridge.js"
          data-api-key={apiKey}
          strategy="beforeInteractive"
          async={false}
        />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
