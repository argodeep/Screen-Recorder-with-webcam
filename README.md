# Youtube Tutorial Maker

Record your screen and webcam at the same time, right in the browser.

[Open the app](https://argodeep.github.io/Screen-Recorder-with-webcam/)

- Screen + webcam, screen only, or webcam only
- Choose the camera and microphone, or record without a mic
- Move and resize the webcam, even while recording
- Tab or system audio where the browser offers it
- Pause and resume
- Trim the start and end of the last recording
- MP4 where the browser can encode it, WebM otherwise
- Works offline after the first visit
- Nothing is uploaded: recordings stay on your computer

Screen recording needs a desktop browser. Phones and tablets can record the
webcam only, because mobile browsers do not let web pages capture the screen.

While recording, video is written to the browser's private storage on disk
(or kept in memory where that is unavailable). It is removed when you discard
or replace the recording, or on a later visit once it is a day old.

## Development

Requires Node.js 22.13 or newer.

```sh
npm install
npm run dev      # local server
npm run lint
npm test
npm run build    # type-check and build into dist/
```
