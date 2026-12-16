# Memory Bridge

One private memory for all your AI chats. Save facts, preferences and project notes once, then insert exactly what you need into ChatGPT, Claude, Gemini, Perplexity and other chat sites. No account, no server, nothing leaves your device.

Free and open source (MIT). A Chrome / Edge / Brave extension (Manifest V3).

## Features
- Save memories by hand, from a chat box, from a text selection, or by importing text.
- Folders, including folders inside folders, for projects such as "Work / Client X".
- A picker to insert chosen memories, or a whole folder, in one click.
- Optional auto-capture of facts from messages you send (off by default).
- JSON export and import, light and dark themes.

## Install from source
1. Download or clone this repository.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and choose the `extension/` folder.
4. Open a supported chat site. A **Memory** button appears at the bottom right.

More detail on usage, categories, importing and where data is stored: [extension/README.md](extension/README.md).

## Privacy
Memories are stored in your browser's local extension storage. The extension makes no network requests, has no analytics and loads no remote code. Anything you insert goes into a chat site, and that site's privacy policy then applies. See [store/PRIVACY_POLICY.md](store/PRIVACY_POLICY.md).

## Repository layout
| Path | What it is |
| --- | --- |
| `extension/` | The extension itself (this is what gets loaded or zipped) |
| `store/` | Chrome Web Store listing text, privacy policy, checklist, icon generator |
| `test/` | A small test page used during development |

## Contributing
Contributions are welcome, especially fixes when a chat site changes its page. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Not affiliated
Memory Bridge is an independent project and is not affiliated with, endorsed by or sponsored by OpenAI, Anthropic, Google, Perplexity, Microsoft, DeepSeek, Z.ai or Alibaba. Names are used only to say which sites it works with.

## License
[MIT](LICENSE)
