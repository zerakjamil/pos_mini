using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Threading;
using System.Windows.Forms;

namespace POSMiniLauncher
{
    static class Program
    {
        private static Process phpProcess;
        private static string appUrl;
        private static string dataDir;
        private static Mutex mutex;

        [STAThread]
        static void Main()
        {
            bool createdNew;
            mutex = new Mutex(true, "POSMini_SingleInstance_Mutex", out createdNew);
            string baseDir = AppDomain.CurrentDomain.BaseDirectory;
            dataDir = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "POSMini"
            );

            if (!createdNew)
            {
                string portFile = Path.Combine(dataDir, "current.url");
                if (File.Exists(portFile))
                {
                    OpenAppWindow(File.ReadAllText(portFile).Trim());
                }
                return;
            }

            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);

            try
            {
                PrepareDataDirectory(baseDir, dataDir);
                string phpExe = Path.Combine(baseDir, "php", "php.exe");
                if (!File.Exists(phpExe))
                {
                    MessageBox.Show("PHP runtime missing: " + phpExe, "POS Mini", MessageBoxButtons.OK, MessageBoxIcon.Error);
                    return;
                }

                string dbPath = Path.Combine(dataDir, "database.sqlite");
                EnsureDatabaseReady(phpExe, baseDir, dbPath);

                int port = FindFreePort(18080);
                appUrl = "http://127.0.0.1:" + port;
                File.WriteAllText(Path.Combine(dataDir, "current.url"), appUrl);

                phpProcess = StartPhpServer(phpExe, baseDir, dbPath, port);
                WaitForServer(appUrl, 20000);
                OpenAppWindow(appUrl);

                var tray = new NotifyIcon();
                tray.Icon = SystemIcons.Application;
                tray.Text = "POS Mini";
                tray.Visible = true;

                var menu = new ContextMenuStrip();
                menu.Items.Add("Open POS Mini", null, (s, e) => OpenAppWindow(appUrl));
                menu.Items.Add("Open Data / Backup Folder", null, (s, e) => Process.Start("explorer.exe", dataDir));
                menu.Items.Add(new ToolStripSeparator());
                menu.Items.Add("Exit", null, (s, e) =>
                {
                    tray.Visible = false;
                    StopPhpServer();
                    Application.Exit();
                });

                tray.ContextMenuStrip = menu;
                tray.DoubleClick += (s, e) => OpenAppWindow(appUrl);

                Application.ApplicationExit += (s, e) =>
                {
                    tray.Visible = false;
                    StopPhpServer();
                };

                Application.Run();
            }
            catch (Exception ex)
            {
                StopPhpServer();
                MessageBox.Show("POS Mini failed to start:\n" + ex.Message, "POS Mini", MessageBoxButtons.OK, MessageBoxIcon.Error);
            }
        }

        private static void PrepareDataDirectory(string baseDir, string targetDataDir)
        {
            Directory.CreateDirectory(targetDataDir);
            Directory.CreateDirectory(Path.Combine(targetDataDir, "storage", "app", "public"));
            Directory.CreateDirectory(Path.Combine(targetDataDir, "storage", "framework", "cache", "data"));
            Directory.CreateDirectory(Path.Combine(targetDataDir, "storage", "framework", "sessions"));
            Directory.CreateDirectory(Path.Combine(targetDataDir, "storage", "framework", "views"));
            Directory.CreateDirectory(Path.Combine(targetDataDir, "storage", "logs"));

            string dbPath = Path.Combine(targetDataDir, "database.sqlite");
            if (!File.Exists(dbPath))
            {
                File.WriteAllBytes(dbPath, new byte[0]);
            }
        }

        private static void EnsureDatabaseReady(string phpExe, string baseDir, string dbPath)
        {
            RunArtisan(phpExe, baseDir, dbPath, "artisan migrate --force");
            RunArtisan(phpExe, baseDir, dbPath, "artisan db:seed --force");
        }

        private static void RunArtisan(string phpExe, string baseDir, string dbPath, string args)
        {
            var psi = new ProcessStartInfo(phpExe, args)
            {
                WorkingDirectory = baseDir,
                CreateNoWindow = true,
                UseShellExecute = false,
                RedirectStandardOutput = true,
                RedirectStandardError = true
            };
            InjectEnv(psi, dbPath);
            using (var proc = Process.Start(psi))
            {
                proc.WaitForExit(60000);
            }
        }

        private static Process StartPhpServer(string phpExe, string baseDir, string dbPath, int port)
        {
            string router = Path.Combine(baseDir, "vendor", "laravel", "framework", "src", "Illuminate", "Foundation", "resources", "server.php");
            string publicDir = Path.Combine(baseDir, "public");
            string args = string.Format("-S 127.0.0.1:{0} -t \"{1}\" \"{2}\"", port, publicDir, router);

            var psi = new ProcessStartInfo(phpExe, args)
            {
                WorkingDirectory = baseDir,
                CreateNoWindow = true,
                UseShellExecute = false
            };
            InjectEnv(psi, dbPath);
            return Process.Start(psi);
        }

        private static void InjectEnv(ProcessStartInfo psi, string dbPath)
        {
            psi.EnvironmentVariables["DB_CONNECTION"] = "sqlite";
            psi.EnvironmentVariables["DB_DATABASE"] = dbPath;
            psi.EnvironmentVariables["LARAVEL_STORAGE_PATH"] = Path.Combine(dataDir, "storage");
            psi.EnvironmentVariables["FORCE_HTTPS"] = "false";
            psi.EnvironmentVariables["APP_DEBUG"] = "false";
            psi.EnvironmentVariables["SESSION_DRIVER"] = "file";
            psi.EnvironmentVariables["CACHE_STORE"] = "file";
        }

        private static int FindFreePort(int startPort)
        {
            for (int port = startPort; port < startPort + 100; port++)
            {
                try
                {
                    var listener = new TcpListener(IPAddress.Loopback, port);
                    listener.Start();
                    listener.Stop();
                    return port;
                }
                catch { }
            }
            return startPort;
        }

        private static void WaitForServer(string url, int timeoutMs)
        {
            var sw = Stopwatch.StartNew();
            while (sw.ElapsedMilliseconds < timeoutMs)
            {
                try
                {
                    var req = (HttpWebRequest)WebRequest.Create(url + "/login");
                    req.Timeout = 1000;
                    using (var resp = req.GetResponse())
                    {
                        return;
                    }
                }
                catch (WebException ex)
                {
                    if (ex.Response != null) return;
                }
                Thread.Sleep(250);
            }
        }

        private static void OpenAppWindow(string url)
        {
            string[] candidates = new[]
            {
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), @"Microsoft\Edge\Application\msedge.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), @"Microsoft\Edge\Application\msedge.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), @"Google\Chrome\Application\chrome.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), @"Google\Chrome\Application\chrome.exe"),
            };

            foreach (string browser in candidates)
            {
                if (File.Exists(browser))
                {
                    Process.Start(new ProcessStartInfo(browser, "--app=" + url + " --window-size=1366,800")
                    {
                        UseShellExecute = false
                    });
                    return;
                }
            }

            Process.Start(new ProcessStartInfo(url) { UseShellExecute = true });
        }

        private static void StopPhpServer()
        {
            try
            {
                if (phpProcess != null && !phpProcess.HasExited)
                {
                    phpProcess.Kill();
                    phpProcess.WaitForExit(3000);
                }
            }
            catch { }
        }
    }
}
