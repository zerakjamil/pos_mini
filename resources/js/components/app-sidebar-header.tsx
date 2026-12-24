import { Breadcrumbs } from '@/components/breadcrumbs';
import { Button } from '@/components/ui/button';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { type BreadcrumbItem as BreadcrumbItemType } from '@/types';
import { Link, usePage } from '@inertiajs/react';
import { LogOut, ShieldCheck, ShoppingCart } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export function AppSidebarHeader({ breadcrumbs = [] }: { breadcrumbs?: BreadcrumbItemType[] }) {
    const { t } = useTranslation();
    const { auth } = usePage().props as any;
    const user = auth?.user;
    const isAdmin = user?.role === 'supervisor' || user?.role === 'admin';

    return (
        <header className="border-sidebar-border/50 flex h-16 shrink-0 items-center justify-between gap-3 border-b px-4 transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-12 md:px-5">
            <div className="flex min-w-0 items-center gap-2">
                <SidebarTrigger className="-ml-1" />
                <Breadcrumbs breadcrumbs={breadcrumbs} />
            </div>

            {user && (
                <div className="flex shrink-0 items-center gap-2">
                    <div
                        className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium sm:inline-flex ${
                            isAdmin
                                ? 'border-blue-200 bg-blue-50 text-blue-800 dark:border-blue-900 dark:bg-blue-950/60 dark:text-blue-200'
                                : 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200'
                        }`}
                    >
                        {isAdmin ? <ShieldCheck className="h-3.5 w-3.5" /> : <ShoppingCart className="h-3.5 w-3.5" />}
                        <span className="max-w-[140px] truncate">{user.name}</span>
                        <span className="opacity-70">· {isAdmin ? t('login.roleAdmin', 'Admin') : t('login.roleCashier', 'Cashier')}</span>
                    </div>

                    <Button variant="outline" size="sm" asChild className="h-8 gap-1.5 px-2.5 text-xs">
                        <Link method="post" href={route('logout')} as="button">
                            <LogOut className="h-3.5 w-3.5" />
                            <span>{t('userMenu.switchOrLogout', 'Log out')}</span>
                        </Link>
                    </Button>
                </div>
            )}
        </header>
    );
}
