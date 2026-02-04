
import asyncio
import edge_tts
import json

async def main():
    voices = await edge_tts.list_voices()
    # Print the first 5 voices to see structure
    print(json.dumps(voices[:5], indent=2))
    
    # Also find a "character" voice to see its specific fields
    for v in voices:
        if "Cartoon" in str(v) or "cartoon" in str(v):
            print("\nExample Cartoon Voice:")
            print(json.dumps(v, indent=2))
            break

if __name__ == "__main__":
    asyncio.run(main())
