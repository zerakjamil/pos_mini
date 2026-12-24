using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;

namespace POSMiniLauncher
{
    static class Program
    {
        private static Process phpProcess;
        private static string appUrl;
        private static string baseDir;
        private static string dataDir;
        private static string logsDir;
        private static string phpExe;
        private static string phpIni;
        private static string phpExtDir;
        private static string dbPath;
        private static Mutex mutex;
        private static Icon appIcon;
        private static readonly object logLock = new object();
        private static readonly StringBuilder recentServerErrors = new StringBuilder();

        [STAThread]
        static void Main()
        {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);

            baseDir = AppDomain.CurrentDomain.BaseDirectory.TrimEnd('\\', '/');
            dataDir = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "POSMini"
            );
            logsDir = Path.Combine(dataDir, "logs");

            try
            {
                appIcon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
            }
            catch
            {
                appIcon = SystemIcons.Application;
            }

            bool createdNew;
            mutex = new Mutex(true, "POSMini_SingleInstance_Mutex_v2", out createdNew);

            if (!createdNew)
            {
                string portFile = Path.Combine(dataDir, "current.url");
                if (File.Exists(portFile))
                {
                    string existingUrl = File.ReadAllText(portFile).Trim();
                    if (IsServerAlive(existingUrl, 2000))
                    {
                        OpenAppWindow(existingUrl);
                        return;
                    }
                }
                MessageBox.Show(
                    "POS Mini is already starting or running in the system tray (bottom-right corner near the clock).",
                    "POS Mini",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Information
                );
                return;
            }

            Directory.CreateDirectory(logsDir);
            Log("=== POS Mini launcher starting ===");
            Log("BaseDir: " + baseDir);
            Log("DataDir: " + dataDir);

            using (var splash = new SplashForm(appIcon))
            {
                splash.Show();
                Application.DoEvents();

                string startupError = null;
                var worker = Task.Run(() =>
                {
                    try
                    {
                        splash.SetStatus("Preparing local database...");
                        PrepareDirectories();

                        phpExe = Path.Combine(baseDir, "php", "php.exe");
                        phpIni = Path.Combine(baseDir, "php", "php.ini");
                        phpExtDir = Path.Combine(baseDir, "php", "ext");

                        if (!File.Exists(phpExe))
                        {
                            throw new FileNotFoundException("Bundled PHP runtime is missing: " + phpExe);
                        }

                        EnsureDatabaseReady(splash);

                        splash.SetStatus("Starting POS Mini engine...");
                        int port = FindFreePort(18080);
                        appUrl = "http://127.0.0.1:" + port;
                        File.WriteAllText(Path.Combine(dataDir, "current.url"), appUrl);

                        phpProcess = StartPhpServer(port);
                        WaitForServerOrFail(appUrl, 30000);
                        Log("Server ready at " + appUrl);
                    }
                    catch (Exception ex)
                    {
                        startupError = ex.Message;
                        Log("FATAL: " + ex);
                        StopPhpServer();
                    }
                });

                while (!worker.IsCompleted)
                {
                    Application.DoEvents();
                    Thread.Sleep(50);
                }

                splash.Close();

                if (startupError != null)
                {
                    var result = MessageBox.Show(
                        "POS Mini could not start.\n\n" + startupError +
                        "\n\nLogs saved to:\n" + logsDir +
                        "\n\nOpen logs folder now?",
                        "POS Mini",
                        MessageBoxButtons.YesNo,
                        MessageBoxIcon.Error
                    );
                    if (result == DialogResult.Yes)
                    {
                        try { Process.Start("explorer.exe", logsDir); } catch { }
                    }
                    return;
                }
            }

            OpenAppWindow(appUrl);

            var tray = new NotifyIcon();
            tray.Icon = appIcon;
            tray.Text = "POS Mini (Running)";
            tray.Visible = true;

