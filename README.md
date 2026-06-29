<div align="center">
  <img src="icons/logo_readme.png" alt="Kosh Logo" width="200"/>

  # Kosh (कोश)
  **The Ultimate Second Brain & Knowledge Vault**
</div>

---

## 🧠 What is Kosh?

**Kosh** is a powerful, agent-native capture and knowledge management system. Designed to bridge the gap between human memory and actionable data, Kosh serves as your central orchestrator—capturing, linking, and contextualizing information across your digital life. 

Whether you are saving web snippets, organizing research nodes, or building a personal knowledge graph, Kosh provides a secure, absolute, and elegantly minimal vault for your mind.

### Core Concepts
Kosh is built upon five foundational pillars:
- **Mind (Intellect):** A structured approach to organizing scattered thoughts.
- **Human (Personal):** Designed for human intuition, not just machine storage.
- **Knowledge (Network):** Connecting fragmented data points into a cohesive graph.
- **Storage (Vault):** A highly secure, minimalist repository for your digital life.
- **Context (Orchestration):** Capturing not just *what* you save, but *why* and *how* it connects to everything else.

---

## ✨ Features

- **Omnipresent Capture:** Seamlessly save content via the companion Chrome Extension (`Ctrl+Shift+S`).
- **Contextual Awareness:** Automatically captures the surrounding context (URLs, timestamps, associated metadata) of your saved items.
- **Advanced Platform Adapters:** Includes highly resilient, SPA-aware content extractors that programmatically scrape hidden JSON-LD schema metadata and gracefully fallback to visual DOM scraping for dynamic platforms like **LinkedIn** and **Instagram**.
- **Cloud Synchronization:** Securely backup, push, pull, and merge your saved links across devices using the hidden `drive.appdata` scope via the integrated **Google Drive REST API** engine.
- **Agent-Ready:** Designed from the ground up to be queryable and manageable by AI agents.

---

## 🚀 Getting Started

### Chrome Extension Setup

Since Kosh is built on a modern React + Vite architecture, you'll need to run the build process first:

1. Open your terminal and navigate to the extension directory:
   ```bash
   cd kosh/extension
   npm install
   npm run dev
   ```
2. Open Chrome and navigate to `chrome://extensions/`.
3. Enable **Developer mode** in the top right corner.
4. Click **Load unpacked**.
5. Select the newly generated **`kosh/extension/dist/`** directory.
6. Pin the **Kosh** extension to your toolbar! (Vite will automatically update the extension as code changes are made).

### Usage
- Use the quick-save shortcut (`Ctrl+Shift+S`) or click the extension icon to instantly capture the current page into your Kosh vault.
- Navigate to the Dashboard to explore and orchestrate your knowledge graph.

---

## 🛠️ Architecture
*(To be detailed in future iterations as the desktop/mobile apps and agent harness are built out.)*

- **Browser Extension:** Built with a modern **React + Vite** build system for a lightning-fast, component-driven UI.
- **Local Vault:** Secure storage of your knowledge graph via `chrome.storage.local`.
- **Cloud Sync Engine:** A custom OAuth2 integration with Google Drive to ensure your vault is backed up and synced without cluttering your primary Drive interface.
- **Agent Harness:** The orchestration layer that acts upon your data.

---

## 🎨 Design Philosophy
The visual identity of Kosh embodies its purpose. Our logo and interface utilize flat, minimal vectors with a palette representing intellect and structure: Deep Azure Blue (Mind), Warm Amber (Knowledge), and Sage Green (Context).

---

<div align="center">
  <i>Your mind is for having ideas, not holding them. Let Kosh hold them for you.</i>
</div>
