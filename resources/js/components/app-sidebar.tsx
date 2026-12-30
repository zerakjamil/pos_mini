import { NavFooter } from '@/components/nav-footer';
import { NavMain } from '@/components/nav-main';
import { NavUser } from '@/components/nav-user';
import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem } from '@/components/ui/sidebar';
import { Link, usePage } from '@inertiajs/react';
import {
    ArrowUpDown,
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
    UserCog,
    Users,
    Wallet,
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

    // Cashiers only see counter selling operations (no profits, debtor maintenance, cost prices, staff, settings, or data export)
    const cashierNavItems: any[] = [
        {
            title: t('sidebar.cashier'),
            href: '/cashier',
            icon: ShoppingCart,
        },
        {
            title: t('cards.nav.cashier', 'Card Cashier'),
            href: '/cards/cashier',
            icon: Smartphone,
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
    ];

    const supervisorNavItems: any[] = [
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
        {
            title: t('sidebar.reports'),
            href: '/reports',
            icon: PieChart,
        },
        {
            title: t('operations.navTitle', 'Cash & Expenses'),
            href: '/operations',
            icon: Wallet,
        },
        {
            title: t('sidebar.categories'),
            href: '/categories',
            icon: Folder,
        },
        {
            title: t('cashiersAdmin.navTitle', 'Cashiers'),
            href: '/cashiers-management',
            icon: UserCog,
        },
        {
            title: t('dataTransfer.navTitle', 'Import / Export'),
            href: '/data-transfer',
            icon: ArrowUpDown,
        },
        {
            title: t('storeSettings.navTitle', 'Store & Partners'),
            href: '/settings/store',
            icon: Settings,
        },
    ];

    const navItems = isSupervisor ? supervisorNavItems : cashierNavItems;

    return (
        <Sidebar collapsible="icon" variant="inset" side={isRtl ? 'right' : 'left'} className="h-screen">
            <SidebarHeader>
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton size="lg" asChild>
                            <Link href={isSupervisor ? route('dashboard') : route('cashier')} prefetch>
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
