# Speaks one line with a Microsoft neural voice (edge-tts) and saves when each word is said,
# for the karaoke captions. Run with the repo's .venv python:
#   .venv/bin/python reels/lib/tts.py VOICE RATE PITCH VOLUME TEXT_FILE OUT_AUDIO OUT_WORDS_JSON
import asyncio
import json
import sys

import edge_tts


async def main(voice, rate, pitch, volume, text_file, out_audio, out_words):
    with open(text_file, encoding="utf-8") as f:
        text = f.read()
    com = edge_tts.Communicate(text, voice, rate=rate, pitch=pitch, volume=volume, boundary="WordBoundary")
    words = []
    with open(out_audio, "wb") as f:
        async for chunk in com.stream():
            if chunk["type"] == "audio":
                f.write(chunk["data"])
            elif chunk["type"] == "WordBoundary":
                t0 = chunk["offset"] / 1e7
                words.append({"w": chunk["text"], "t0": round(t0, 3), "t1": round(t0 + chunk["duration"] / 1e7, 3)})
    with open(out_words, "w", encoding="utf-8") as f:
        json.dump(words, f)


if __name__ == "__main__":
    asyncio.run(main(*sys.argv[1:8]))
