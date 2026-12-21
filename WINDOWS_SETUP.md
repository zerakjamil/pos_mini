# POS Mini — Windows Setup & Dual-Ledger Guide

## How to Build `POS-Mini-Setup.exe`

This repo includes a GitHub Actions workflow that builds a single offline Windows installer (`POS-Mini-Setup.exe`) with PHP, SQLite, React assets, and a native Windows tray launcher bundled inside.

1. Push these changes to your GitHub repo (`zerakjamil/pos_mini`).
2. Open **GitHub → Actions → Build Windows Installer (POS-Mini-Setup.exe) → Run workflow** (or push a tag like `git tag v1.0.0 && git push --tags`).
3. Download **`POS-Mini-Setup.exe`** from the workflow **Artifacts** (or the **Releases** page on tag pushes).

## How Your Client Installs It (Zero Developer Knowledge Needed)

1. Double-click **`POS-Mini-Setup.exe`** → click **Next → Next → Install → Finish**.
   - If Windows SmartScreen warns ("Windows protected your PC"), click **More info → Run anyway** (standard for unsigned installers).
2. Double-click the **POS Mini** icon on the Desktop.
   - No PHP, Node.js, or database installation is required.
   - The app opens in its own clean window with a tray icon in the bottom-right corner.
3. First login:
   - **Email:** `admin@pos.local`
   - **Password:** `admin123`
   - Change the password immediately in **Settings → Password**.
4. Switch language to Kurdish (**کوردی**) from the language selector at the bottom of the sidebar.
5. Set store name, phone, address, and **Main Store Partner profit percentages** in **Settings → Store & Partners**.

## Data & Backups

- All data lives in `%LOCALAPPDATA%\POSMini\database.sqlite` (safe across app upgrades).
- Right-click the **POS Mini** tray icon → **Open Data / Backup Folder** and copy `database.sqlite` to a USB drive or Google Drive for backups.

## How the Two Separate Stores Work

| Feature | Main Store (Partners) | Card Store (Owner Pocket Money) |
|---|---|---|
| Sales screen | **Cashier** | **Card Cashier** |
| Inventory | **Products** | **Cards Stock** (Korek, Zain, Asiacell, SSL, FTTH + custom) |
| Credit / Pay Later (قەرز) | **Debts** (`Main Store` ledger) | **Card Debts** (`Card Store` ledger) |
| Profit Report | **Reports → Main Store** (split by partner %) | **Reports → Card Store** (100% owner, broken down by provider) |
| Customers list | Shared **Debtors** directory showing **two separate balances** per customer | Same |
