# Darklace AI Assistant

A sleek, real-time AI meeting assistant with a cyberpunk-inspired overlay UI. Type prompts or use voice input to get instant AI responses.

![Darklace Screenshot](docs/screenshot.png)

## Features

- 🎨 **Premium Cyberpunk UI** - Glassmorphism, animated gradients, typing effects
- ⌨️ **Text Input** - Type prompts and get instant AI responses
- 🎤 **Voice Input** - Click "Go Live" to use voice commands (microphone)
- 🤖 **AI Powered** - Uses Groq's Llama 3.3 for fast, intelligent responses
- 🖥️ **Overlay Mode** - Floats above other windows

## Tech Stack

- **Backend**: Python, WebSockets, SpeechRecognition
- **Frontend**: React, Framer Motion, TailwindCSS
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

### 3. Setup Frontend

```bash
cd frontend
npm install
```

### 4. Run the App

**Terminal 1 - Backend:**
```bash
# From project root, with venv activated
python server.py
```

**Terminal 2 - Frontend:**
```bash
cd frontend
npm start
```

**Terminal 3 - Electron Overlay:**
```bash
cd frontend
npx electron ../main.js
```

## Usage

### Text Input
1. Type your question in the input box
2. Press Enter
3. Watch the AI respond with a typing animation

### Voice Input
1. Click the **"🎤 Go Live"** button
2. Speak into your microphone
3. The AI will transcribe and respond

## Project Structure

```
darklace/
├── server.py          # Python WebSocket server + AI logic
├── main.js            # Electron main process
├── requirements.txt   # Python dependencies
├── .env.example       # Environment template
├── frontend/
│   ├── src/
│   │   ├── App.js     # Main React component
│   │   └── index.css  # Styling
│   └── package.json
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
