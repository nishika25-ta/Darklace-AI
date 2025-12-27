import pyaudio
import json

p = pyaudio.PyAudio()

devices = []

for i in range(p.get_device_count()):
    info = p.get_device_info_by_index(i)
    devices.append({
        'index': i,
        'name': info['name'],
        'maxInputChannels': info['maxInputChannels'],
        'maxOutputChannels': info['maxOutputChannels'],
        'defaultSampleRate': info['defaultSampleRate']
    })

p.terminate()

# Find VB-Cable devices
print("\nALL AUDIO DEVICES:")
print("=" * 70)
for dev in devices:
    input_marker = " [CAN CAPTURE AUDIO]" if dev['maxInputChannels'] > 0 else ""
    print(f"{dev['index']:2d}. {dev['name']}{input_marker}")

print("\n\nVB-AUDIO CABLE DEVICES:")
print("=" * 70)
vb_devices = [d for d in devices if 'CABLE' in d['name'].upper() or 'VB-AUDIO' in d['name'].upper()]
for dev in vb_devices:
    print(f"Index {dev['index']}: {dev['name']}")
    print(f"  Input Channels: {dev['maxInputChannels']}")
    print(f"  Output Channels: {dev['maxOutputChannels']}")
    print()

# Save to file
with open('devices.json', 'w') as f:
    json.dump(devices, f, indent=2)
    
print("Device list saved to devices.json")
