# FocusFlow (offline edition)

FocusFlow turns passive video watching into active learning. It follows your attention through the webcam, and when you drift off it pauses the video and asks you about what was just explained.

This edition needs no server and no account. The playlists, quizzes, summaries and AI models ship with the app, and everything you do is saved in your own browser.

**Live site:** https://the-jar-team.github.io/focus-flow-client-offline-backup/

> The videos themselves still stream from YouTube, so playing them needs an internet connection.

## Features

- **Attention tracking.** Pause and ask a question when you look away, or when the AI model scores your focus as low. You can also turn the camera off.
- **Quizzes.** Every captioned video has a quiz in English and Hebrew, with an explanation and a link to the moment in the video. Practise only the questions you got wrong.
- **Summaries.** Timed summaries next to the player, on their own page, or for a whole playlist at once.
- **Playlists and groups.** Create your own, add any embeddable YouTube video, and star favourites.
- **Progress.** Resume where you stopped, see your streak and quiz results, and compare your focus between viewings.
- **Backup.** *My account* exports everything to a file and imports it in another browser.
- **Light and dark mode.** Switch in the top bar, or let *My account* follow your device.

### Privacy

Webcam frames are processed on your device and are never uploaded or stored. Only the resulting focus scores are saved, in your browser.

## Run it

You need Node.js 22 or newer.

```bash
npm install
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` | Build the site into `dist/` |
| `npm run preview` | Serve the built site locally |
| `npm run deploy` | Build and publish to GitHub Pages |
| `npm test` | Run the tests, including a check of all bundled data |
| `npm run lint` | Check the code style |
| `npm run check-content` | Check every quiz and summary file |
| `npm run generate` | Create missing quizzes and summaries |

The webcam works only on `localhost` or over HTTPS. That is a browser rule.

## Add videos to the app

1. Add the video to a playlist in `public/offline/accessible..json`. Give it a new `playlist_item_id`, and a new `video_id` unless the video is already in another playlist.
2. Copy `.env.example` to `.env` and put your Claude API key in `API_KEY_ANTHROPIC`. The file is ignored by git. Never commit a key.
3. Run `npm run generate`.

The generator reads the video's YouTube captions and asks Claude Sonnet 5.6 to write a quiz and a summary in English and Hebrew. A video without captions gets neither. Files that already exist are skipped, so you can stop and run it again.

```bash
npm run generate -- --dry-run                       # list what is missing, free
npm run generate -- --video VIDEO_ID                # one video
npm run generate -- --type summary --lang Hebrew    # one kind
npm run generate -- --video VIDEO_ID --force        # replace existing files
```

It prints the cost at the end. As a guide, a 5 minute video costs about $0.11. If Claude Sonnet 5.6 declines a request for safety reasons, the API may answer with another Claude model; the script says so when that happens.

## How it is put together

```
public/offline/     Playlists, quizzes and summaries (JSON)
public/models/      Engagement models (ONNX)
scripts/            Asset setup, content generator and checks
src/offline/        Logic without React or browser APIs, covered by tests/
src/services/       Reading and saving data in this browser
src/hooks/          Camera, engagement and playback hooks
src/components/     Pages and interface
src/styles/         Colors for both themes (theme.css), shared controls (base.css) and page styles
```

`npm run dev` and `npm run build` first copy the MediaPipe face model out of `node_modules` and write `public/offline/content-index.json`. Both are generated and ignored by git.

The engagement models are described in [EngagementMonitor.README.md](src/components/EngagementMonitor.README.md).
