import React, { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import {
  SUPPORTED_LANGUAGES,
  DEFAULT_LANGUAGE,
  LANGUAGE_STORAGE_KEY,
  getLanguageConfig,
  isValidLanguageCode,
  RTL_LANGUAGES,
} from './languageConfig';

// Keep English synchronous for zero-latency boot; lazy-load the other 19 locale chunks on demand
import en from './locales/en.json';

const LOCALE_LOADERS = {
  hi: () => import(/* webpackChunkName: "locale-hi" */ './locales/hi.json'),
  bn: () => import(/* webpackChunkName: "locale-bn" */ './locales/bn.json'),
  te: () => import(/* webpackChunkName: "locale-te" */ './locales/te.json'),
  mr: () => import(/* webpackChunkName: "locale-mr" */ './locales/mr.json'),
  ta: () => import(/* webpackChunkName: "locale-ta" */ './locales/ta.json'),
  gu: () => import(/* webpackChunkName: "locale-gu" */ './locales/gu.json'),
  kn: () => import(/* webpackChunkName: "locale-kn" */ './locales/kn.json'),
  ml: () => import(/* webpackChunkName: "locale-ml" */ './locales/ml.json'),
  pa: () => import(/* webpackChunkName: "locale-pa" */ './locales/pa.json'),
  or: () => import(/* webpackChunkName: "locale-or" */ './locales/or.json'),
  as: () => import(/* webpackChunkName: "locale-as" */ './locales/as.json'),
  ur: () => import(/* webpackChunkName: "locale-ur" */ './locales/ur.json'),
  sa: () => import(/* webpackChunkName: "locale-sa" */ './locales/sa.json'),
  ne: () => import(/* webpackChunkName: "locale-ne" */ './locales/ne.json'),
  kok: () => import(/* webpackChunkName: "locale-kok" */ './locales/kok.json'),
  ks: () => import(/* webpackChunkName: "locale-ks" */ './locales/ks.json'),
  mai: () => import(/* webpackChunkName: "locale-mai" */ './locales/mai.json'),
  sd: () => import(/* webpackChunkName: "locale-sd" */ './locales/sd.json'),
  mni: () => import(/* webpackChunkName: "locale-mni" */ './locales/mni.json'),
};

const LOCALES = {
  en,
};

export async function loadLocale(code) {
  if (!code || LOCALES[code]) return LOCALES[code] || LOCALES.en;
  const loader = LOCALE_LOADERS[code];
  if (!loader) return LOCALES.en;
  try {
    const mod = await loader();
    LOCALES[code] = mod.default || mod;
    return LOCALES[code];
  } catch (err) {
    console.warn(`[i18n] Failed to lazy-load locale chunk "${code}":`, err?.message || err);
    return LOCALES.en;
  }
}

// Set of warned missing keys to avoid spamming console
const warnedKeys = new Set();

/**
 * Resolves a nested key string like 'nav.emergencySos' in an object
 */
function resolveNestedKey(obj, keyPath) {
  if (!obj || typeof obj !== 'object') return undefined;
  const segments = keyPath.split('.');
  let current = obj;
  for (const seg of segments) {
    if (current && typeof current === 'object' && seg in current) {
      current = current[seg];
    } else {
      return undefined;
    }
  }
  return typeof current === 'string' ? current : undefined;
}

/**
 * Standalone translation resolver with English fallback and parameter replacement
 */
export function translate(key, language = DEFAULT_LANGUAGE, paramsOrFallback = null, explicitFallback = null) {
  if (!key || typeof key !== 'string') return '';

  let params = null;
  let fallback = explicitFallback;

  if (paramsOrFallback && typeof paramsOrFallback === 'object') {
    params = paramsOrFallback;
  } else if (typeof paramsOrFallback === 'string') {
    fallback = paramsOrFallback;
  }

  const activeLocale = LOCALES[language] || LOCALES[DEFAULT_LANGUAGE];
  const fallbackLocale = LOCALES[DEFAULT_LANGUAGE];

  // 1. Try active language
  let result = resolveNestedKey(activeLocale, key);

  // 2. Fall back to English if missing
  if (result === undefined && activeLocale !== fallbackLocale) {
    result = resolveNestedKey(fallbackLocale, key);
  }

  // 3. Fall back to explicit default text or the key itself
  if (result === undefined) {
    if (process.env.NODE_ENV === 'development' && !warnedKeys.has(key)) {
      warnedKeys.add(key);
      console.warn(`[i18n] Missing translation for key: "${key}" in language: "${language}"`);
    }
    result = fallback || key;
  }

  // 4. Parameter substitution for {param} or {{param}}
  if (params && typeof params === 'object') {
    result = result.replace(/\{\{\s*(\w+)\s*\}\}|\{\s*(\w+)\s*\}/g, (match, p1, p2) => {
      const paramName = p1 || p2;
      return params[paramName] !== undefined ? String(params[paramName]) : match;
    });
  }

  return result;
}

export const LanguageContext = createContext(null);

/**
 * Determines initial language on application boot
 */
function getInitialLanguage() {
  try {
    const saved = localStorage.getItem('disasterchain-language') || localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (saved && isValidLanguageCode(saved)) {
      return saved;
    }

    if (typeof navigator !== 'undefined' && navigator.language) {
      const browserCode = navigator.language.split('-')[0].toLowerCase();
      if (isValidLanguageCode(browserCode)) {
        return browserCode;
      }
    }
  } catch {
    // Ignore storage errors
  }
  return DEFAULT_LANGUAGE;
}

export const LanguageProvider = ({ children }) => {
  const [currentLanguage, setCurrentLanguageState] = useState(getInitialLanguage);
  const [localeRevision, setLocaleRevision] = useState(0);

  // Lazy-load non-English dictionary whenever active language changes
  useEffect(() => {
    let active = true;
    if (currentLanguage && currentLanguage !== DEFAULT_LANGUAGE && !LOCALES[currentLanguage]) {
      loadLocale(currentLanguage).then(() => {
        if (active) setLocaleRevision((rev) => rev + 1);
      });
    }
    return () => {
      active = false;
    };
  }, [currentLanguage]);

  const languageConfig = useMemo(() => getLanguageConfig(currentLanguage), [currentLanguage]);
  const isRtl = useMemo(() => RTL_LANGUAGES.includes(currentLanguage), [currentLanguage]);

  // Synchronize document attributes (lang, dir) on language change
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = currentLanguage;
      document.documentElement.dir = isRtl ? 'rtl' : 'ltr';

      // Set CSS custom property for language font family if present
      if (languageConfig?.fontFamily && languageConfig.fontFamily !== 'inherit') {
        document.documentElement.style.setProperty('--font-i18n', languageConfig.fontFamily);
      } else {
        document.documentElement.style.removeProperty('--font-i18n');
      }
    }
  }, [currentLanguage, isRtl, languageConfig]);

  const setLanguage = useCallback((code) => {
    if (!isValidLanguageCode(code)) {
      console.warn(`[i18n] Rejected invalid language code: ${code}. Falling back to English.`);
      code = DEFAULT_LANGUAGE;
    }

    setCurrentLanguageState(code);
    try {
      localStorage.setItem('disasterchain-language', code);
      localStorage.setItem(LANGUAGE_STORAGE_KEY, code);
    } catch (e) {
      console.warn('[i18n] Failed to persist language to localStorage:', e);
    }
  }, []);

  const t = useCallback(
    (key, paramsOrFallback = null, explicitFallback = null) => {
      // Tie callback dependency cleanly to currentLanguage and lazy localeRevision
      void localeRevision;
      return translate(key, currentLanguage, paramsOrFallback, explicitFallback);
    },
    [currentLanguage, localeRevision]
  );

  // Safe formatting helpers using Intl
  const formatNumber = useCallback(
    (num, options = {}) => {
      if (num == null || isNaN(Number(num))) return '';
      try {
        return new Intl.NumberFormat(currentLanguage, options).format(num);
      } catch {
        return String(num);
      }
    },
    [currentLanguage]
  );

  const formatDate = useCallback(
    (date, options = {}) => {
      if (!date) return '';
      try {
        const d = date instanceof Date ? date : new Date(date);
        return new Intl.DateTimeFormat(currentLanguage, options).format(d);
      } catch {
        return String(date);
      }
    },
    [currentLanguage]
  );

  const contextValue = useMemo(
    () => ({
      currentLanguage,
      language: currentLanguage,
      setLanguage,
      languageConfig,
      isRtl,
      languages: SUPPORTED_LANGUAGES,
      t,
      formatNumber,
      formatDate,
    }),
    [currentLanguage, setLanguage, languageConfig, isRtl, t, formatNumber, formatDate]
  );

  return <LanguageContext.Provider value={contextValue}>{children}</LanguageContext.Provider>;
};

export const I18nProvider = LanguageProvider;
export const I18nContext = LanguageContext;

/**
 * Hook for consuming translations in any functional component
 */
export const useTranslation = () => {
  const context = useContext(LanguageContext);
  if (!context) {
    // Safe fallback if used outside LanguageProvider
    return {
      t: (key, p, fallback) => translate(key, DEFAULT_LANGUAGE, p, fallback),
      currentLanguage: DEFAULT_LANGUAGE,
      language: DEFAULT_LANGUAGE,
      setLanguage: () => {},
      languageConfig: getLanguageConfig(DEFAULT_LANGUAGE),
      isRtl: false,
      languages: SUPPORTED_LANGUAGES,
      formatNumber: (n) => String(n),
      formatDate: (d) => String(d),
    };
  }
  return context;
};

export const useI18n = useTranslation;

export default {
  LanguageProvider,
  I18nProvider,
  useTranslation,
  useI18n,
  translate,
  SUPPORTED_LANGUAGES,
  DEFAULT_LANGUAGE,
};

