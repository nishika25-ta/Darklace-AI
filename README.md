# Darklace AI Assistant

A real-time AI meeting assistant. It hears the question and answers in two sentences, in a chat
window that floats above your other windows. Type a prompt, or let live mode listen through your
microphone.

![Darklace chat: a typed prompt with a code answer, and a question heard in live mode](docs/screenshot.png)

## Features

- **Chat interface:** replies stream in with markdown and code blocks, with Copy and Retry.
- **Live mode:** listens through your microphone and shows each question it heard, then the answer.
- **Conversation history:** start a new chat any time; recent chats are saved on your device.
- **Short answers:** two sentences at most, so you can read them during a meeting.
- **Overlay:** the window sits on the right of the screen and stays on top of other windows.
- **Fast:** Llama 3.3 70B on Groq.
- **Reconnects by itself** when the server restarts.

## Tech stack

- **Backend:** Python, WebSockets, SpeechRecognition, Groq API
- **Frontend:** HTML, CSS and JavaScript, no build step
- **Desktop:** Electron

## Requirements

- Python 3.11+
- Node.js 18+
- A Groq API key ([free at console.groq.com](https://console.groq.com))
- A microphone for live mode

## Quick start

### 1. Clone and install

```bash
git clone https://github.com/nishika25-ta/Darklace-AI.git
cd Darklace-AI

python -m venv .venv
.\.venv\Scripts\activate       # Windows
source .venv/bin/activate      # macOS / Linux

pip install -r requirements.txt
npm install
```

### 2. Add your API key

Copy `.env.example` to `.env` and put your key in it:

```
GROQ_API_KEY=your_groq_api_key_here
```

### 3. Run

```bash
# Terminal 1: the server (ws://localhost:8000)
python server.py

# Terminal 2: the overlay window
npm start
```

To use the chat in a browser instead, run `npm run web` and open http://localhost:3000.

## Usage

**Typing**
1. Type your question in the message box and press Enter.
2. The answer streams in. Use **Copy** or **Retry** under it.

**Live mode**
1. Press the microphone button in the message box. It turns to **Listening**.
2. Speak, or let the meeting play.
3. Each question appears as **Heard**, followed by the answer. Press the button again to stop.

## Project structure

```
Darklace-AI/
├── server.py              # WebSocket server: Groq answers and live speech recognition
├── main.js                # Electron window (always on top, loads frontend/index.html)
├── package.json           # npm start (overlay) and npm run web (browser)
├── requirements.txt       # Python packages
├── .env.example           # Template for your API key
├── frontend/
│   ├── index.html         # Chat layout
│   ├── styles.css         # Dark and light themes
│   ├── app.js             # Conversations, streaming, live mode, reconnecting
│   ├── markdown.js        # Safe markdown for replies
│   └── logo-mark.svg
├── list_audio_devices.py  # Lists your microphones (see Troubleshooting)
├── backend.py             # Earlier version that used Deepgram for speech; not used by the app
└── docs/screenshot.png
```

## Configuration

| Variable | Description | Required |
|---|---|---|
| `GROQ_API_KEY` | Your Groq API key | Yes |

## Troubleshooting

**"Server offline, retrying"**
- Start `python server.py`. The window reconnects by itself once it is running.

**Live mode does not hear anything**
- Live mode uses your default microphone. Run `python list_audio_devices.py` to see your
  microphones, then set the one you want as the default input in your system sound settings.
- Check that the app may use the microphone, and that no other app is holding it.

**No answers**
- Check that `GROQ_API_KEY` in `.env` is valid.
- Look at the server terminal for errors.

## Contributing

Pull requests are welcome. Please open an issue first to discuss bigger changes.

## License

MIT. See [LICENSE](LICENSE).

---

Built by [Valentine Agam](https://www.valeport.space).
