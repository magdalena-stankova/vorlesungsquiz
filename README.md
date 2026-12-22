# Vorlesungsquiz

`site/` is the generated page. Its questions and diagrams are encrypted. `worker.js` serves it and stores one encrypted progress record.

Cloudflare publishes every push to `main`. Do not edit `site/` or `wrangler.jsonc` by hand, because the next build replaces them.
