/// <reference types="vite/client" />

import type { PartialCatalog, Language } from './types/content';
import type { BlogResource } from './blog/types';

declare global {
  /** True in builds made on Vercel: images get /_vercel/image srcsets (utils/imageSize). */
  const __IMAGE_OPTIMIZATION__: boolean;

  interface Window {
    __VORTEX_PREVIEW__?: boolean;
    __VORTEX_CONTENT__?: PartialCatalog;
    __VORTEX_LANGUAGE__?: Language;
    __VORTEX_BLOG__?: BlogResource | null;
    __vortexRecaptchaLoaded?: () => void;
    grecaptcha?: {
      render: (
        container: HTMLElement,
        options: {
          sitekey: string;
          hl?: string;
          callback: (token: string) => void;
          'expired-callback': () => void;
          'error-callback': () => void;
        },
      ) => number;
      reset: (widgetId: number) => void;
    };
  }

  interface ImportMetaEnv {
    readonly VITE_API_BASE_URL?: string;
    readonly VITE_RECAPTCHA_SITE_KEY?: string;
    readonly VITE_BLOG_DEMO_MODE?: string;
  }

  interface ImportMeta {
    readonly env: ImportMetaEnv;
  }
}

export {};
