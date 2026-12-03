[CmdletBinding()]
param(
    [switch]$NoDesktopShortcut
)

$ErrorActionPreference = 'Stop'
$productName = 'Open Foto Touch'
$productVersion = '0.3.14'
$programsRoot = Join-Path $env:LOCALAPPDATA 'Programs'
$installDir = Join-Path $programsRoot $productName
$stagingDir = Join-Path $programsRoot ($productName + '.staging')
$backupDir = Join-Path $programsRoot ($productName + '.previous')
$legacyInstallDirs = @(
    (Join-Path $programsRoot 'Photo Desk Editor'),
    (Join-Path $programsRoot 'Nikon Photo Desk')
)
$startMenuDir = Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs'
$desktopDir = [Environment]::GetFolderPath('Desktop')
$startShortcutPath = Join-Path $startMenuDir ($productName + '.lnk')
$uninstallShortcutPath = Join-Path $startMenuDir ('Uninstall ' + $productName + '.lnk')
$desktopShortcutPath = Join-Path $desktopDir ($productName + '.lnk')
$uninstallKeyPath = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\OpenFotoTouch'
$legacyUninstallKeys = @(
    'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\PhotoDeskEditor',
    'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\NikonPhotoDesk'
)

$source = Split-Path -Parent $MyInvocation.MyCommand.Path
$payloadItems = @('index.html', 'core.js', 'crop.js', 'export-options.js', 'image-analysis.js', 'presets.js', 'white-balance.js', 'preview-gestures.js', 'shortcuts.js', 'app.js', 'raw-processing.js', 'raw-worker.mjs', 'raw-render-worker.mjs', 'vendor', 'pwa.js', 'pwa.css', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'README.md', 'uninstall.ps1', 'version.txt', 'assets')
$requiredItems = @('index.html', 'core.js', 'crop.js', 'export-options.js', 'image-analysis.js', 'presets.js', 'white-balance.js', 'preview-gestures.js', 'shortcuts.js', 'app.js', 'raw-processing.js', 'raw-worker.mjs', 'raw-render-worker.mjs', 'vendor\flashraw\browser.js', 'vendor\flashraw\flashraw_simd.wasm', 'vendor\flashraw\flashraw.wasm', 'vendor\flashraw\LICENSE-MIT', 'vendor\flashraw\LICENSE-APACHE', 'uninstall.ps1', 'version.txt', 'assets\open-foto-touch.svg', 'assets\open-foto-touch.ico')
foreach ($name in $requiredItems) {
    $candidate = Join-Path $source $name
    if (-not (Test-Path -LiteralPath $candidate)) {
        throw "Required application file is missing: $name"
    }
}

New-Item -ItemType Directory -Force -Path $programsRoot | Out-Null
$wasInstalled = Test-Path -LiteralPath $installDir -PathType Container
$legacyInstallDirsFound = @($legacyInstallDirs | Where-Object { Test-Path -LiteralPath $_ -PathType Container })
$wasLegacyInstalled = $legacyInstallDirsFound.Count -gt 0
if ($wasInstalled) {
    Write-Host "$productName is already installed. Updating/repairing the existing installation..." -ForegroundColor Cyan
} elseif ($wasLegacyInstalled) {
    Write-Host "Installing $productName $productVersion and migrating known files from the previous installation..." -ForegroundColor Cyan
} else {
    Write-Host "Installing $productName $productVersion for the current Windows user..." -ForegroundColor Cyan
}

# Stage the new version first. Preserve unrecognized files already in the current app folder.
if (Test-Path -LiteralPath $stagingDir) {
    Remove-Item -LiteralPath $stagingDir -Recurse -Force
}
New-Item -ItemType Directory -Force -Path $stagingDir | Out-Null
if ($wasInstalled) {
    Get-ChildItem -LiteralPath $installDir -Force | ForEach-Object {
        Copy-Item -LiteralPath $_.FullName -Destination $stagingDir -Recurse -Force
    }
}
foreach ($name in $payloadItems) {
    $candidate = Join-Path $source $name
    if (Test-Path -LiteralPath $candidate) {
        Copy-Item -LiteralPath $candidate -Destination (Join-Path $stagingDir $name) -Recurse -Force
    }
}

