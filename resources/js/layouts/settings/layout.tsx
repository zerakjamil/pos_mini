import Heading from '@/components/heading';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';
import { type NavItem } from '@/types';
import { Link, usePage } from '@inertiajs/react';
import { type PropsWithChildren } from 'react';
import { useTranslation } from 'react-i18next';
import { Users } from 'lucide-react';

export default function SettingsLayout({ children }: PropsWithChildren) {
    const { t } = useTranslation('settings/layout');
    const { auth } = usePage().props as any;
    const user = auth?.user;
    const isSupervisor = user?.role === 'supervisor';

    // When server-side rendering, we only render the layout on the client...
    if (typeof window === 'undefined') {
        return null;
    }

    const currentPath = window.location.pathname;

    const sidebarNavItems: NavItem[] = [
        {
            title: t('nav.profile'),
            href: '/settings/profile',
            icon: null,
        },
        {
            title: t('nav.password'),
            href: '/settings/password',
            icon: null,
        },
        {
            title: t('nav.appearance'),
            href: '/settings/appearance',
            icon: null,
        },
        {
            title: t('nav.aboutUs'),
            href: '/settings/about',
            icon: null,
        }
    ];

    if (isSupervisor) {
        sidebarNavItems.push(
            {
                title: t('nav.cashiers'),
                href: '/cashiers-management',
                icon: null,
            },
            {
                title: 'Store & Partners',
                href: '/settings/store',
                icon: null,
            }
        );
    }

    return (
        <div className="px-4 py-6 ">
            <Heading
                title={t('page.title')}
                description={t('page.description')}
            />

            <div className="flex flex-col space-y-8 lg:flex-row lg:space-y-0 lg:space-x-12">
                <aside className="w-full max-w-xl lg:w-48">
                    <nav className="flex flex-col space-y-1 space-x-0">
                        {sidebarNavItems.map((item) => (
                            <Button
                                key={item.href}
                                size="sm"
                                variant="ghost"
                                asChild
                                className={cn('w-full justify-start', {
                                    'bg-muted': currentPath === item.href,
                                })}
                            >
                                <Link href={item.href} prefetch>
                                    {item.icon && <item.icon className="mr-2 h-4 w-4" />}
                                    {item.title}
                                </Link>
                            </Button>
                        ))}
                    </nav>
                </aside>

                <Separator className="my-6 md:hidden" />

                <div className="flex-1 md:max-w-2xl ">
                    <section className="max-w-2xl space-y-12">{children}</section>
                </div>
            </div>
        </div>
    );
}
