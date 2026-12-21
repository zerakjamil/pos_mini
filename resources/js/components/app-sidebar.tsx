import { NavFooter } from '@/components/nav-footer';
import { NavMain } from '@/components/nav-main';
import { NavUser } from '@/components/nav-user';
import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem } from '@/components/ui/sidebar';
import { Link, usePage } from '@inertiajs/react';
import {
    BarChart2,
    ClipboardList,
    CreditCard,
    Folder,
    LayoutGrid,
    Package,
    PieChart,
    Receipt,
    Settings,
    ShoppingCart,
    Smartphone,
    Users,
} from 'lucide-react';
import AppLogo from './app-logo';
import { useTranslation } from 'react-i18next';
import { LanguageSwitcher } from '@/components/LanguageSwither';
import { useRtl } from '@/contexts/RtlContext';

export function AppSidebar() {
    const { t } = useTranslation();
    const { auth } = usePage().props as any;
    const user = auth?.user;
    const isSupervisor = user?.role === 'supervisor';
    const { isRtl } = useRtl();

    const mainNavItems: any[] = [
        {
            title: t('sidebar.dashboard'),
            href: '/dashboard',
            icon: LayoutGrid,
        },
        {
            title: t('sidebar.cashier'),
            href: '/cashier',
            icon: ShoppingCart,
        },
        {
            title: t('sidebar.products'),
            href: '/products',
            icon: Package,
        },
        {
            title: t('sidebar.salesHistory'),
            href: '/sales',
            icon: BarChart2,
        },
        {
            title: t('cards.nav.cashier', 'Card Cashier'),
            href: '/cards/cashier',
            icon: Smartphone,
        },
        {
            title: t('cards.nav.inventory', 'Cards Stock'),
            href: '/cards',
            icon: CreditCard,
        },
        {
            title: t('cards.nav.sales', 'Card Sales'),
            href: '/cards/sales',
            icon: Receipt,
        },
        {
            title: t('cards.nav.debts', 'Card Debts'),
            href: '/cards/debts',
            icon: ClipboardList,
        },
        {
            title: t('sidebar.debtors'),
            href: '/debtors',
            icon: Users,
        },
        {
            title: t('sidebar.debts'),
            href: '/debts',
            icon: ClipboardList,
        },
    ];

    const supervisorNavItems: any[] = [
        {
            title: t('sidebar.reports'),
            href: '/reports',
            icon: PieChart,
        },
        {
            title: t('sidebar.categories'),
            href: '/categories',
            icon: Folder,
        },
        {
            title: t('storeSettings.navTitle', 'Store & Partners'),
            href: '/settings/store',
            icon: Settings,
        },
    ];

    const navItems = isSupervisor ? [...mainNavItems, ...supervisorNavItems] : mainNavItems;

    return (
        <Sidebar collapsible="icon" variant="inset" side={isRtl ? 'right' : 'left'} className="h-screen">
            <SidebarHeader>
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton size="lg" asChild>
                            <Link href={route('dashboard')} prefetch>
                                <AppLogo />
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarHeader>

            <SidebarContent>
                <NavMain items={navItems} />
            </SidebarContent>

            <SidebarFooter>
                <NavFooter items={[]} className="mt-auto" />
                <LanguageSwitcher />
                <NavUser />
            </SidebarFooter>
        </Sidebar>
    );
}