# Replace the app folder as one operation and restore the previous folder if promotion fails.
if (Test-Path -LiteralPath $backupDir) {
    Remove-Item -LiteralPath $backupDir -Recurse -Force
}
if (Test-Path -LiteralPath $installDir) {
    Move-Item -LiteralPath $installDir -Destination $backupDir
}
try {
    Move-Item -LiteralPath $stagingDir -Destination $installDir
} catch {
    if (-not (Test-Path -LiteralPath $installDir) -and (Test-Path -LiteralPath $backupDir)) {
        Move-Item -LiteralPath $backupDir -Destination $installDir
    }
    throw
}
if (Test-Path -LiteralPath $backupDir) {
    Remove-Item -LiteralPath $backupDir -Recurse -Force
}

# Find an installed browser for a clean, app-window shortcut. A normal browser is the fallback.
$programFilesX86 = [Environment]::GetFolderPath('ProgramFilesX86')
$browserCandidates = @(
    (Join-Path $programFilesX86 'Microsoft\Edge\Application\msedge.exe'),
    (Join-Path $env:ProgramFiles 'Microsoft\Edge\Application\msedge.exe'),
    (Join-Path $env:LOCALAPPDATA 'Microsoft\Edge\Application\msedge.exe'),
    (Join-Path $programFilesX86 'Google\Chrome\Application\chrome.exe'),
    (Join-Path $env:ProgramFiles 'Google\Chrome\Application\chrome.exe'),
    (Join-Path $env:LOCALAPPDATA 'Google\Chrome\Application\chrome.exe')
)
$browser = $browserCandidates | Where-Object { $_ -and (Test-Path -LiteralPath $_ -PathType Leaf) } | Select-Object -First 1
$indexPath = Join-Path $installDir 'index.html'
$appIconPath = Join-Path $installDir 'assets\open-foto-touch.ico'
$fileUrl = ([System.Uri]::new($indexPath)).AbsoluteUri

New-Item -ItemType Directory -Force -Path $startMenuDir | Out-Null
$wsh = New-Object -ComObject WScript.Shell
function New-OpenFotoTouchShortcut([string]$Path) {
    $shortcut = $wsh.CreateShortcut($Path)
    if ($browser) {
        $shortcut.TargetPath = $browser
        $shortcut.Arguments = '--app="' + $fileUrl + '"'
        if (Test-Path -LiteralPath $appIconPath -PathType Leaf) {
            $shortcut.IconLocation = $appIconPath + ',0'
        } else {
            $shortcut.IconLocation = $browser + ',0'
        }
    } else {
        $shortcut.TargetPath = 'explorer.exe'
        $shortcut.Arguments = '"' + $fileUrl + '"'
        if (Test-Path -LiteralPath $appIconPath -PathType Leaf) {
            $shortcut.IconLocation = $appIconPath + ',0'
        }
    }
    $shortcut.WorkingDirectory = $installDir
    $shortcut.Description = 'Open Foto Touch — Fast Photo Editor. JPEG editing and Nikon NEF preview/metadata inspection.'
    $shortcut.Save()
}

New-OpenFotoTouchShortcut $startShortcutPath
$uninstaller = $wsh.CreateShortcut($uninstallShortcutPath)
$uninstaller.TargetPath = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
$uninstaller.Arguments = '-NoProfile -ExecutionPolicy Bypass -File "' + (Join-Path $installDir 'uninstall.ps1') + '"'
$uninstaller.WorkingDirectory = $installDir
$uninstaller.Description = 'Uninstall Open Foto Touch'
$uninstaller.Save()
if (-not $NoDesktopShortcut) {
    New-OpenFotoTouchShortcut $desktopShortcutPath
} elseif (Test-Path -LiteralPath $desktopShortcutPath) {
    Remove-Item -LiteralPath $desktopShortcutPath -Force
}

