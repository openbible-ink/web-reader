import { useCallback, useEffect, useState } from 'react';
import { useAppearance } from '@/hooks/use-appearance';
import type { OebVariantOptions } from '@open-bible/usfm-parser/oeb';
import type { TypographyPreferences } from './types';
import {
    readerPreferencesKey,
    savedReaderPreferences,
} from './use-reader-scripture';

const defaultTypography: TypographyPreferences = {
    fontSize: 'medium',
    lineSpacing: 'comfortable',
    theme: 'light',
};

const typographyPreferencesKey = 'bible-reader:typography';

function savedTypography(): TypographyPreferences {
    if (typeof window === 'undefined') return defaultTypography;

    try {
        const saved = window.localStorage.getItem(typographyPreferencesKey);

        return saved
            ? { ...defaultTypography, ...JSON.parse(saved) }
            : defaultTypography;
    } catch {
        return defaultTypography;
    }
}

export function useReaderPreferences(editionSlug: string) {
    const [preferences, setPreferences] = useState<OebVariantOptions>(() =>
        savedReaderPreferences(editionSlug),
    );
    const { resolvedAppearance } = useAppearance();
    const [typography, setTypography] =
        useState<TypographyPreferences>(savedTypography);

    useEffect(() => {
        window.localStorage.setItem(
            readerPreferencesKey(editionSlug),
            JSON.stringify(preferences),
        );
    }, [editionSlug, preferences]);

    useEffect(() => {
        window.localStorage.setItem(
            typographyPreferencesKey,
            JSON.stringify(typography),
        );
    }, [typography]);

    useEffect(() => {
        const handleSiteTheme = (event: Event) => {
            const theme = (event as CustomEvent<'light' | 'dark'>).detail;
            setTypography((current) => ({ ...current, theme }));
        };

        window.addEventListener('open-bible:reader-theme', handleSiteTheme);
        return () =>
            window.removeEventListener(
                'open-bible:reader-theme',
                handleSiteTheme,
            );
    }, []);

    const updatePreference = useCallback(
        <Key extends keyof OebVariantOptions>(
            key: Key,
            value: OebVariantOptions[Key],
        ) => setPreferences((current) => ({ ...current, [key]: value })),
        [],
    );
    const updateTypography = useCallback(
        <Key extends keyof TypographyPreferences>(
            key: Key,
            value: TypographyPreferences[Key],
        ) => setTypography((current) => ({ ...current, [key]: value })),
        [],
    );

    return {
        preferences,
        typography: { ...typography, theme: resolvedAppearance },
        updatePreference,
        updateTypography,
    };
}
