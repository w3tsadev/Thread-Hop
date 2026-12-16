# Thread Hop

One local memory for all your free AI chats. Save facts once, insert them into any supported site with one click.

Supported: ChatGPT, Claude, Gemini, Perplexity, Copilot, plus DeepSeek (chat.deepseek.com), Z.ai (chat.z.ai) and Qwen (chat.qwen.ai). The last three use generic selectors that I could not verify: Save and Insert depend on the box you last clicked into, and auto-capture is off there.

## Categories and the AIs' own memory
- Each memory has a category: **Personal, Preferences, Engineering, Projects & apps, Other**. It is guessed from the wording (keyword matching) and you can change it in the popup. Insert groups the block by category.
- You can create your own folders under **Manage categories (folders)**, including folders inside folders (for example "Work / Client X"). Filtering by a folder includes its sub-folders. Insert labels each group with its full path. Deleting a folder moves its memories and sub-folders up one level. Use ✎ next to a folder to rename it or move it under a different parent (a folder can't be moved inside itself or its own sub-folders). "Other" can't be renamed, moved or deleted.
- This extension does **not** read or write ChatGPT's or Claude's built-in memory. Neither offers an API for that, and scraping their settings pages would be fragile. Both memories can exist side by side.
- To bring existing memories over, use any of these:
  - **Select and import:** open the other AI's memory page, select the memory text with your mouse, then click 🧠 Memory → *Import selected text as memories* (or open the popup → *Import from text* → *Import selection from current tab*). One memory per selected line. It does not read the page by itself, only what you select, so it doesn't depend on the site's layout. Selections over 100 lines are refused.
  - **Paste:** copy the text and paste it into *Import from text* in the popup.
  - **Ask the AI:** in a chat, ask "List everything you remember about me, one fact per line", then select its reply and import it. Check the result, because the AI may paraphrase or get things wrong.
- Imported items are filed by keyword guess. Review and re-file them in the popup.
- Data-handling warning: anything you insert is sent to that site. Chinese services such as DeepSeek, Z.ai and Qwen operate under their own privacy terms, and DeepSeek's policy says data is stored in China. Read each service's policy and don't insert anything sensitive there.

## Install (dev mode)

### Chrome / Edge / Brave
1. Open `chrome://extensions`, turn on **Developer mode**.
2. Click **Load unpacked** and select the `extension/` folder.
3. Open a supported chat site. A **🧠 Memory** button appears at the bottom right.

### Firefox
1. Open `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on…** and select `extension-firefox/manifest.json`.
3. Open a supported chat site. A **🧠 Memory** button appears at the bottom right.

## Use
- **Add memories:** click the toolbar icon, type a fact, press *Add memory*. Pin important ones (★) so they insert first.
- **Insert everything:** on any chat site, click 🧠 Memory → *Insert all*. A context block is placed at the start of your chat box.
- **Insert only some:** 🧠 Memory → *Choose memories to insert…* opens a picker. Tick individual memories, or tick a folder to select everything in it and its sub-folders, then press *Insert selected*. Use the search box to filter.
- **Project memory:** create a top-level folder named after the project (for example "Thread Hop") in the popup under *Manage categories (folders)*, and file the project's memories in it. Tick that folder in the picker to insert the whole project.
- **Save into a folder:** the dropdown under *Save typed text as memory* chooses the folder. Leave it on "auto folder" to let the extension guess.
- **Save typed text:** type in the chat box, then 🧠 Memory → *Save typed text as memory*.
- **Right-click** any selected text on any page → *Save selection to Thread Hop*.
- **Auto-capture:** messages you send that look like personal facts ("I'm a ...", "I prefer ...", "remember that ...") are saved automatically. Turn this off in the popup. Existing chat history is never bulk-imported.
- **Export / Import** JSON to back up or move between browsers.

## Auto-capture: what it is and how it works
Auto-capture saves facts about you without you clicking anything.
- While a chat page is open, the extension re-reads the messages **you sent** every few seconds.
- A sentence is saved when it matches a simple pattern such as: "remember that…", "my name is…", "I'm a…", "I work at/as/in…", "I prefer/like/love/hate/use…", "I live in…", "always…", "never…".
- At most 3 facts per message are saved, duplicates are skipped, and a "Remembered: …" toast appears. Saved items are marked **auto** in the popup.
- It is regex matching, not AI. It misses facts and sometimes saves noise (for example "I'm tired today"). Delete unwanted items with ✕.
- It only reads messages sent while the page is open. Existing chat history is never imported.
- It reads only your own messages, never the AI's replies, and only on ChatGPT, Claude and Gemini.
- It is **off by default**. Turn it on or off with the **Auto-capture** switch under Settings in the popup.

## Privacy and where your data is stored
Everything is stored locally in your browser profile (`storage.local`). The extension makes no network requests and has no server. Do not store passwords, API keys, or other secrets as memories, because the text is inserted into third-party chat sites when you use **Insert memory**.

**On disk (macOS).** Chrome keeps it in a LevelDB folder, one per extension ID (find the ID on `chrome://extensions`):
- Chrome: `~/Library/Application Support/Google/Chrome/<Profile>/Local Extension Settings/<extension-id>/` (`<Profile>` is usually `Default`)
- Edge: `~/Library/Application Support/Microsoft Edge/<Profile>/Local Extension Settings/<extension-id>/`
- Brave: `~/Library/Application Support/BraveSoftware/Brave-Browser/<Profile>/Local Extension Settings/<extension-id>/`

These are database files, not readable text. Use **Export** in the popup to get a readable JSON copy.

**Deleting your data**
- One item: ✕ in the popup. Everything: **Delete all** in the popup (asks you to click twice). This removes the list from extension storage, but the browser may keep stale bytes in its database files until its own cleanup.
- For a complete wipe, remove the extension (at `chrome://extensions` or `about:debugging`), which deletes its whole storage folder.
- Don't delete the folder by hand while the browser is open. Use the options above.
- Exported JSON files are your own copies. Delete them separately.
- Anything you already inserted into a chat is held by that site under its own retention rules. Deleting it here doesn't remove it there.

## Known limits
- Site selectors live in the `ADAPTERS` table at the top of `content.js`. Sites change their HTML often, so inserting or auto-capture may break until that table is updated.
- Auto-capture is regex-based, so it will miss some facts and occasionally save noise. Review the list in the popup.
- Memory is a flat list inserted as text. There is no semantic search yet, and the block is capped at 1500 characters (`maxChars` setting).
- Not synced across devices (use Export / Import).

## Ideas for next steps
Relevance ranking (keyword or local embeddings) so only related memories are inserted, per-project memory groups, optional encrypted sync.