# Register the current per-user installation for Windows Settings.
New-Item -Path $uninstallKeyPath -Force | Out-Null
$uninstallString = '"' + (Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe') + '" -NoProfile -ExecutionPolicy Bypass -File "' + (Join-Path $installDir 'uninstall.ps1') + '"'
$registryValues = @{
    DisplayName = $productName
    DisplayVersion = $productVersion
    Publisher = 'Open Foto Touch Project'
    InstallLocation = $installDir
    UninstallString = $uninstallString
    NoModify = 1
    NoRepair = 0
    InstallDate = (Get-Date -Format 'yyyyMMdd')
}
foreach ($entry in $registryValues.GetEnumerator()) {
    if ($entry.Key -in @('NoModify', 'NoRepair')) {
        New-ItemProperty -Path $uninstallKeyPath -Name $entry.Key -Value ([int]$entry.Value) -PropertyType DWord -Force | Out-Null
    } else {
        New-ItemProperty -Path $uninstallKeyPath -Name $entry.Key -Value ([string]$entry.Value) -PropertyType String -Force | Out-Null
    }
}

# After the new installation succeeds, remove only known files from older install folders.
# Unexpected files are preserved so this migration cannot silently discard unrelated data.
$legacyManagedFiles = @('index.html', 'core.js', 'crop.js', 'export-options.js', 'image-analysis.js', 'presets.js', 'white-balance.js', 'preview-gestures.js', 'shortcuts.js', 'app.js', 'README.md', 'uninstall.ps1', 'version.txt')
foreach ($legacyDir in $legacyInstallDirsFound) {
    foreach ($name in $legacyManagedFiles) {
        $legacyFile = Join-Path $legacyDir $name
        if (Test-Path -LiteralPath $legacyFile -PathType Leaf) {
            Remove-Item -LiteralPath $legacyFile -Force
        }
    }
    if ((Get-ChildItem -LiteralPath $legacyDir -Force | Measure-Object).Count -eq 0) {
        Remove-Item -LiteralPath $legacyDir -Force
    } else {
        Write-Warning "The old product folder contains unrecognized files and was left in place: $legacyDir"
    }
}
foreach ($oldShortcut in @(
    (Join-Path $startMenuDir 'Photo Desk Editor.lnk'),
    (Join-Path $startMenuDir 'Uninstall Photo Desk Editor.lnk'),
    (Join-Path $desktopDir 'Photo Desk Editor.lnk'),
    (Join-Path $startMenuDir 'Nikon Photo Desk.lnk'),
    (Join-Path $startMenuDir 'Uninstall Nikon Photo Desk.lnk'),
    (Join-Path $desktopDir 'Nikon Photo Desk.lnk')
)) {
    if (Test-Path -LiteralPath $oldShortcut) {
        Remove-Item -LiteralPath $oldShortcut -Force
    }
}
foreach ($oldKey in $legacyUninstallKeys) {
    if (Test-Path -LiteralPath $oldKey) {
        Remove-Item -LiteralPath $oldKey -Recurse -Force
    }
}

Write-Host ''
if ($wasInstalled) {
    Write-Host "$productName was updated/repaired successfully." -ForegroundColor Green
} elseif ($wasLegacyInstalled) {
    Write-Host "$productName was installed; recognized previous installation files and shortcuts were cleaned up." -ForegroundColor Green
} else {
    Write-Host "$productName was installed successfully." -ForegroundColor Green
}
Write-Host "Application folder: $installDir"
Write-Host 'Shortcuts: Start Menu' -NoNewline
if (-not $NoDesktopShortcut) { Write-Host ' and Desktop' } else { Write-Host '' }
if ($browser) {
    Write-Host "Browser host: $browser"
} else {
    Write-Warning 'Edge/Chrome was not found. The shortcut opens the app through the Windows default browser.'
}
Write-Host 'NEF files are currently edited through their embedded JPEG preview; original RAW data and MakerNotes are not rewritten.' -ForegroundColor Yellow
