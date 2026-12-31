# Tiny Life

Claw'd is a small coral creature living a real day in a cozy two-room apartment on your phone. It wakes, makes coffee, codes at its laptop, cooks, relaxes and goes to bed by your local time, next to a large clock. Prop your iPhone up sideways and leave it running.

**Open it: https://alexanderle00-crypto.github.io/Claude-afk-pet-/**

![Claw'd coding at the desk](docs/coding.png)
![An evening on the sofa](docs/evening.png)

Free, with no login, ads, tracking or server. Settings stay on your phone.

## Put it on your iPhone

1. Open the link in **Safari**.
2. Tap **Share**, then **Add to Home Screen**.
3. Open it from the new icon and turn the phone sideways. After the first visit it also works offline.

### Keeping the screen on

The app asks iOS to keep the screen awake while it is open. That works in Safari from iOS 16.4, and in Home Screen apps from iOS 18.4. Some things no web app can do:

- run on the locked screen, or appear inside Apple's StandBy
- stop the side button, or Low Power Mode, from turning the screen off
- carry on in the background (when you come back, Claw'd is wherever it should be at that time)

If the screen still sleeps, set **Settings > Display & Brightness > Auto-Lock > Never**, and keep the phone on its charger.

## Things to do

- Tap Claw'd. Tap the laptop, bed, coffee machine, fridge, sofa, TV, lamps, window and more.
- Swipe to look into the other room.
- The list button picks an activity. **Follow the day** returns to the schedule.
- The sliders button opens settings: schedule times, clock format, daylight, sound, animation, Claw'd's name, colour and clothes, and the room's decorations.

## For tinkering

Plain HTML, CSS and JavaScript modules, with no build step or dependencies.

```bash
npm start
```

Then open `http://localhost:8080`. Add `?time=22:30` to start at another time, or `?speed=60` to make time run faster.

```bash
npm test
```

The tests live through whole days without a browser: every activity, every tap target, and no teleporting.

| File | What it does |
| --- | --- |
| `js/brain.js` | what Claw'd does and why |
| `js/character.js` | its body, poses and clothes |
| `js/schedule.js`, `js/daylight.js` | the day, and the sun |
| `js/art-*.js`, `js/props.js`, `js/city.js` | the rooms, objects and view |
| `js/world.js` | lighting, camera and drawing |
| `js/ui.js`, `js/store.js`, `js/audio.js` | settings, saving and sound |

## Credits

An unofficial fan project. The character is inspired by Anthropic's Claude Code mascot, which belongs to Anthropic; this project is not affiliated with or endorsed by them. All artwork here is drawn in code for this project, and all sound is synthesised. The font is Zen Maru Gothic, under the SIL Open Font License (`fonts/OFL.txt`).
