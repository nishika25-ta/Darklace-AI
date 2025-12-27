
import asyncio
import pyaudio
import websockets
import json
import os
from dotenv import load_dotenv
from deepgram import DeepgramClient, LiveTranscriptionEvents, LiveOptions
from groq import Groq

load_dotenv()

DEEPGRAM_API_KEY = os.getenv("DEEPGRAM_API_KEY")
GROQ_API_KEY = os.getenv("GROQ_API_KEY")

if not DEEPGRAM_API_KEY or not GROQ_API_KEY:
    raise ValueError("Missing API keys!")

PORT = 8000

deepgram = DeepgramClient(DEEPGRAM_API_KEY)
groq_client = Groq(api_key=GROQ_API_KEY)

SYSTEM_PROMPT = """
You are a high-end, real-time executive assistant. 
Your goal is to provide brief, high-impact answers to interview questions or meeting topics.
Style: Casual, confident, concise (max 2 sentences), and extremely smart. 
Do not be robotic. Act like a genius friend whispering the answer.
"""

class MeetingAssistant:
    def __init__(self):
        self.transcript_buffer = ""
        self.frontend_socket = None

    async def get_groq_response(self, text):
        """Streams answer from Groq"""
        chat_completion = groq_client.chat.completions.create(
            messages=[
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": text}
            ],
            model="llama-3.1-70b-versatile",
            stream=True,
        )

        full_response = ""
        for chunk in chat_completion:
            if chunk.choices[0].delta.content:
                content = chunk.choices[0].delta.content
                full_response += content
                if self.frontend_socket:
                    await self.frontend_socket.send(json.dumps({"type": "token", "content": content}))
        
        return full_response

    async def on_transcript(self, result, **kwargs):
        """Callback when Deepgram hears speech"""
        try:
            sentence = result.channel.alternatives[0].transcript
            if len(sentence) == 0:
                return

            if result.is_final:
                print(f"Human said: {sentence}")
                if self.frontend_socket:
                    await self.frontend_socket.send(json.dumps({"type": "status", "content": "processing"}))
                
                await self.get_groq_response(sentence)
        except Exception as e:
            print(f"Transcript error: {e}")

    async def start_audio_stream(self):
        """Audio stream with CABLE Output support and NATIVE RATE"""
        try:
            
            # Audio device selection first to get Rate
            p = pyaudio.PyAudio()
            print("\n🔍 Searching for audio devices...")
            
            target_idx = None
            device_name = "Unknown"
            
            for i in range(p.get_device_count()):
                info = p.get_device_info_by_index(i)
                if info['maxInputChannels'] > 0:
                    name = info['name']
                    # STRICTLY prioritize STEREO MIX
                    if "Stereo Mix" in name or "What U Hear" in name:
                        target_idx = i
                        device_name = name
                        print(f"✅ Found STEREO MIX: {name} (index {i})")
                        break
                        
            # Use detected rate if found, else default
            if target_idx is not None:
                dev_info = p.get_device_info_by_index(target_idx)
                native_rate = int(dev_info['defaultSampleRate'])
            else:
                native_rate = 48000

            # FORCE STANDARD SETTINGS
            options = LiveOptions(
                model="nova-2", 
                language="en-US", 
                smart_format=True, 
                interim_results=True,
                encoding="linear16", 
                channels=1, 
                sample_rate=native_rate 
            )

            print(f"🔌 Connecting to Deepgram @ {native_rate}Hz...")
            if not dg_connection.start(options):
                print("Failed to start Deepgram")
                return
                
            print("✅ Deepgram connection started")

            if target_idx is not None:
                print(f"\n🎧 Using: {device_name}")
                try:
                    stream = p.open(
                        format=pyaudio.paInt16,
                        channels=1,
                        rate=native_rate,
                        input=True,
                        input_device_index=target_idx,
                        frames_per_buffer=4096 
                    )
                except:
                     stream = p.open(
                        format=pyaudio.paInt16,
                        channels=1,
                        rate=44100,
                        input=True,
                        input_device_index=target_idx,
                        frames_per_buffer=4096 
                    )
            else:
                print("using default mic fallback")
                native_rate = 16000
                stream = p.open(
                    format=pyaudio.paInt16,
                    channels=1,
                    rate=native_rate,
                    input=True,
                    frames_per_buffer=4096
                )

            print(f"🎤 Listening @ {native_rate}Hz... (Switch Windows Output to HEADPHONES!)\n")
            
            while True:
                data = stream.read(4096, exception_on_overflow=False)
                dg_connection.send(data)
                await asyncio.sleep(0.001)
                
        except Exception as e:
            print(f"Error: {e}")
            import traceback
            traceback.print_exc()

    async def handle_frontend(self, websocket):
        """Handles WebSocket connection"""
        print("✅ Frontend connected")
        self.frontend_socket = websocket
        try:
            async for message in websocket:
                pass 
        except:
            print("❌ Frontend disconnected")

async def main():
    assistant = MeetingAssistant()
    server = await websockets.serve(assistant.handle_frontend, "localhost", PORT)
    await asyncio.gather(server.wait_closed(), assistant.start_audio_stream())

if __name__ == "__main__":
    asyncio.run(main())