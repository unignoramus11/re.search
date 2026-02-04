
import asyncio
import edge_tts
import json
import random

async def main():
    try:
        voices = await edge_tts.list_voices()
        
        # Filter for ANY English voice
        english_voices = [
            v for v in voices 
            if "en-" in v["ShortName"]
        ]
        
        print(f"Total voices found: {len(voices)}")
        print(f"English voices found: {len(english_voices)}")
        
        if english_voices:
            print("\nSample of 5 English voices:")
            for v in english_voices[:5]:
                print(f"- {v['ShortName']} ({v.get('Gender', 'Unknown')})")
            
            # Simulate selection a few times
            print("\nSimulating 5 random selections:")
            for i in range(5):
                selected = random.choice(english_voices)
                print(f"{i+1}. {selected['ShortName']}")
        else:
            print("NO English voices found!")

    except Exception as e:
        print(f"Error listing voices: {e}")

if __name__ == "__main__":
    asyncio.run(main())
