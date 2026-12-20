import { createContext, useContext, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { ua as fallbackContent } from '../../../server/data/vortex.json';
import { getContent } from '../services/api';
import { LANGUAGES } from '../types/content';
import { interfaceTranslations } from '../locales';
import { blogCopy } from '../blog/copy';
import type { Language, PartialCatalog, VortexContent } from '../types/content';
import { useLocation } from 'react-router-dom';
import { languageFromSearch } from '../seo/urls';
import site from '../../../shared/site.json';

export const LANGUAGE_TAGS: Record<Language, string> = site.languageCodes;

const ContentContext = createContext<{
  catalog: PartialCatalog | null;
  language: Language;
  setLanguage: (language: Language) => void;
  failed: boolean;
  preview: boolean;
} | null>(null);

export function ContentProvider({ children, content = null, preview = false }: {
  children: ReactNode;
  content?: PartialCatalog | null;
  initialLanguage?: Language;
  preview?: boolean;
}) {
  const [catalog, setCatalog] = useState(content);
  const location = useLocation();
  const requested = languageFromSearch(location.search);
  const [failed, setFailed] = useState(false);
  const missing = !catalog?.[requested];
  // A page carries only its own language. Another one (client-side navigation, back/forward to a
  // different language) is fetched once and kept. Until it arrives the page stays entirely in the
  // language already shown, so texts of two languages never mix.
  const shown = useRef<Language>(requested);
  if (!missing) shown.current = requested;
  else if (!catalog?.[shown.current]) shown.current = (Object.keys(catalog ?? {})[0] as Language | undefined) ?? requested;
  const language = shown.current;

  useEffect(() => {
    if (!missing) return;
    const language = requested;
    let active = true;
    getContent(language).then((data) => {
      if (active && data[language]) setCatalog((current) => ({ ...current, [language]: data[language] }));
    }).catch(() => {
      if (active) setFailed(true);
    });
    return () => { active = false; };
  }, [missing, requested]);

  useEffect(() => {
    document.documentElement.lang = LANGUAGE_TAGS[language];
  }, [language]);

  const setLanguage = (next: Language) => {
    if (!LANGUAGES.includes(next)) return;
    document.cookie = `vortex-language=${next}; Path=/; Max-Age=31536000; SameSite=Lax`;
    try { localStorage.setItem('vortex-language', next); } catch { /* Optional persistence. */ }
  };

  return <ContentContext.Provider value={{ catalog, language, setLanguage, failed, preview }}>{children}</ContentContext.Provider>;
}

export function useI18n() {
  const context = useContext(ContentContext);
  if (!context) throw new Error('useI18n requires ContentProvider');
  const loaded = context.catalog ? Object.values(context.catalog) as VortexContent[] : [];
  const content = context.catalog?.[context.language] ?? context.catalog?.ua ?? loaded[0] ?? null;
  const t = (key: string, values: Record<string, string | number> = {}) => {
    const template = content?.ui[key]
      ?? interfaceTranslations[context.language][key]
      ?? (key === 'nav.blog' ? blogCopy[context.language]['nav.blog'] : undefined)
      ?? interfaceTranslations.ua[key]
      ?? context.catalog?.ua?.ui[key]
      ?? (fallbackContent.ui as Record<string, string>)[key]
      ?? '';
    return template.replace(/\{(\w+)\}/g, (match, name: string) => String(values[name] ?? match));
  };
  return { ...context, content, t };
}

export function useInitialContent() {
  return useI18n().content;
}
