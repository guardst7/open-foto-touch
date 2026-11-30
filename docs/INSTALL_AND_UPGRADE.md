# Install, update and uninstall — Open Foto Touch 0.3.0

## Requirements

- Windows 10 or Windows 11.
- Windows PowerShell (included with Windows).
- Microsoft Edge or Google Chrome recommended. The app itself is local HTML/CSS/JavaScript and has no network requirement.
- No administrator elevation should be required; installation is per-user.

## First install

1. Extract `Open_Foto_Touch_0.3.0_Windows_Installer.zip`.
2. Open the extracted `Open Foto Touch Setup 0.3.0` folder.
3. Double-click `install.cmd`.
4. Confirm the PowerShell output ends with “Open Foto Touch was installed successfully.”
5. Launch from the Start Menu or Desktop shortcut.

## Update or repair

Run the same `install.cmd` again. It detects `%LOCALAPPDATA%\Programs\Open Foto Touch`, stages the current files, promotes the staged folder, and attempts to restore the previous folder if promotion fails. Existing unrecognized files in the current installation are copied into staging before replacement.

## Migration from earlier product names

After the new installation succeeds, the installer recognizes and cleans known managed files and shortcuts from:

- `%LOCALAPPDATA%\Programs\Photo Desk Editor` (0.2.0)
- `%LOCALAPPDATA%\Programs\Nikon Photo Desk` (0.1.0)

Unexpected files in either legacy folder are preserved, and a warning is printed if the folder cannot be removed completely. The installer also removes known old Start Menu/Desktop shortcuts and old uninstall registry entries after the new installation is registered.

## Uninstall

- Start Menu > **Uninstall Open Foto Touch**, or
- run `uninstall.cmd` from the extracted setup folder, or
- use Windows Settings > Apps if the per-user uninstall registration appears.

The uninstaller removes only the current Open Foto Touch app folder, shortcuts and uninstall registry entry. It does not search for or delete photos, JPEG exports or `.rpd.json` recipes saved elsewhere.

## Installation locations

- Program: `%LOCALAPPDATA%\Programs\Open Foto Touch`
- Start Menu: `%APPDATA%\Microsoft\Windows\Start Menu\Programs`
- Uninstall registry: `HKCU\Software\Microsoft\Windows\CurrentVersion\Uninstall\OpenFotoTouch`

## Recovery notes

If an update is interrupted before the staging folder is promoted, the installer attempts to restore the previous app folder. If an unexpected error occurs, close the app, rerun `install.cmd`, and inspect the PowerShell error text. Do not manually delete a legacy folder containing unrecognized files until you have checked its contents.

## Verification boundary

The Windows PowerShell/shortcut flow was not executed in this build environment. Test first install, update from 0.2.0, migration from 0.1.0, repair, uninstall and reinstall on a non-critical Windows 10/11 account before calling setup production-ready.
