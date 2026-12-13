# Questions and troubleshooting

[Player guide](USER_GUIDE.md) · [Privacy](../SECURITY.md) · [README](../README.md)

## Joining

### Can we join from separate phones?

Registration happens in a single laptop tab. Opening the home page on another device starts an independent session. After the draw, each phone opens one personal envelope from the laptop.

### Why is Draw names disabled?

At least three people must finish **Join the draw**. Typing a name alone does not add it. Wait for any pending registration to finish and check the count. The limit is 50.

### The name looks different. Why does the app say it is taken?

It checks a comparison form of each name that ignores differences such as case, extra spaces and many invisible characters. Try a meaningful distinction like “Sam K” and “Sam P”. The app cannot tell if the same person registers twice under different names.

### Why can't I change the password setting?

The choice locks on the first successful join. Removing participants leaves it locked. During setup, refresh only if everyone is happy to register again. The password choice always starts off in a fresh session.

### I made a mistake in my hint. Can I edit it?

Before drawing, delete your ornament and rejoin. After drawing, the list and envelopes are fixed. An absent hint simply means that the recipient left it blank.

## Scanning and saving

### My phone opens localhost or says it cannot connect. What happened?

The code contains the address where the draw was made. On a phone, `localhost` and `127.0.0.1` refer to that phone. Start the real gathering on a reachable HTTPS site. For development, use the [local browser tests](TESTING.md) to simulate a second device.

### The camera won't read the code. What should I try?

Show the whole square, including the white border. Reduce glare, steady the camera and try moving it slightly farther away. If available, use the browser's image menu to open or save the original. When a URL exceeds QR capacity the app offers a direct link. Use the **entire** destination, including everything after `#`.

### Why does the saved image look different?

The laptop shows the scanning area of a larger card. Opening or saving the image itself includes the owner's name and app branding. A screenshot of the page captures the visible layout instead. Treat both as private.

### Why is the link so long? Can I send it to myself?

The link carries one complete envelope. GitHub Pages serves the same app for each link. There is no short code to look up in a database. Bookmark it or use the phone's share or copy control to send it to a private destination, such as your own chat. The app sends no automatic messages. Avoid putting envelope links in group chats, public issues or URL shorteners.

### Can I scan again? Does that change my person?

Choose your name again while the host session is open. You get the same envelope. Pressing **Done & pass the laptop** again cannot increase the count twice. Search appears for lists of 12 or more.

## Opening and recovering

### The link opens the join form instead of my envelope. What should I check?

Open the original bookmark or scan again. A link copied without its `#envelope=` portion opens the host screen. A damaged or unsupported envelope may show **This envelope link can’t be read**. Check that you opened the whole address and the expected site.

### I forgot my password or lost my link. Can the host recover it?

| What happened | What you can do |
| --- | --- |
| Lost link, host session still open | Select your name and rescan. |
| Lost link, session gone | Check your own bookmarks, history, saved QR image or private messages. The app has no backup. |
| Forgotten password before the draw | Delete the entry and join again. |
| Forgotten password after the draw | Check the name on the envelope, the exact password including spaces, and your own saved records. There is no reset or recovery key. |

If your group must redraw, tell **everyone** which draw counts. Previously saved envelopes can still open. The new draw cannot disable them.

### My match vanished when I switched apps. Did I lose it?

No. This is a privacy feature. Return to your saved envelope, enter the password if required and reveal again. If someone else saw a link-only code, hiding the match on your own device cannot undo that exposure.

### The theme came back after refresh. Why didn't the roster?

Only the Day or Night choice is written to browser storage. The roster lasts for the host page's lifetime. If storage is blocked or cleared, a future visit starts in Day. Sound starts on at page load.

### Why does the app say “This browser can’t lock your envelopes”?

Open [Santa Shuffle](https://deepshooter.github.io/Santa-Shuffle/) in an up-to-date browser that supports Web Crypto. The app needs a secure connection even for link-only envelopes. For local testing, use the [localhost preview](TESTING.md#browser-tests).

For a reproducible problem, see [how to report a bug](../CONTRIBUTING.md#report-a-bug). Leave real names, codes, URLs, hints and passwords out of reports.
