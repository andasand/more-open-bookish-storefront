# More Open Bookish coffee house
A little company. An open book.

## Available now
- Animated cats, reduced-motion support, and a pause control.
- Ethiopian Arabica, Sumatran Robusta, Italian-style Espresso, and Guatemalan House Blend. Virtual cups are free; espresso describes preparation rather than Italian-grown beans.
- Opt-in synthesized waterfall, fire, birds, cat calls, and café hum. No autoplay; switching tabs stops sound.
- Three private reflection tables, a browser-local notebook saved on request, and fixed reflection prompts.
- Six Open Book concept cards.
- An unhurried literary shelf with The Paris Review interviews/essays, a Ray Bradbury collection link, and session selections of public-domain poems and fables. External links go to original publishers or the official author site; access may vary. Do not reproduce copyrighted story texts without permission.
- Original storefront and integrated customer desk, including orders, customer notes, and inventory.

## Literary shelf and paused news
The newsstand navigation now opens Stories for today & tomorrow. The old #newsstand anchor remains compatible with existing bookmarks. Literary selection is editorial, not daily or automatically generated.

The newspaper workflow has no schedule or push trigger and no publishing permissions. Manual runs display a paused notice only. Previous edition files and feed utilities remain in source as historical material; the café no longer fetches or displays them. To restore daily news later, make an explicit editorial and configuration change.

## Current boundaries
No live multi-user chat, human booking, or AI model connection. Tables offer private reflection. Notebook text is stored only in this browser, not in CRM, and is not sent to staff or AI. Fixed reflection prompts are labeled; literary texts credit their authors and source editions.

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
Tig and Nala are the visible café residents. The family display and visitor companion form are currently removed to keep the café simpler. The companion module is not loaded. Its implementation remains in the repository for possible future use; saved visitor companion data is left untouched in browser storage.

The personal mood/color/reading-size panel is also on hold; the café uses its default UN-style blue. The preference module is not loaded and previous browser preferences are left untouched but are not applied. Sound controls and the resident-cat pause control remain available, along with the notepad, drawpad, literary shelf, storefront and customer management portal.

## Thirty-minute glass coffee cup
A compact bottom-right cup drains over thirty minutes of elapsed wall-clock time. It begins on the first café visit. Selecting a coffee or pressing Refill creates a fresh cup. The start time is saved locally so reloads and background tabs do not reset the progress; it remains empty until the visitor refills. It can be minimized while the timer continues.

The SVG fill and countdown update once a second. Reduced-motion preferences turn off visual transitions and steam animation. Four timing tests verify full/half/empty levels, reload continuity, refill behavior, and invalid saved clocks. No backend, purchase, payment, or notification is involved.

## Fictional demo visits
The Demo visits button opens two explicitly fictional sample profiles, Maya Chen and Leo Martins. Each has virtual coffee orders, a saved notepad, a vector drawing, a scripted reading list, and a visit timeline. Replay scripted visit walks through the sample events and saves that profile's finished snapshot in browser storage.

These are not real registered customers, actual external reading measurements, or live visitor counts. The records use their own storage key, openbook-cafe-fictional-visits, and never overwrite personal notes, personal drawings, the live coffee clock, or backend customer records. External links remain publisher links; a scripted read status does not prove somebody opened or finished a publisher's article. Four model tests cover separate identities, saved data, replay isolation, and invalid records.

## Poems and stories for each session
The original AI-assisted café fiction is replaced with a session reading shelf. The first selection includes Emily Dickinson's Hope is the thing with feathers. Three Dickinson poems and two Aesop fables rotate locally; complete texts use the attributed early public-domain editions linked on each card. Punctuation follows those editions and can differ from later collections. The Paris Review and Bradbury links remain.

A reading session is scoped to the tab and remains stable through refreshes. A new tab session, or a return after thirty minutes away, advances both poem and story without immediately repeating either. Visible-tab heartbeats keep a long reading visit stable. Nothing switches mid-reading on a clock while the tab is visible. Selection state is separate from personal notes, drawings, coffee clocks, and fictional demo profiles.

Five model tests cover first selection, refresh stability, rotation through the collection, idle expiry and corrupt storage. The fictional Maya demo now reads Dickinson instead of the retired café story. Stored outdated demo examples are regenerated if their retired reading id is no longer valid; personal work is untouched.
