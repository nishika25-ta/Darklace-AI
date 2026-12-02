# Darklace AI Assistant

A real-time AI meeting assistant. It hears the question and answers in two sentences, in a chat window that floats above your other windows. Type a prompt or let live mode listen through your microphone.

![Darklace Screenshot](docs/screenshot.png)

## Features

- **Chat interface** - Replies stream in with markdown and code blocks, with Copy and Retry
- **Live mode** - Listens through your microphone and shows each question it heard
- **Conversation history** - New chat, and recent chats saved on your device
- **Short answers** - Two sentences, so you can read them during a meeting
- **Overlay** - The window stays on top of other windows
- **Fast** - Groq's Llama 3.3

## Tech Stack

- **Backend**: Python, WebSockets, SpeechRecognition
- **Frontend**: HTML, CSS and JavaScript chat interface (no build step), conversations saved locally
- **Desktop**: Electron
- **AI**: Groq API (Llama 3.3)

## Prerequisites

- Python 3.11+
- Node.js 18+
- Groq API Key ([Get one free](https://console.groq.com))

## Quick Start

### 1. Clone & Setup

```bash
git clone https://github.com/yourusername/darklace.git
cd darklace

# Create Python virtual environment
python -m venv .venv

# Activate it
# Windows:
.\.venv\Scripts\activate
# Mac/Linux:
source .venv/bin/activate

# Install Python dependencies
pip install -r requirements.txt
```

### 2. Configure Environment

```bash
# Copy example env file
cp .env.example .env

# Edit .env and add your API key
GROQ_API_KEY=your_groq_api_key_here
```

### 3. Install Electron

```bash
# From project root
npm install
```

### 4. Run the App

**Terminal 1 - Backend:**
```bash
# From project root, with venv activated
python server.py
```

**Terminal 2 - Overlay window:**
```bash
npm start
```

Or open the chat in a browser instead of the overlay with `npm run web`, then visit http://localhost:3000.

## Usage

### Text Input
1. Type your question in the message box
2. Press Enter
3. The answer streams in; use **Copy** or **Retry** under it

### Voice Input
1. Press the microphone button in the message box (it turns to **Listening**)
2. Speak, or let the meeting play
3. Each question appears as **Heard**, followed by the answer. Press the button again to stop

## Project Structure

```
darklace/
├── server.py          # Python WebSocket server + AI logic
├── main.js            # Electron main process (loads frontend/index.html)
├── package.json       # npm start (overlay) and npm run web (browser)
├── requirements.txt   # Python dependencies
├── .env.example       # Environment template
├── frontend/
│   ├── index.html     # Chat layout
│   ├── styles.css     # Light and dark themes
│   ├── app.js         # Conversations, streaming, live mode
│   ├── markdown.js    # Safe markdown for replies
│   └── logo-mark.svg
└── README.md
```

## Configuration

### Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `GROQ_API_KEY` | Your Groq API key | Yes |

## Troubleshooting

### "Disconnected" Status
- Ensure `server.py` is running
- Restart the Electron app

### Voice Not Working
- Check microphone permissions
- Ensure no other app is using the microphone

### AI Not Responding
- Verify your `GROQ_API_KEY` is valid
- Check the server terminal for errors

## Contributing

Pull requests welcome! Please open an issue first to discuss changes.

## License

MIT License - See [LICENSE](LICENSE) for details.

---

Built with ❤️ by [Your Name]
