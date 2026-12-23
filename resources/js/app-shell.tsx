import { usePage } from '@inertiajs/react';
import { useEffect, type ReactElement } from 'react';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import AppLayout from '@/layouts/app-layout';
import AuthLayout from '@/layouts/auth-layout';
import SettingsLayout from '@/layouts/settings/layout';
import QuickSearch from '@/components/quick-search';

function basePageLayout(name: string) {
    switch (true) {
        case name === 'welcome' ||
            name === 'reader' ||
            name === 'search' ||
            name === 'book-overview' ||
            name === 'books' ||
            name === 'translations' ||
            name === 'translation-show' ||
            name === 'dashboard' ||
            name === 'history' ||
            name === 'bookmarks' ||
            name === 'highlights' ||
            name === 'notes' ||
            name === 'note-show' ||
            name === 'onboarding' ||
            name === 'auth/login' ||
            name === 'auth/register' ||
            name === 'auth/confirm-password':
            return null;
        case name.startsWith('auth/'):
            return AuthLayout;
        case name.startsWith('settings/'):
            return SettingsLayout;
        default:
            return AppLayout;
    }
}

export function pageLayout(name: string) {
    const Layout = basePageLayout(name);
    return Layout ? [FontPreferenceLayout, Layout] : FontPreferenceLayout;
}

function FontPreferenceLayout({ children }: { children: ReactElement }) {
    const { osbFonts } = usePage().props;

    useEffect(() => {
        document.documentElement.classList.toggle('osb-fonts', osbFonts);
    }, [osbFonts]);

    return children;
}

export function withAppShell(app: ReactElement): ReactElement {
    return (
        <TooltipProvider delayDuration={0}>
            {app}
            <QuickSearch />
            <Toaster />
        </TooltipProvider>
    );
}
