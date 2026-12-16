# Pre-submission checklist

Confirm each item against Google's current Chrome Web Store documentation; requirements change.

## Before uploading
- [ ] Load `extension/` unpacked and test every supported site you will list. Remove untested sites from `manifest.json` and from the listing (DeepSeek, Qwen and Z.ai selectors were never verified except Z.ai, which you tested).
- [ ] Test: add, pin, delete, folders (create, nest, rename, move, delete), picker, save typed text, import selection, export and import JSON, Delete all, dark mode.
- [ ] Confirm auto-capture is off on a fresh install.
- [ ] Take 3 to 5 screenshots (1280x800) using fictional sample memories only.
- [ ] Host `PRIVACY_POLICY.md` as a public web page (for example GitHub Pages) and fill in the contact line.
- [ ] Check your employer's side-project and IP policy before publishing the code, and fill in the copyright line in `LICENSE`.

## Package
- Upload `store/memory-bridge-1.0.0.zip`. It has `manifest.json` at the zip root and excludes README and `.DS_Store`.
- Rebuild after any change (run from the `extension/` folder):

```bash
zip -r ../store/memory-bridge-1.0.0.zip . -x "*.DS_Store" -x "README.md"
```

- Raise `version` in `manifest.json` for every update you upload.

## Dashboard
- [ ] Register the developer account (one-time fee) with 2-step verification on.
- [ ] Paste listing text from `LISTING.md`; set category Productivity.
- [ ] Fill the privacy tab: single purpose, permission justifications, data usage answers, privacy policy URL.
- [ ] Submit for review, then watch for reviewer questions by email.

## After launch
- Sites change their pages often. Re-test each supported site regularly and ship fixes in the `ADAPTERS` table in `content.js`.
