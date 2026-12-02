"""
Darklace Server v3 - Simplified Audio Approach
Uses speech_recognition library for more reliable audio capture
"""
import asyncio
import websockets
import json
import os
import threading
import speech_recognition as sr
from dotenv import load_dotenv
from groq import Groq

load_dotenv()
PORT = 8000
GROQ_API_KEY = os.getenv("GROQ_API_KEY")

if not GROQ_API_KEY:
    print("❌ ERROR: Missing GROQ_API_KEY in .env")
    exit(1)

groq_client = Groq(api_key=GROQ_API_KEY)

SYSTEM_PROMPT = """
You are a high-end, real-time executive assistant. 
Your goal is to provide brief, high-impact answers to interview questions or meeting topics.
Style: Casual, confident, concise (max 2 sentences), and extremely smart. 
Do not be robotic. Act like a genius friend whispering the answer.
"""

MODEL = "llama-3.3-70b-versatile"
MAX_HISTORY = 20  # past messages sent to the model with each turn
MAX_MESSAGE_CHARS = 8000


def clean_history(raw):
    """Keep only well-formed user/assistant turns from a client-supplied history."""
    if not isinstance(raw, list):
        return []
    turns = []
    for item in raw[-MAX_HISTORY:]:
        if not isinstance(item, dict):
            continue
        role, content = item.get("role"), item.get("content")
        if role in ("user", "assistant") and isinstance(content, str) and content.strip():
            turns.append({"role": role, "content": content[:MAX_MESSAGE_CHARS]})
    return turns


class DarklaceServer:
    def __init__(self):
        self.frontend_ws = None
        self.is_listening = False
        self.recognizer = sr.Recognizer()
        self.listen_thread = None
        self.loop = None
        self.history = []  # the open conversation, used for voice turns

    async def broadcast(self, msg_type, content):
        if self.frontend_ws:
            try:
                await self.frontend_ws.send(json.dumps({"type": msg_type, "content": content}))
            except:
                pass

    def broadcast_sync(self, msg_type, content):
        """Thread-safe broadcast"""
        if self.loop and self.frontend_ws:
            asyncio.run_coroutine_threadsafe(
                self.broadcast(msg_type, content), 
                self.loop
            )

    async def get_groq_response(self, text, history=None):
        """Stream a reply to `text`, then send `done` (or `error`) so the client can close the turn."""
        past = self.history if history is None else history
        reply = []
        try:
            chat = groq_client.chat.completions.create(
                messages=[{"role": "system", "content": SYSTEM_PROMPT}, *past[-MAX_HISTORY:], {"role": "user", "content": text}],
                model=MODEL,
                stream=True,
            )
            for chunk in chat:
                token = chunk.choices[0].delta.content
                if token:
                    reply.append(token)
                    await self.broadcast("token", token)
            self.history = [*past, {"role": "user", "content": text}, {"role": "assistant", "content": "".join(reply)}][-MAX_HISTORY:]
            await self.broadcast("done", "")
        except Exception as e:
            print(f"❌ Groq Error: {e}")
            await self.broadcast("error", f"The model did not answer: {e}")
        finally:
            await self.broadcast("status", "listening" if self.is_listening else "ready")

    def listen_loop(self):
        """Background thread for audio listening"""
        print("🎤 Audio listener started")
        
        # Select microphone
        with sr.Microphone() as source:
            print(f"📍 Using: {source}")
            self.recognizer.adjust_for_ambient_noise(source, duration=1)
            
            while self.is_listening:
                try:
                    print("👂 Listening...")
                    self.broadcast_sync("status", "listening")
                    
                    # Listen for speech (timeout after 5s of silence, phrase limit 15s)
                    audio = self.recognizer.listen(source, timeout=5, phrase_time_limit=15)
                    
                    print("🔄 Processing...")
                    self.broadcast_sync("status", "processing")
                    
                    # Use Google's FREE Speech Recognition (no API key needed!)
                    text = self.recognizer.recognize_google(audio)
                    
                    if text:
                        print(f"📝 Heard: {text}")
                        self.broadcast_sync("transcript", text)
                        # Send to Groq
                        if self.loop:
                            asyncio.run_coroutine_threadsafe(
                                self.get_groq_response(text), 
                                self.loop
                            )
                            
                except sr.WaitTimeoutError:
                    # No speech detected, continue listening
                    pass
                except sr.UnknownValueError:
                    # Could not understand audio
                    print("❓ Could not understand audio")
                except Exception as e:
                    print(f"⚠️ Listen error: {e}")
                    
        print("🔇 Audio listener stopped")

    def start_listening(self):
        if not self.is_listening:
            self.is_listening = True
            self.listen_thread = threading.Thread(target=self.listen_loop, daemon=True)
            self.listen_thread.start()

    def stop_listening(self):
        self.is_listening = False

    async def handle_client(self, websocket):
        print("👤 Frontend Connected")
        self.frontend_ws = websocket
        self.loop = asyncio.get_event_loop()
        
        try:
            async for message in websocket:
                try:
                    data = json.loads(message)
                    msg_type = data.get("type")
                    
                    if msg_type == "prompt":
                        prompt = data.get("content")
                        if not isinstance(prompt, str) or not prompt.strip():
                            await self.broadcast("error", "Empty prompt.")
                            continue
                        prompt = prompt.strip()[:MAX_MESSAGE_CHARS]
                        print(f"⌨️ Prompt: {prompt}")
                        await self.broadcast("status", "processing")
                        await self.get_groq_response(prompt, clean_history(data.get("history")))

                    elif msg_type == "context":
                        # the client switched or cleared conversations; voice turns continue this one
                        self.history = clean_history(data.get("history"))
                        
                    elif msg_type == "start_listening":
                        print("🎤 Live Mode: ON")
                        self.start_listening()
                        
                    elif msg_type == "stop_listening":
                        print("🔇 Live Mode: OFF")
                        self.stop_listening()
                        await self.broadcast("status", "ready")
                        
                except json.JSONDecodeError:
                    pass
        except Exception as e:
            print(f"❌ Error: {e}")
        finally:
            self.stop_listening()
            print("👋 Frontend Disconnected")
            self.frontend_ws = None

    async def run(self):
        print("="*40)
        print("   DARKLACE SERVER v3.0")
        print("   Using Google Speech Recognition")
        print("="*40)
        
        async with websockets.serve(self.handle_client, "localhost", PORT):
            print(f"🌐 Server running on port {PORT}")
            print("💡 Tip: Click 'Go Live' to start listening!")
            await asyncio.Future()  # Run forever

if __name__ == "__main__":
    server = DarklaceServer()
    try:
        asyncio.run(server.run())
    except KeyboardInterrupt:
        print("\n🛑 Stopping...")
