import '@ant-design/v5-patch-for-react-19';
import '../css/app.css';
import './i18n';

import { createInertiaApp } from '@inertiajs/react';
import { resolvePageComponent } from 'laravel-vite-plugin/inertia-helpers';
import { createRoot } from 'react-dom/client';
import { initializeTheme } from './hooks/use-appearance';
import TranslationLoader from './components/TranslationLoader';
import { RtlProvider } from '@/contexts/RtlContext';

const appName = import.meta.env.VITE_APP_NAME || 'POS Mini';

createInertiaApp({
    title: (title) => `${title} - ${appName}`,
    resolve: (name) => resolvePageComponent(`./pages/${name}.tsx`, import.meta.glob('./pages/**/*.tsx')),
    setup({ el, App, props }) {
        const root = createRoot(el);

        root.render(
            <RtlProvider>
                <TranslationLoader>
                    <App {...props} />
                </TranslationLoader>
            </RtlProvider>
        );
    },
    progress: {
        color: '#4B5563',
    },
});

initializeTheme();
