# More Open Bookish coffee house
A little company. An open book.

## Available now
- Animated cats, reduced-motion support, and a pause control.
- Ethiopian Arabica, Sumatran Robusta, Italian-style Espresso, and Guatemalan House Blend. Virtual cups are free; espresso describes preparation rather than Italian-grown beans.
- Opt-in synthesized waterfall, fire, birds, cat calls, and café hum. No autoplay; switching tabs stops sound.
- Three private reflection tables, a browser-local notebook saved on request, and fixed reflection prompts.
- Six Open Book concept cards.
- An unhurried literary shelf with The Paris Review interviews/essays, a Ray Bradbury collection link, and an original AI-assisted café story. External links go to original publishers or the official author site; access may vary. Do not reproduce copyrighted story texts without permission.
- Original storefront and integrated customer desk, including orders, customer notes, and inventory.

## Literary shelf and paused news
The newsstand navigation now opens Stories for today & tomorrow. The old #newsstand anchor remains compatible with existing bookmarks. Literary selection is editorial, not daily or automatically generated.

The newspaper workflow has no schedule or push trigger and no publishing permissions. Manual runs display a paused notice only. Previous edition files and feed utilities remain in source as historical material; the café no longer fetches or displays them. To restore daily news later, make an explicit editorial and configuration change.

## Current boundaries
No live multi-user chat, human booking, or AI model connection. Tables offer private reflection. Notebook text is stored only in this browser, not in CRM, and is not sent to staff or AI. Fixed prompts and AI-assisted original fiction are labeled.

## Deployment and verification
https://more-open-bookish-storefront.pages.dev/
The shop and customer desk use the same existing APIs. wrangler.json owns the production D1 binding; preview has no database binding. The original FastAPI backend remains available locally.

CI runs the 16 Python and 14 adapter regressions plus five retained feed tests, checks both browser scripts, and builds Pages. Browser checks should cover the four coffee choices, reading links and reflection buttons, absence of headlines, notebook persistence, and shop/CRM navigation.

## Notepad and drawpad
The private notebook offers Notepad and Drawpad tabs. Text and editable drawing strokes save separately in browser local storage only when Save is selected. Previous text notes are preserved. Download exports a text file or PNG; the PNG does not retain editable stroke history.

The canvas supports mouse, touch, stylus and keyboard drawing. Space toggles the pen; arrow keys move or draw, Shift increases the step. Pen, eraser, colors, width, undo, redo and reversible clearing are available. Drawing limits bound local storage use; quota failures show a download alternative. It is one notepad and one drawing per browser, without account or cross-device sync. Clearing browser storage removes saved work.

Six model tests cover serialization, clear/undo/redo, branching history, validation, input copying, and limits.

## Blue palette and resident cats
UN-style sky blue is #009EDB; darker #00658F supports readable buttons and text. The current Mama & Seven source inspected during this change has an earthy palette rather than a matching blue token, so this shade is an explicit design choice rather than a claimed exact match.

Tig and Nala cycle through watching birds, stretching, chasing, a playful tussle, grooming, and napping inside their own stage. They do not cover or intercept notebook controls. The pause buttons share the existing saved motion preference; reduced-motion settings suppress animation. Cat actions pause while the page is hidden.

## Personal corners and companions
Residents include Tig and Nala, plus Mama and puppies Comet, Reborn, and Night. Visitors can name up to eight additional cat or dog companions, including puppies. Companions are browser-local, not shared presence or public profiles. Names render as text, without HTML interpretation. Removing a companion has an Undo option.

Make this space yours remembers the café mood (sky, cream, evening), reading size, and companion visibility. Make it quiet turns off audio and pauses companion animations. This is a direct preference panel, not an AI agent; no model service or paid API is connected. Four pet model tests cover residents, saved identities, validation, and limits.
