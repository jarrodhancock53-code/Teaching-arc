# Pass 5a: contrast of every text colour pair in the built app

Measured in the production build (`next start`) with a script that walks every visible text node on 17 screens at 390 and 1280 (Home, Arc, Block, an empty Block, Brief ready and partial, Week view, an all-approved week, Track review, a Track review with a failed check and needs-changes, Glance, both Module screens, Planning documents, Settings, Setup, Login). It composites the real background behind each element. Disabled controls are exempt from WCAG and are not measured. 2034 text elements, 27 distinct pairs. Result: **0 below 4.5:1** (3:1 for large text).

| Ratio | Text | Background | Names | Seen on | Example |
|---|---|---|---|---|---|
| 5.45:1 | #6B6053 | #F6F1E7 | ink-faint on paper | 6× | '○' |
| 6.51:1 | #5A5147 | #E4ECF3 | ink-soft on accent wash | 2× | 'Jan 10' |
| 6.58:1 | #8C2A1C | #F5DDD6 | brick (needs attention) on brick tint | 4× | 'Needs changes' |
| 6.77:1 | #6B4700 | #F6E7BF | ochre (waiting) on ochre tint | 58× | 'In review' |
| 6.84:1 | #24592F | #E3EDDC | green (approved) on green tint | 114× | 'adopted' |
| 6.90:1 | #5A5147 | #F6F1E7 | ink-soft on paper | 274× | 'Sample Church. Signed in as ' |
| 6.92:1 | #FFFFFF | #7A5200 | white on ochre-deep | 4× | '!' |
| 7.33:1 | #24592F | #F6F1E7 | green (approved) on paper | 14× | '✓' |
| 7.38:1 | #6B4700 | #F6F1E7 | ochre (waiting) on paper | 16× | 'Mock mode' |
| 7.39:1 | #1E4B73 | #DFE9F1 | accent on blue tint | 20× | 'In review' |
| 7.50:1 | #6B4700 | #FBF3DC | ochre (waiting) on ochre wash | 10× | 'faithfulness' |
| 7.52:1 | #8C2A1C | #FBEEEA | brick (needs attention) on brick wash | 4× | 'Automated check failed' |
| 7.57:1 | #8C2A1C | #F6F1E7 | brick (needs attention) on paper | 2× | 'Reset sample church' |
| 7.58:1 | #5A5147 | #FFFCF5 | ink-soft on leaf | 38× | 'Owner:' |
| 8.08:1 | #1E4B73 | #F6F1E7 | accent on paper | 78× | 'Q1: The Spirit Comes' |
| 8.21:1 | #1E4B73 | #FBF3DC | accent on ochre wash | 4× | 'Open the brief to lock this ' |
| 8.53:1 | #FFFFFF | #8C2A1C | white on brick (needs attention) | 32× | '2' |
| 8.88:1 | #1E4B73 | #FFFCF5 | accent on leaf | 16× | 'Open draft' |
| 9.09:1 | #FFFFFF | #1E4B73 | white on accent | 18× | 'Draft this block' |
| 9.46:1 | #3A342D | #E9E1D2 | ink-dark on neutral tint | 78× | 'due in 17 days' |
| 10.10:1 | #1A4223 | #F6F1E7 | green-dark on paper | 4× | 'Adopted' |
| 10.44:1 | #163A5A | #F6F1E7 | accent-deep on paper | 32× | 'Open' |
| 13.71:1 | #231F1B | #E4ECF3 | ink on accent wash | 2× | 'Acts 1:12-26' |
| 14.43:1 | #231F1B | #FBEEEA | ink on brick wash | 2× | 'Scripture references stay in' |
| 14.54:1 | #231F1B | #F6F1E7 | ink on paper | 970× | 'Sample Church' |
| 14.77:1 | #231F1B | #FBF3DC | ink on ochre wash | 12× | 'While his friends stared at ' |
| 15.97:1 | #231F1B | #FFFCF5 | ink on leaf | 220× | "God's people wait together i" |

## Non-text elements (need 3:1)

| Ratio | Element | Colours |
|---|---|---|
| 3.40:1 | Control edge (inputs, secondary buttons) on paper | #8F8164 on #F6F1E7 |
| 3.73:1 | Control edge on leaf | #8F8164 on #FFFCF5 |
| 8.08:1 | Focus ring (accent, 3px) on paper | #1E4B73 on #F6F1E7 |
| 8.88:1 | Focus ring on leaf | #1E4B73 on #FFFCF5 |
| 7.52:1 | Red status rule on red tint | #8C2A1C on #FBEEEA |
| 4.27:1 | Ochre status rule on ochre wash | #9A6A10 on #FBF3DC |
| 8.08:1 | Selected tab underline on paper | #1E4B73 on #F6F1E7 |
