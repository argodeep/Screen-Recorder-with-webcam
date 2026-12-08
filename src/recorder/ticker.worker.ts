// Browsers throttle timers in hidden tabs, and this tab is usually hidden
// while recording. A timer inside a worker keeps the frame rate steady.
self.onmessage = (event: MessageEvent<number>) => {
  setInterval(() => self.postMessage(null), 1000 / event.data);
};
