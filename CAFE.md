# More Open Bookish coffee house
A little company. An open book.

## Available now
- Café home with animated resident cats, reduced-motion support, and a pause control.
- Espresso, house blend, seasonal blend, and Arabica virtual cups; no purchase required.
- Opt-in, synthesized waterfall, fire, birds, cat calls, and café hum. These are illustrative browser sounds, not recordings. No autoplay; switching browser tabs stops sound.
- Three private reflection tables, a browser-local notebook saved on request, and fixed reflection prompts.
- Six Open Book concept cards to bring into a notebook.
- More Open Bookish Times: source-linked, dated RSS headlines and a permanent edition archive.
- Original shop, bag, accounts, order processing, customer records, notes, order management, and inventory.

## Daily paper
The newspaper workflow runs at 10:17 UTC daily, on manual dispatch, and when its publisher or workflow changes. GitHub scheduled runs are best effort and may be delayed; scheduled workflows in inactive public repositories may be disabled by GitHub. Enable them again in Actions if needed.

It collects at most two recent, dated headlines per source from UN News, NASA, and Wikimedia Diff. Titles are shortened to 11 words, link to the publisher, and are not AI summaries. Publication dates and retrieval time are shown. Events currently link to organizers' calendars; event listings are not automatically curated.

An edition is named by UTC date, written only once, committed into static/news/editions/, and indexed by date. Returning later the same day does not rewrite it. If all sources fail, the job fails and preserves the last available edition. Partial failure is visible. Editors may append correction notes to an edition's corrections array rather than silently changing its original headlines.

The workflow validates feeds and builds the site before committing. It needs repository contents: write only to publish these edition files. It stores no credentials or API keys in source. Cloudflare's Git integration deploys updates; review Actions and Pages status if a new edition is late.

## Intentionally not represented as finished
There is no live multi-user chat, presence count, human booking, or AI model connection. Table prompts are private reflections, not messages sent to other visitors. A notebook stays in browser storage and is not part of the staff CRM. It does not follow you between devices. Avoid sensitive notes on shared devices.

Next increments: shared rooms with identified human/AI speakers, explicit invitations and consent for assistance, moderation/reporting controls, and optional member projects and gatherings. Choose identity, retention, and service costs before adding these integrations.

## Deployment
The hosted edition is https://more-open-bookish-storefront.pages.dev/.
wrangler.json is the source of truth for its production D1 binding; preview deployments have no database binding. For a different Cloudflare account, provision a database, run cloudflare/schema.sql, and replace the production database identifiers. The original FastAPI backend remains the local coursework implementation.

## Verification
The existing 16 Python and 14 hosted-adapter tests remain. Five feed tests cover source boundaries, dates, duplicate entries, title limits, and Atom feeds. CI checks both browser scripts and builds the complete Pages output. Live browser checks should cover café navigation, sound start/stop, notebook persistence, news archives, and a shopper order appearing in CRM.
