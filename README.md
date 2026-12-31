# THE LAST SACRIFICE — रुद्रपुर का रक्षक 🕸

एक **मूल (original) हिंदी सुपरहीरो ब्राउज़र गेम** — Three.js / WebGL से बना 3D open-world action-adventure।
साधारण युवक **देसाई रुद्र** दिन में आम इंसान है और रात में मुखौटा-हीरो **"जाल-वीर"**। कशिश की किडनैपिंग,
राम्भा का षड्यंत्र और राहुल का बदला — 6 missions में रुद्रपुर की किस्मत तुम्हारे हाथ में है।

> सभी पात्र, नाम, मॉडल, संगीत और dialogues मूल रचनाएँ हैं। कोई third-party game assets/IP इस्तेमाल नहीं हुआ।

---

## 🎮 कैसे खेलें (Controls — Desktop Keyboard + Mouse)

| Input | Action |
|---|---|
| **W A S D** | चलना / दौड़ना (Shift = sprint) |
| **Mouse** | कैमरा (स्क्रीन पर क्लिक = mouse-lock) • **Wheel** = zoom |
| **LMB दबाकर रखो** | 🕸 **Web-swing** — ऊँची बिल्डिंग की ओर कैमरा घुमाओ, रस्सी असली pendulum physics से जुड़ती है |
| **W/S (swing के दौरान)** | रस्सी छोटी / लंबी करो |
| **Space (swing के दौरान)** | छोड़ो + boost |
| **LMB टैप / F** | हमला — melee combo (3-hit) या दूर के दुश्मन पर web-shot |
| **Space** | कूदना • दीवार के सामने Space दबाकर रखो = दीवार चढ़ना |
| **R** | Web-zip — objective/ऊँची जगह की ओर तेज़ी से खिंचो |
| **Q / RMB टैप** | Dodge (i-frames के साथ) |
| **G** | ⚡ EMP gadget (Mission 3 के बाद अनलॉक) |
| **E (दबाकर रखो)** | Interact — सबूत, हैक, बचाव, नोड्स |
| **P / Esc** | Pause menu |

## 📖 कहानी — 6 Missions

1. **हीरो का जन्म** — Rudra की आम ज़िंदगी, market attack, suit पहनकर पहला web-swing, Baba Tillu और Inspector Chewingum से मुलाक़ात… और Rahul तुम्हें पहचानने लगता है।
2. **प्यार की क़ीमत** ⏱ — Rahul कशिश को अगवा करता है। Timed rescue: 3 सुराग़ → van chase → warehouse fight → rescue।
   - **Branch A (समय पर बचाया):** कशिश बचती है, मुखौटा-हीरो को देखती है पर पहचान नहीं जानती, तुम्हारी **गुप्त सहयोगी** बनती है (+relationship, +web energy)।
   - **Branch B (समय ख़त्म):** Rahul कशिश को ले जाता है; Baba Tillu जाँच में मदद करता है, कशिश सुराग़ छोड़ती है, और **Mission 6 में rescue** होता है। Campaign कभी game-over नहीं होता।
3. **मुखौटे के पीछे का सच** — Dr. Jatka की lab, पुराने प्रयोग का रहस्य (Rahul का अतीत), सबूत इकट्ठा करना, Rambha का पहला संदेश। Branch के हिसाब से dialogue बदलता है। EMP + strike upgrades मिलते हैं।
4. **रुद्रपुर पर हमला** — Drone network: 3 नागरिक बचाव, 6 drones, पुलिस काफ़िले की escort सुरक्षा, control-node का विनाश। Inspector Chewingum अब सहयोगी।
5. **राम्भा का विश्वासघात** — Rambha Tower में stealth infiltration (पहचान-खतरा meter), 3 server सबूत, terminal hack, Rambha hologram का खुलासा: Rahul सिर्फ़ प्यादा है।
6. **आख़िरी कुर्बानी** — Machine के 3 nodes बंद करो (Branch B में कशिश rescue भी), फिर **Rahul से 3-phase boss fight**। अंत में चुनाव: वेब-कोर कुर्बान करके पहचान बचाओ, या गैजेट्स रखकर पहचान जोखिम में डालो — दोनों endings अलग cinematics के साथ। **Hero हमेशा जीतता है।**