            var menu = new ContextMenuStrip();
            menu.Items.Add("Open POS Mini", null, (s, e) => OpenAppWindow(appUrl));
            menu.Items.Add("Open Data / Backup Folder", null, (s, e) =>
            {
                try { Process.Start("explorer.exe", dataDir); } catch { }
            });
            menu.Items.Add("Open Logs Folder", null, (s, e) =>
            {
                try { Process.Start("explorer.exe", logsDir); } catch { }
            });
            menu.Items.Add(new ToolStripSeparator());
            menu.Items.Add("Exit POS Mini", null, (s, e) =>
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

        private static void PrepareDirectories()
        {
            Directory.CreateDirectory(dataDir);
            Directory.CreateDirectory(logsDir);
            Directory.CreateDirectory(Path.Combine(dataDir, "cache"));
            Directory.CreateDirectory(Path.Combine(dataDir, "window-profile"));
            Directory.CreateDirectory(Path.Combine(dataDir, "storage", "app", "public"));
            Directory.CreateDirectory(Path.Combine(dataDir, "storage", "framework", "cache", "data"));
            Directory.CreateDirectory(Path.Combine(dataDir, "storage", "framework", "sessions"));
            Directory.CreateDirectory(Path.Combine(dataDir, "storage", "framework", "views"));
            Directory.CreateDirectory(Path.Combine(dataDir, "storage", "logs"));

            dbPath = Path.Combine(dataDir, "database.sqlite");
            if (!File.Exists(dbPath))
            {
                File.WriteAllBytes(dbPath, new byte[0]);
            }
        }

        private static string BuildPhpPrefixArgs()
        {
            var sb = new StringBuilder();
            if (File.Exists(phpIni))
            {
                sb.Append("-c \"").Append(phpIni).Append("\" ");
            }
            if (Directory.Exists(phpExtDir))
            {
                sb.Append("-d extension_dir=\"").Append(phpExtDir).Append("\" ");
            }
            return sb.ToString();
        }

        private static void EnsureDatabaseReady(SplashForm splash)
        {
            BackupDatabaseBeforeMigrate();

            splash.SetStatus("Checking database schema...");
            RunArtisan("artisan migrate --force", 60000);

            splash.SetStatus("Initializing store account...");
            RunArtisan("artisan db:seed --force", 60000);
        }

        private static void BackupDatabaseBeforeMigrate()
        {
            try
            {
                if (!File.Exists(dbPath)) return;
                var info = new FileInfo(dbPath);
                if (info.Length == 0) return;

                string backupsDir = Path.Combine(dataDir, "backups");
                Directory.CreateDirectory(backupsDir);

                string stamp = DateTime.Now.ToString("yyyyMMdd-HHmmss");
                string dest = Path.Combine(backupsDir, "database-pre-start-" + stamp + ".sqlite");
                File.Copy(dbPath, dest, true);
                Log("Backed up existing database to " + dest + " (" + info.Length + " bytes)");

                // Keep only the 10 most recent automatic backups
                var files = new DirectoryInfo(backupsDir).GetFiles("database-pre-start-*.sqlite");
                Array.Sort(files, (a, b) => b.CreationTimeUtc.CompareTo(a.CreationTimeUtc));
                for (int i = 10; i < files.Length; i++)
                {
                    try { files[i].Delete(); } catch { }
                }
            }
            catch (Exception ex)
            {
                Log("WARN: Automatic DB backup failed: " + ex.Message);
            }
        }

        private static void RunArtisan(string commandArgs, int timeoutMs)
        {
            string fullArgs = BuildPhpPrefixArgs() + commandArgs;
            Log("RUN: " + phpExe + " " + fullArgs);

            var psi = new ProcessStartInfo(phpExe, fullArgs)
            {
                WorkingDirectory = baseDir,
                CreateNoWindow = true,
                UseShellExecute = false,
                RedirectStandardOutput = true,
                RedirectStandardError = true
            };
            InjectEnv(psi);

            using (var proc = Process.Start(psi))
            {
                string stdout = proc.StandardOutput.ReadToEnd();
                string stderr = proc.StandardError.ReadToEnd();

                if (!proc.WaitForExit(timeoutMs))
                {
                    try { proc.Kill(); } catch { }
                    throw new TimeoutException("Database setup command timed out: " + commandArgs);
                }

                if (!string.IsNullOrWhiteSpace(stdout)) Log("STDOUT: " + stdout.Trim());
                if (!string.IsNullOrWhiteSpace(stderr)) Log("STDERR: " + stderr.Trim());

                if (proc.ExitCode != 0)
                {
                    string detail = !string.IsNullOrWhiteSpace(stderr) ? stderr.Trim() : stdout.Trim();
                    if (detail.Length > 400) detail = detail.Substring(0, 400) + "...";
                    throw new InvalidOperationException(
                        "Setup step failed (exit code " + proc.ExitCode + "): " + commandArgs +
                        (detail.Length > 0 ? "\n" + detail : "")
                    );
                }
            }
        }

        private static Process StartPhpServer(int port)
        {
            string publicDir = Path.Combine(baseDir, "public");
            string router = Path.Combine(baseDir, "router.php");
            if (!File.Exists(router))
            {
                throw new FileNotFoundException("Router script missing: " + router);
            }

            string args = BuildPhpPrefixArgs() + string.Format("-S 127.0.0.1:{0} -t \"{1}\" \"{2}\"", port, publicDir, router);
            Log("START SERVER: " + phpExe + " " + args);

            var psi = new ProcessStartInfo(phpExe, args)
            {
                WorkingDirectory = baseDir,
                CreateNoWindow = true,
                UseShellExecute = false,
                RedirectStandardOutput = true,
                RedirectStandardError = true
            };
            InjectEnv(psi);

            var proc = new Process();
            proc.StartInfo = psi;
            proc.EnableRaisingEvents = true;
            proc.OutputDataReceived += (s, e) =>
            {
                if (!string.IsNullOrEmpty(e.Data)) AppendServerLog("OUT", e.Data);
            };
            proc.ErrorDataReceived += (s, e) =>
            {
                if (!string.IsNullOrEmpty(e.Data))
                {
                    AppendServerLog("ERR", e.Data);
                    lock (recentServerErrors)
                    {
                        if (recentServerErrors.Length < 1200)
                        {
                            recentServerErrors.AppendLine(e.Data);
                        }
                    }
                }
            };

            if (!proc.Start())
            {
                throw new InvalidOperationException("Failed to launch bundled PHP engine.");
            }

            proc.BeginOutputReadLine();
            proc.BeginErrorReadLine();
            return proc;
        }

        private static void InjectEnv(ProcessStartInfo psi)
        {
            psi.EnvironmentVariables.Remove("PHPRC");
            psi.EnvironmentVariables.Remove("PHP_INI_SCAN_DIR");

            psi.EnvironmentVariables["DB_CONNECTION"] = "sqlite";
            psi.EnvironmentVariables["DB_DATABASE"] = dbPath;
            psi.EnvironmentVariables["LARAVEL_STORAGE_PATH"] = Path.Combine(dataDir, "storage");
            psi.EnvironmentVariables["VIEW_COMPILED_PATH"] = Path.Combine(dataDir, "storage", "framework", "views");
            psi.EnvironmentVariables["FORCE_HTTPS"] = "false";
            psi.EnvironmentVariables["APP_DEBUG"] = "false";
            psi.EnvironmentVariables["SESSION_DRIVER"] = "file";
            psi.EnvironmentVariables["CACHE_STORE"] = "file";
            psi.EnvironmentVariables["LOG_CHANNEL"] = "single";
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

        private static bool IsServerAlive(string url, int timeoutMs)
        {
            try
            {
                var req = (HttpWebRequest)WebRequest.Create(url + "/login");
                req.Timeout = timeoutMs;
                req.ReadWriteTimeout = timeoutMs;
                req.Proxy = null;
                using (var resp = (HttpWebResponse)req.GetResponse())
                {
                    return (int)resp.StatusCode >= 200 && (int)resp.StatusCode < 500;
                }
            }
            catch (WebException ex)
            {
                var httpResp = ex.Response as HttpWebResponse;
                if (httpResp != null)
                {
                    int code = (int)httpResp.StatusCode;
                    httpResp.Close();
                    return code >= 200 && code < 500;
                }
                return false;
            }
            catch
            {
                return false;
            }
        }

        private static void WaitForServerOrFail(string url, int timeoutMs)
        {
            var sw = Stopwatch.StartNew();
            while (sw.ElapsedMilliseconds < timeoutMs)
            {
                if (phpProcess == null || phpProcess.HasExited)
                {
                    int code = phpProcess != null ? phpProcess.ExitCode : -1;
                    string errText;
                    lock (recentServerErrors) { errText = recentServerErrors.ToString().Trim(); }
                    throw new InvalidOperationException(
                        "The local POS engine exited unexpectedly (code " + code + ")." +
                        (code == -1073741515 ? "\nMissing Windows Visual C++ Runtime DLL." : "") +
                        (errText.Length > 0 ? "\n" + errText : "")
                    );
                }

                if (IsServerAlive(url, 1500))
                {
                    return;
                }

                Thread.Sleep(200);
            }

            string tail;
            lock (recentServerErrors) { tail = recentServerErrors.ToString().Trim(); }
            throw new TimeoutException(
                "Timed out waiting for POS Mini engine to respond at " + url +
                (tail.Length > 0 ? "\n" + tail : "")
            );
        }

        private static void OpenAppWindow(string url)
        {
            string profileDir = Path.Combine(dataDir, "window-profile");
            Directory.CreateDirectory(profileDir);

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
                    string args = string.Format(
                        "--app=\"{0}\" --user-data-dir=\"{1}\" --no-first-run --no-default-browser-check --window-size=1366,820",
                        url,
                        profileDir
                    );
                    Process.Start(new ProcessStartInfo(browser, args) { UseShellExecute = false });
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

        private static void Log(string msg)
        {
            lock (logLock)
            {
                try
                {
                    File.AppendAllText(
                        Path.Combine(logsDir, "launcher.log"),
                        DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss") + " " + msg + Environment.NewLine
                    );
                }
                catch { }
            }
        }

        private static void AppendServerLog(string stream, string line)
        {
            lock (logLock)
            {
                try
                {
                    File.AppendAllText(
                        Path.Combine(logsDir, "php-server.log"),
                        DateTime.Now.ToString("HH:mm:ss") + " [" + stream + "] " + line + Environment.NewLine
                    );
                }
                catch { }
            }
        }
    }

    internal class SplashForm : Form
    {
        private readonly Label statusLabel;

        public SplashForm(Icon icon)
        {
            Text = "POS Mini";
            Icon = icon;
            Width = 360;
            Height = 140;
            FormBorderStyle = FormBorderStyle.FixedDialog;
            MaximizeBox = false;
            MinimizeBox = false;
            ControlBox = false;
            StartPosition = FormStartPosition.CenterScreen;
            BackColor = Color.White;

            var pic = new PictureBox
            {
                Image = icon.ToBitmap(),
                SizeMode = PictureBoxSizeMode.Zoom,
                Left = 24,
                Top = 34,
                Width = 48,
                Height = 48
            };

            var title = new Label
            {
                Text = "POS Mini",
                Font = new Font("Segoe UI", 14, FontStyle.Bold),
                ForeColor = Color.FromArgb(29, 78, 216),
                Left = 86,
                Top = 32,
                Width = 240,
                Height = 28
            };

            statusLabel = new Label
            {
                Text = "Starting...",
                Font = new Font("Segoe UI", 9, FontStyle.Regular),
                ForeColor = Color.FromArgb(75, 85, 99),
                Left = 86,
                Top = 62,
                Width = 240,
                Height = 24
            };

            Controls.Add(pic);
            Controls.Add(title);
            Controls.Add(statusLabel);
        }

        public void SetStatus(string text)
        {
            if (IsDisposed) return;
            if (InvokeRequired)
            {
                try { BeginInvoke(new Action<string>(SetStatus), text); } catch { }
                return;
            }
            statusLabel.Text = text;
        }
    }
}
