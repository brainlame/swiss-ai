# Mobile-first layout review

The shared phone layout now lives in `src/responsive.css`, imported after component styles. Larger screens opt into wider layouts through `min-width` breakpoints rather than defining the starting layout. Existing accounts, evidence, votes, comments, curation and topic generation are unchanged; no migrations or new environment settings are required.

Changes:

- Consistent 16px phone gutters, readable type and a shorter header/bottom navigation with safe-area spacing.
- A single-column homepage with a smaller complete illustration, full-width primary actions, compact starter examples and comfortably spaced Charter articles.
- Expandable **Explore topics** on phones, initially expanded on desktop. The open/closed preference stays in this browser tab; topic paging/selection remains in navigation snapshots. This UI preference stores no chat content or evidence.
- Search spans the full width. Sort and Topic stack on 320px phones, share a row from 360px, and sit beside search on wider screens. Short issue descriptions are no longer repeated beneath their identical headings.
- Single-column issue details through tablet widths; the reference sidebar appears only from 1024px. Conversation bubbles, screenshot grids, vote controls, comments and replies fit the available width.
- Full-width phone form actions, readable 16px inputs, bounded confirmation dialogs and an account popover that fits the viewport.
- Chat heading/actions, message spacing and Send controls fit narrow phones. The existing visual-viewport keyboard handling and temporary conversation lifecycle are retained.
- Existing keyboard focus, theme selection, tutorial highlights and all authorization boundaries remain in place.

Review captures use only disposable synthetic accounts and issues. Phone, tablet and desktop browser checks cover 320, 390, 430, 768 and 1440px widths, with light/dark themes represented. See `VERIFICATION.md` for the final checks and their limits.

## Screenshots

![Homepage on a 320px phone](mobile-screenshots/home-320.png)

![All Issues on a 430px phone](mobile-screenshots/issues-430.png)

![Chatbot on a 390px phone, dark mode](mobile-screenshots/chat-390-dark.png)

![Submission form on a 320px phone](mobile-screenshots/form-320.png)

![Discussion on a 390px phone, dark mode](mobile-screenshots/discussion-390-dark.png)

## Verification

Passed 135 responsive browser scenarios across the five screen sizes above, including the existing chatbot, tutorial, curation/moderation, live topic and issue-browsing interactions. Formatting, TypeScript/Svelte (zero diagnostics), 148 unit tests and Node/Vercel production builds also passed. These are browser-emulated sizes using disposable fixtures, not physical-device or hosted-service smoke tests. No production data was changed.
