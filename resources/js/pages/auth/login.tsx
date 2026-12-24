import { Head, useForm } from '@inertiajs/react';
import { ArrowLeft, ChevronRight, LoaderCircle, ShieldCheck, ShoppingCart, UserPlus } from 'lucide-react';
import { FormEventHandler, useEffect, useRef, useState } from 'react';

import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AuthLayout from '@/layouts/auth-layout';
import { useTranslation } from 'react-i18next';

type LoginForm = {
    email: string;
    password: string;
    remember: boolean;
};

interface QuickAccount {
    id: number;
    name: string;
    email: string;
    role: string;
}

interface LoginProps {
    status?: string;
    canResetPassword: boolean;
    accounts?: QuickAccount[];
}

const getInitials = (name: string) =>
    name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((p) => p[0]?.toUpperCase() || '')
        .join('') || '?';

export default function Login({ status, accounts = [] }: LoginProps) {
    const { t } = useTranslation();
    const hasAccounts = accounts.length > 0;

    const [selectedAccount, setSelectedAccount] = useState<QuickAccount | null>(null);
    const [manualMode, setManualMode] = useState<boolean>(!hasAccounts);
    const passwordInputRef = useRef<HTMLInputElement>(null);

    const { data, setData, post, processing, errors, reset, clearErrors } = useForm<Required<LoginForm>>({
        email: '',
        password: '',
        remember: false,
    });

    useEffect(() => {
        if (selectedAccount || manualMode) {
            setTimeout(() => passwordInputRef.current?.focus(), 40);
        }
    }, [selectedAccount]);

    const chooseAccount = (account: QuickAccount) => {
        clearErrors();
        setSelectedAccount(account);
        setManualMode(false);
        setData((prev) => ({ ...prev, email: account.email, password: '' }));
    };

    const backToPicker = () => {
        clearErrors();
        setSelectedAccount(null);
        setManualMode(false);
        setData((prev) => ({ ...prev, email: '', password: '' }));
    };

    const switchToManual = () => {
        clearErrors();
        setSelectedAccount(null);
        setManualMode(true);
        setData((prev) => ({ ...prev, email: '', password: '' }));
    };

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        post(route('login'), {
            onFinish: () => reset('password'),
        });
    };

    const isAdminRole = (role: string) => role === 'supervisor' || role === 'admin';

    return (
        <AuthLayout
            title={
                selectedAccount
                    ? selectedAccount.name
                    : hasAccounts && !manualMode
                      ? t('login.chooseAccount', 'Choose an account')
                      : t('login.logInToYourAccount')
            }
            description={
                selectedAccount
                    ? t('login.enterPasswordForAccount', 'Enter your password to sign in')
                    : hasAccounts && !manualMode
                      ? t('login.chooseAccountDesc', 'Select your profile to continue')
                      : t('login.description')
            }
        >
            <Head title={t('login.title')} />

            {hasAccounts && !selectedAccount && !manualMode ? (
                <div className="flex flex-col gap-3">
                    <div className="divide-border overflow-hidden rounded-xl border bg-card shadow-xs">
                        {accounts.map((account) => {
                            const admin = isAdminRole(account.role);
                            return (
                                <button
                                    key={account.id}
                                    type="button"
                                    onClick={() => chooseAccount(account)}
                                    className="hover:bg-accent/60 focus-visible:bg-accent/60 flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors focus:outline-none"
                                >
                                    <div
                                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${
                                            admin
                                                ? 'bg-blue-600 text-white'
                                                : 'bg-emerald-600 text-white'
                                        }`}
                                    >
                                        {getInitials(account.name)}
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <div className="flex items-center gap-2">
                                            <span className="truncate font-medium">{account.name}</span>
                                            <span
                                                className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                                                    admin
                                                        ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-200'
                                                        : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200'
                                                }`}
                                            >
                                                {admin ? <ShieldCheck className="h-3 w-3" /> : <ShoppingCart className="h-3 w-3" />}
                                                {admin ? t('login.roleAdmin', 'Admin') : t('login.roleCashier', 'Cashier')}
                                            </span>
                                        </div>
                                        <div className="text-muted-foreground truncate text-xs">{account.email}</div>
                                    </div>
                                    <ChevronRight className="text-muted-foreground h-4 w-4 shrink-0" />
                                </button>
                            );
                        })}
                    </div>

                    <button
                        type="button"
                        onClick={switchToManual}
                        className="text-muted-foreground hover:text-foreground flex items-center justify-center gap-2 rounded-lg border border-dashed px-4 py-2.5 text-sm transition-colors"
                    >
                        <UserPlus className="h-4 w-4" />
                        {t('login.useAnotherAccount', 'Use another account')}
                    </button>
                </div>
            ) : (
                <form className="flex flex-col gap-5" onSubmit={submit}>
                    {selectedAccount && (
                        <div className="bg-muted/50 flex items-center gap-3 rounded-xl border px-3.5 py-2.5">
                            <div
                                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                                    isAdminRole(selectedAccount.role) ? 'bg-blue-600 text-white' : 'bg-emerald-600 text-white'
                                }`}
                            >
                                {getInitials(selectedAccount.name)}
                            </div>
                            <div className="min-w-0 flex-1">
                                <div className="truncate text-sm font-medium">{selectedAccount.name}</div>
                                <div className="text-muted-foreground truncate text-xs">
                                    {isAdminRole(selectedAccount.role) ? t('login.roleAdmin', 'Admin') : t('login.roleCashier', 'Cashier')} ·{' '}
                                    {selectedAccount.email}
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={backToPicker}
                                className="text-muted-foreground hover:text-foreground text-xs font-medium underline underline-offset-2"
                            >
                                {t('login.switchAccount', 'Switch')}
                            </button>
                        </div>
                    )}

                    <div className="grid gap-5">
                        {!selectedAccount && (
                            <div className="grid gap-2">
                                <Label htmlFor="email">{t('login.email')}</Label>
                                <Input
                                    id="email"
                                    type="email"
                                    required
                                    autoFocus
                                    tabIndex={1}
                                    autoComplete="email"
                                    value={data.email}
                                    onChange={(e) => setData('email', e.target.value)}
                                    placeholder="email@example.com"
                                />
                                <InputError message={errors.email} />
                            </div>
                        )}

                        <div className="grid gap-2">
                            <Label htmlFor="password">{t('login.password')}</Label>
                            <Input
                                ref={passwordInputRef}
                                id="password"
                                type="password"
                                required
                                autoFocus={!!selectedAccount}
                                tabIndex={2}
                                autoComplete="current-password"
                                value={data.password}
                                onChange={(e) => setData('password', e.target.value)}
                                placeholder={t('login.password')}
                            />
                            <InputError message={selectedAccount ? errors.email || errors.password : errors.password} />
                        </div>

                        <div className="flex items-center space-x-3">
                            <Checkbox
                                id="remember"
                                name="remember"
                                checked={data.remember}
                                onClick={() => setData('remember', !data.remember)}
                                tabIndex={3}
                            />
                            <Label htmlFor="remember">{t('login.rememberMe')}</Label>
                        </div>

                        <Button type="submit" className="w-full" tabIndex={4} disabled={processing}>
                            {processing && <LoaderCircle className="h-4 w-4 animate-spin" />}
                            {t('login.title')}
                        </Button>

                        {hasAccounts && !selectedAccount && (
                            <button
                                type="button"
                                onClick={backToPicker}
                                className="text-muted-foreground hover:text-foreground inline-flex items-center justify-center gap-1.5 text-sm"
                            >
                                <ArrowLeft className="h-3.5 w-3.5" />
                                {t('login.backToAccounts', 'Back to accounts')}
                            </button>
                        )}
                    </div>
                </form>
            )}

            {status && <div className="mb-4 text-center text-sm font-medium text-green-600">{status}</div>}
        </AuthLayout>
    );
}
