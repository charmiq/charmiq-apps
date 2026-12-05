# Mobile

*Applications that live on your phone's home screen. Each opens straight into the Application, full-screen, the moment you tap its icon.*

| Application | What it does |
|----|----|
| [After Hours](charmiq://./after-hours/README.md) | A tilt maze on paper that sketches itself in as you roll a glass ornament through it, over several floors, to the star |
| [Block World](charmiq://./block-world/README.md) | Build with painted wooden blocks by pinching over a real table in the camera preview or dragging pieces by touch |
| [Card Stock](charmiq://./card-stock/README.md) | A paper race track on a cutting mat: drive a folded-paper car by tipping your phone, build your own tracks with a finger, and chase the best lap of everyone you share it with |
| [Flak Run](charmiq://./flak-run/README.md) | A one-finger shooter with a shared high score list: three levels, each ending in a boss, with every picture drawn in code |
| [Synth Jukebox](charmiq://./synth-jukebox/README.md) | A music library whose albums are composed and played live on your phone, plus songs Lyria 3 Pro presses from your description |
| [Tick List](charmiq://./tick-list/README.md) | Lists you tick off, shared live with everyone you share it with |

Each Application's folder holds its README, which is the Application's document: the Application comes first in it, at a phone's size, with how to play or use it beneath. Tick List and Synth Jukebox still keep theirs in a separate `iOS` document, which is the Application and nothing else. Opened as an app, the Application fills the screen either way.

## Put One on Your Home Screen

1. **Make it yours.** Use **Copy Document** on the Application's document (its README, or its `iOS` document where it has one). App mode is offered to a document's Editors, and your copy holds your own data.
2. **Open the app.** Open your copy, then Document Properties → Home Screen → **Open app**: the document opens at its App address (`/app` on the end), with no editor around it.
3. **Get it onto the phone.** Already on the phone? Go to step 4. On a desktop, copy the address and open it on the phone, or open the document from Drive on the phone and choose App there.
4. **Add to Home Screen.** In Safari, tap **Share → Add to Home Screen**. The icon takes the document's name; rename it in that sheet if you like.
5. **Sign in once.** The first launch asks you to sign in (the home-screen app keeps its own sign-in, apart from Safari's) and then opens the Application. It stays signed in after that, even after you force-quit it.

To edit the document itself, open it from Drive in a browser: the home-screen app has no way back to the editor.

## Share It

Share your copy with each person who should have it, as an **Editor** for anyone who changes it (a Viewer opens the app, but nothing they change is kept); each adds it to their own home screen. Everyone sees everyone's changes live.

## Building Your Own

- **Write it inline.** The Application's source lives in the document (`<iframe-app>` → `<app-source>`), so it opens as soon as the page does. An Application with a manifest or folder is fetched and built after the page loads, a wait on every launch.
- **Keep the data as records, one per line.** The app-content holds one JSON record per line, each with its id; a change rewrites only the lines of the records it changes, through the app-content it was shown, and is applied again to the newer app-content when another writer got there first. A line it does not read is kept as written. Tick List and Synth Jukebox both work this way (the full guide: [Collaborating](https://team.charmiq.ai/docs/application/developer-app-content-and-app-state#collaborating)).
- **App-state holds settings, and each person's place under their User id.** It is one value for everyone sharing the document: what everyone shares sits at the top (Tick List's Show Completed), and where one person left off sits under `byUser[user.id]` (`charmiq.user$`, `user.read`), restored once for each person who signs in while the app is open. A save rewrites the latest state with your entry in it, so two people saving at once can drop one's latest place; everyone who reads the document can read every entry.
- **The Application comes first in its document**, at a phone's size (`<iframe-app height="874px" width="402px">`, centered), with its instructions beneath it: App shows the document's first Application alone, filling the screen. Copy Flak Run's README.
- **Nothing stays in the browser.** An Application's frame has no storage of its own (`localStorage`, cookies and IndexedDB are refused), so whatever must be there at the next launch goes in the app-content or the app-state. Flak Run keeps one line for each person, their best score, in its app-content.
- **On an iPhone** (any Application opened from the Home Screen, inline or from a folder): check each of these before handing it over. Tick List shows the viewport and the safe areas, Synth Jukebox the status bar color.
  - **The status bar:** call `charmiq.page.setTopColor({ light, dark })` with the color behind the top of your screen, or the bar shows the App page's gray.
  - **The safe areas:** `viewport-fit=cover` in the viewport meta, then pad by `env(safe-area-inset-top|right|bottom|left)`: the top inset clears the status bar, the side insets the rounded corners, the bottom inset (34pt on current iPhones) the home indicator. A bar or sheet at the bottom takes the bottom inset, or its buttons sit in the corners' curve.
  - **The keyboard:** App mode's frame fills the screen and does not shrink when the keyboard rises, so the keyboard covers whatever is pinned to the bottom. A sheet or dialog that takes typing opens from the top (or the middle, if it is short); a field at the bottom of a sheet sits behind the keyboard.
  - **No zoom on focus:** iOS zooms the page into a field whose text is under 16px. Give every field 16px text on a phone, and use Tick List's viewport: `width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover`.
  - **Light and dark:** the frame's `prefers-color-scheme` follows the document's mode, not the phone's; style both (`@media (prefers-color-scheme: dark)`), and give `setTopColor` both colors.
  - **A sheet that takes typing focuses its field** in the same tap that opens it (iOS raises the keyboard only inside a tap); a field holding a value to change (a name to rename) has it selected, so typing replaces it.
  - **What a field takes:** a field for an email, an account, a link or exact text turns off iOS's help (`autocapitalize="none" autocorrect="off" spellcheck="false" autocomplete="off"`); a name takes `autocapitalize="words"`.
  - **Tap targets:** every control a finger taps is at least 44pt square (an 18px icon button takes `min-width` and `min-height` of 44px, its glyph centered), and two targets side by side (a row's button and its chevron) stand apart, or a tap lands on the neighbor.
  - **No hover on a phone:** iOS applies `:hover` to whatever was last tapped and keeps it until the next tap, so a tapped button stays lit. Put every `:hover` rule inside `@media (hover: hover)`; `:active` stays outside it.
  - **Reduce Motion:** `prefers-reduced-motion: reduce` stills what sweeps or slides (a shimmer, a sheet's travel); a spinner turning in place says work goes on and keeps turning, or the person with Reduce Motion on sees nothing happen.
  - **A full list:** look at every list with more rows than the screen holds, and the longest real names. A row inside a flex column shrinks to fit unless it says otherwise, and rows squeezed that way pile onto each other; a scroller of block rows keeps each row's height.
  - **Layout at 390px wide:** a label beside its field leaves the field no room. Stack the label above, and put a field's buttons beneath it.
- **A game:**
  - Draw the pictures in code. With no files to fetch, the game is ready when the page is. Flak Run builds each plane from a few polygons (mirrored, shaded and outlined as it opens) and each level's landscape from a seed.
  - Size the canvas in game pixels, each a whole number of the screen's pixels, and scale it up with `image-rendering: pixelated`: the phone draws a few hundred pixels across, not a few thousand.
  - Take the finger with pointer events on a page that has `touch-action: none`, and move by how far the finger moved, never to where it is: the plane is not under the finger, and a drag can start anywhere.
  - Step by the time that passed, capped: phones draw 60 or 120 frames a second, and a frame can be late.
  - Pause when the page is hidden (`visibilitychange`): the home screen, a call or a lock.
  - Make the sounds in code too: an oscillator or filtered noise under a falling level is a shot, an explosion or a jingle, with no file to fetch. Start the audio on the finger's release (below), and choose `navigator.audioSession.type = 'ambient'` for effects that play beside the person's own music and honor the silent switch.
  - Give the status bar the game's color (`charmiq.page.setTopColor`): the Application starts below the status bar, never behind it.
- **Sound on iOS:**
  - iOS plays audio only when it starts from a tap: create or `resume()` the `AudioContext` inside a `click` or `touchend` handler, never on load, on a timer or after an `await`. Leaving for the background, a lock or a call suspends it; resume it on the next tap.
  - Silent mode mutes Web Audio but not an `<audio>` element. Set `navigator.audioSession.type = 'playback'` to play anyway.
  - Use MP3, AAC or M4A; older iOS does not play Ogg.

  Synth Jukebox does all three. Its Studio takes are files read through the Platform and played from one `<audio>` element. iOS lets that element play outside a tap only after it has played inside one, so the tap that starts a take plays silence on it at once and the song when its bytes arrive.
