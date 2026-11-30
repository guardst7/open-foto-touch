$ErrorActionPreference = 'Stop'
$productName = 'Open Foto Touch'
$installDir = Join-Path $env:LOCALAPPDATA 'Programs\Open Foto Touch'
$startMenuDir = Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs'
$desktopDir = [Environment]::GetFolderPath('Desktop')
$uninstallKeyPath = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\OpenFotoTouch'
$pathsToRemove = @(
    (Join-Path $startMenuDir 'Open Foto Touch.lnk'),
    (Join-Path $startMenuDir 'Uninstall Open Foto Touch.lnk'),
    (Join-Path $desktopDir 'Open Foto Touch.lnk')
)
foreach ($path in $pathsToRemove) {
    if (Test-Path -LiteralPath $path) {
        Remove-Item -LiteralPath $path -Force
    }
}
if (Test-Path -LiteralPath $uninstallKeyPath) {
    Remove-Item -LiteralPath $uninstallKeyPath -Recurse -Force
}
if (Test-Path -LiteralPath $installDir) {
    Remove-Item -LiteralPath $installDir -Recurse -Force
}
Write-Host "$productName has been uninstalled." -ForegroundColor Green
Write-Host 'Your original photos and separately saved recipe files were not touched.'
