# A2SWE Microsoft platform icons

The master uses filled OCR A Regular glyphs with A2 above SWE. The charcoal terminal title bar carries the blue >_> prompt. Open `masters/a2swe-terminal.svg` to edit the scalable artwork.

## Pick an asset

| Destination | Folder or file | Integration |
| --- | --- | --- |
| Win32, WPF executable, shortcut | `windows/win32/A2SWE.ico` | Set the application or shortcut icon to the multi-resolution ICO. |
| WinUI, UWP, packaged WPF | `windows/msix/` | Copy the Assets folder and merge VisualElements.fragment.xml with your existing package manifest. |
| Windows Store and Terminal | `windows/store/` and `windows/terminal/` | Use the listing variant specified in the Windows profile or merge the Terminal profile icon property. |
| Teams, Microsoft 365, Copilot | `microsoft365/teams-copilot/` | Include the PNGs in the app package and merge the icons fragment. The optional color32x32 property requires a supporting manifest version. |
| Office and Outlook add-ins | `microsoft365/office-addins/` | Use the host-specific identity, ribbon and Outlook mobile assets. Replace the example hostname with your production HTTPS asset location. |
| Microsoft Edge | `edge/pwa/` and `edge/extension/` | Merge the PWA or extension icon fields into the matching manifest. Relative paths assume the supplied folder layout. |
| Power Platform and Copilot Studio | `power-platform/` | Select the app, table, connector, visual or agent avatar in profiles/power-platform.json. |
| Microsoft Entra | `identity/entra/` | Use tenant-logo for My Apps. Use the transparent gallery pair for a gallery submission. |
| Microsoft Marketplace SaaS | `marketplace/saas/` | Use the 300 px large logo and the 90 and 48 px listing variants. |
| VS Code, Visual Studio, Azure DevOps | `developer/` | Each product has its own extension assets and icon-field examples. |
| NuGet, .NET MAUI on Windows, WinGet | `developer/` | Use the NuGet PNG, Windows MAUI vector source, or the release PNG and digest for WinGet. Replace its example URL after hosting. |
| General-purpose PNG | `masters/png/` | Pick the actual display size, including 80 px. The 1024 px master is one directory up. |

## Artwork and profiles

- `profiles/reference-filled.json` and `profiles/reference-outline-bitdot.json` record source dimensions, measured colors, frame and row bounds, prompt geometry and SHA-256 input hashes.
- `profiles/brand.json` records the production palette, font source, layout and exact small-pixel patterns. OCR A outlines are optically widened and weighted per row in the master. The 16–24 px shell icons use hand-hinted lettering. At 25–63 px the compact mark gains space by dropping the title bar. At 64 px and above the complete terminal window returns.
- `masters/a2swe-terminal-bitdot.svg` places a subdued dot grid behind the filled type. The main terminal master has a plain dark face.
- The remaining profiles record host-specific export rules, integration notes and primary source URLs. `asset-index.json` identifies every image by path, dimensions and SHA-256.
- SVG masters are self-contained and use editable paths. Source glyph contours and the original font notice are under `sources/`.

## Verification

Every PNG and ICO frame was decoded. All SVGs, JSON and supplied XML fragments were parsed. Platform-specific checks cover MSIX asset sizes and names, Teams safe area, PWA circular masking and Power Platform size limits. The files are artwork and icon-field examples. App installation, runtime behavior and Microsoft marketplace certification require the consuming application.
