# True Blue Falcons: season stats

A static stats site for the True Blue Falcons cricket club, served at **omkarbhilare.com/cricket**. For each player it shows matches played against their quota (full = 16, half = 8, out of 24), balls faced, batting opportunities, balls bowled and bowling opportunities, so the workload can be shared fairly. It covers both tournaments, Lakeshore and the Mississauga Cricket League.

## Pages

* **`/`** is the team homepage: the team photo, season record, last result and next match, season leaders, latest results, Instagram posts and the squad.
* **`/stats/`** is for the whole squad: top run-scorers, wicket-takers, highest score and best bowling, then full batting and bowling tables, the season calendar and the match list.
* **`/admin/`** is password protected. It has everything above plus quotas, batting/bowling opportunities and workload, and it is where matches are added and the homepage is managed.

### Homepage photo and Instagram

* **Team photo:** admin page → *Homepage* → *Team photo*. It is resized and saved as `assets/img/team.jpg` (path set by `teamPhoto` in `data/config.json`). Until that file exists the homepage shows the crest instead.
* **Instagram posts:** admin page → *Homepage* → paste a post link. Links are kept in `data/instagram.json` and drawn with Instagram's own embed script; the newest six are shown. Instagram has no public feed, so posts are added by link rather than pulled in automatically (that would need a Meta developer app on a Business or Creator account).

The password check runs in the browser. The stats data itself (`data/*.json`) is public, so the password keeps people out of the admin tools, not out of the numbers.

## Adding a match (admin)

```
CricClubs → open the match scorecard → "PDF"
  (or paste the match link on /cricket/admin/ and press "Open PDF page")
        │ save that page as a PDF: Cmd+P / Ctrl+P → Save as PDF
        ▼
/cricket/admin/ → drop the PDF
        │ pdf.js reads it in the browser; the match link printed in the PDF footer
        │ identifies the match (or paste the link if the footer was turned off)
        ▼
the admin page checks the rules and shows the stats
(unknown names: pick who they are; the CricClubs spelling is saved as an alias)
        ▼
"Save match" → one commit to main: data/matches/<id>.json, data/season.json,
data/raw/<id>.scorecard.pdf (and data/players.json if names were linked)
        ▼
push → GitHub Actions "Deploy site" → omkarbhilare.com/cricket updates in about a minute
```

CricClubs sits behind Cloudflare's bot protection, so neither GitHub Actions nor the website can download a scorecard on its own. It has to come from your own browser: the PDF is the main way. Under *Other ways* on the admin page there is also a **Send to TBF** bookmark and an upload for a saved HTML page.

**One-time setup**

1. Create a GitHub [fine-grained token](https://github.com/settings/personal-access-tokens/new): Repository access *only* `ombhilare999/cricket`, Permissions → *Contents: Read and write*. Paste it under **Saving** and press **Connect**. The admin page encrypts it with the admin password (`data/admin-key.json`), so anyone with the password can save matches from any device.

**Changing the password:** `npm run set-admin-password` (asks for the new password and the token), then commit `data/admin-key.json`.

> The encrypted token is public, and the password only slows down guessing (PBKDF2, 600k rounds). A short password like `TBF1234` can be cracked offline. Keep the token limited to this repository. If it leaks, revoke it on GitHub and connect a new one.

## Rules for adding a match

A match is added only if:

1. the link is `https://(www.)cricclubs.com/<League>/fullScorecard.do?...matchId=<n>` (or `scoreCardPdf.do`) and the league is one of ours (Lakeshore or Mississauga Cricket League),
2. the scorecard shows the team **True Blue Falcons** by its exact name (`teamName` in `data/config.json`),
3. **every** True Blue Falcons player on the scorecard (batters, did-not-bat, bowlers) matches a roster name in `data/players.json` exactly, or one of that player's `aliases`. Case, extra spaces, apostrophes and markers like `(c)`, `(wk)`, `*` and `†` are ignored. Anything else is linked by hand on the admin page.
4. the match has not been added before.

## Fixing data

| Problem | Fix |
|---|---|
| A player fielded but neither batted nor bowled, and is missing from the card | Add `"extraPlayers": ["player-id"]` to that match's file in `data/matches/` |
| Wrong date | Add `"dateOverride": "2026-06-14"` to the match file |
| New schedule from the league | Add the club's games to `data/fixtures.json` (`date`, `time` as 24h Toronto time, `tournament`, `teamOne`, `teamTwo`, `ground`, and `"timeLabel": "Toss"` when the listed time is the toss). Games that have started drop off the *Upcoming* list on their own |
| Match was streamed | Add `"video": "https://www.twitch.tv/videos/<id>"` to the match file, then `npm run build-season`. The match card shows a *Watch on Twitch* link |
| Roster or tier change | Edit `data/players.json` (`tier`: `full`, `half` or `none`) |
| Player only fielded, at the time of adding | Tick them under *Also played* on the admin page before saving |
| Parser improved and you want to re-read old matches | `node scripts/ingest.mjs --url <link> --reparse` re-reads the raw page saved in `data/raw/` |

## Display rules

* **Full** members have top priority and a cap of 16 matches. **Half** members come second, with a cap of 8. **Per-match** (`none`) players are hidden unless the *Per-match players* switch is on.
* Each quota bar has a tick for where the player should be by now: `cap × team matches played ÷ 24`. A player more than one game behind it is marked **Due a game**.
* The season-places panel compares the places left (remaining matches × 11) with the games members are still owed. Member caps add up to 15×16 + 5×8 = **280**, but only 24×11 = **264** places exist, so the season starts 16 places short.
* **Batting opportunity** means the player batted in that match. **Bowling opportunity** means they bowled at least one legal ball.

## Development

```bash
npm install
npm test                          # parser tests (the same parser the admin page runs)
npm run serve                     # http://localhost:8080/cricket/
node scripts/ingest.mjs --scorecard-pdf 'Score Card PDF.pdf'            # add a match from the PDF (CLI)
node scripts/ingest.mjs --url <link> --scorecard-html saved-page.html   # or from a saved page
npm run set-admin-password        # change the admin password / token
```

Settings such as caps, total matches, tournaments, team aliases and the logo path live in `data/config.json`. To use the club's real logo, add the image to `assets/` and point `logo` at it.
