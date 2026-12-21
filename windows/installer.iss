#define AppName "POS Mini"
#define AppVersion "1.0.0"
#define AppExe "POSMini.exe"

[Setup]
AppId={{8D6B9E10-7A3F-4B18-9F5B-1E4E7F22C001}
AppName={#AppName}
AppVersion={#AppVersion}
DefaultDirName={autopf}\POS Mini
DefaultGroupName={#AppName}
OutputDir=dist
OutputBaseFilename=POS-Mini-Setup
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
PrivilegesRequired=admin
UninstallDisplayIcon={app}\{#AppExe}

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "desktopicon"; Description: "Create a desktop shortcut"; GroupDescription: "Shortcuts:"

[Files]
Source: "stage\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{group}\{#AppName}"; Filename: "{app}\{#AppExe}"
Name: "{commondesktop}\{#AppName}"; Filename: "{app}\{#AppExe}"; Tasks: desktopicon

[Run]
Filename: "{app}\{#AppExe}"; Description: "Launch {#AppName}"; Flags: nowait postinstall skipifsilent