### Game State (LocalStorage में persist)
`missionProgress`, `completedMissions`, `kashishSaved/Rescued/Ally/Captured`, `relationshipScore`,
`heroReputation`, `score`, `evidenceCollected`, `identityExposure` (पहचान खतरा %), `unlockedUpgrades`,
`rahulSuspicion`, `sacrificed` — सब save/load होते हैं। Mission 2 का branch पूरी कहानी में persist होता है।

## 🏙 शहर — रुद्रपुर
Procedural Indian metropolis district: grid roads + flyover, market (चाय भंडार, मिठाई महल…), park, police station,
hospital, Dr. Jatka lab, warehouse, construction site, 92m Rambha Tower — rooftop water tanks, Hindi signage,
traffic (कारें, auto-rickshaws, buses, bikes), pedestrians, day/night cycle, बारिश/कोहरा मौसम, street lights।

## 🛠 Tech & Architecture

```
index.html          UI shell — main menu, HUD, dialogue box, minimap, settings (inline CSS)
src/main.js         Game engine — player physics, web-swing pendulum, combat, camera,
                    dialogue engine, mission director (async), boss AI, save system
src/city.js         Rudrapur city generation, traffic, pedestrians, character factory
src/story.js        सम्पूर्ण Hindi (Devanagari) script + mission metadata + credits
src/audio.js        Procedural WebAudio — tanpura drone + pluck melody, city ambience, SFX
vite.config.js      Dev/preview server config
```

**Design notes**
- Physics हल्का custom engine है (Rapier की जगह) — AABB colliders, swept landing, pendulum-rope constraint के साथ
  web-swing की असली velocity/attachment logic (कोई camera-animation fake नहीं)।
- Character models **procedural low-poly rigs** हैं (Three.js primitives से बने articulated humanoids) —
  कोई external GLB assets नहीं। बाद में इन्हें `src/city.js` के `makeCharacter()` को GLTF loader से बदलकर असली models लगाए जा सकते हैं।
- Performance: instanced trees/lamps, procedural canvas textures (कोई भारी texture files नहीं), quality settings
  (Low/Medium/High — pixel ratio + shadows), limited active NPCs, frustum-culled scene graph।

## 🚀 Run / Build / Deploy

```bash
npm install
npm run dev        # development server (http://localhost:5173)
npm run build      # production build -> dist/
npm run preview    # serve the production build locally
```

Production `dist/` एक पूरी तरह static site है — किसी भी static host (Netlify, Vercel, GitHub Pages, S3…)
पर बिना backend/login के deploy हो जाएगी।

## ⚙ Settings
Quality (Low/Medium/High), master/music/SFX volume, Hindi subtitles on/off, camera shake, मौसम (साफ़/बारिश/कोहरा) —
सब LocalStorage में save होते हैं।

## ✅ Testing (इस build पर किया गया)
Headless Chromium (Playwright) से runtime-validated:
- **Mission 1** पूरा flow (dialogue → suit → swing tutorial → fight → rescue → complete screen)
- **Mission 2 Branch A** (clues → van chase → warehouse fight → rescue) और **Branch B** (timer-expire → Tillu → M6 rescue path)
- **Mission 6** (3 nodes → boss spawn/fight → sacrifice choice → ending A cinematic → end screen, state सही)
- **Missions 3/4/5** smoke-tested (पहले objectives, dialogues, patrol AI) — 0 console/page errors
- Production build (`npm run build`) सफल

## ⚠ Known Limitations
- Models stylized low-poly हैं (AAA scanned assets नहीं) — जानबूझकर lightweight रखा गया ताकि किसी भी laptop पर चले।
- Voice acting नहीं है; dialogues Hindi subtitles में हैं, साथ में procedural music/SFX।
- Interiors के बजाय exterior district gameplay है (lab/tower के दृश्य बाहर से ही होते हैं)।

---
**THE LAST SACRIFICE** — "एक मुखौटा। एक वादा। एक आख़िरी कुर्बानी।" 🕸🌅
