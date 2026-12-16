# Contributing to Memory Bridge

Thanks for helping. The most useful contributions are fixes for sites whose pages changed, new site support, and bug reports.

## Ground rules
These keep the project trustworthy. Pull requests that break them will be declined.
- **No network requests.** No analytics, telemetry, remote config or remote code. Everything runs locally.
- **No new permissions** without a clear reason stated in the pull request.
- **Never render stored or page text as HTML.** Use `textContent` or text nodes, not `innerHTML`, for anything a user or website can control.
- **No secrets** in the repository, and no real personal data in examples or screenshots. Use fictional sample data.
- Keep it dependency-free and buildless if possible. The extension is plain JavaScript loaded directly by the browser.

## Run it locally
1. Open `chrome://extensions`, enable **Developer mode**, click **Load unpacked**, choose `extension/`.
2. After each change, click the reload icon on the extension, then refresh any chat tab. Tabs opened before a reload keep running the old script.
3. Check syntax before committing:

```bash
cd extension && for f in storage.js content.js background.js popup.js; do node --check $f && echo "ok $f"; done
```

## Project map
- `extension/storage.js`: memory and folder storage, category guessing, building the text block that gets inserted. Shared by the popup and the page script.
- `extension/content.js`: runs on chat sites. The site table, the on-page button and menu, the picker, saving, importing, and auto-capture.
- `extension/popup.html`, `extension/popup.js`: the toolbar popup (Memories, Folders, Import, Settings).
- `extension/background.js`: the right-click menu and opening the full-page manager.
- `store/`: Web Store material. Not part of the extension.

## Fixing or adding a site
Site support lives in the `ADAPTERS` table at the top of `extension/content.js`, keyed by hostname:
- `input`: selectors for the chat box, tried in order. Saving and inserting also use the box you last clicked into, so this is mainly a fallback.
- `userMsg`: a selector for the messages the user sent, used only by auto-capture. Use `null` if unknown.

To find selectors, right-click the chat box on the site, choose **Inspect**, and look for a stable attribute such as an `id`, `data-testid` or role rather than a generated class name. Then:
1. Add the site's address to `matches` in `extension/manifest.json`.
2. Add the hostname to `ADAPTERS`.
3. Test on the real site: save typed text, insert all, the picker, and (if you set `userMsg`) auto-capture.
4. Say in the pull request which site you tested and the date, because sites change often.

Only add a site's address to the manifest once you have tested it.

## Pull requests
- Keep each pull request focused on one change.
- Describe what you tested and how. Screenshots help for visual changes (fictional data only).
- Update `extension/README.md` if behavior changes.

## Reporting bugs
Please include the browser and version, the site, what you did, what you expected, and any red error shown on the extension's card at `chrome://extensions`. Do not paste your actual memories or any private text.

## Security issues
Please report a security or privacy problem privately to the maintainer rather than in a public issue. [Add a contact method before publishing.]
