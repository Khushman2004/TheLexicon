# The Lexicon: Product Concept

## One-sentence idea

The Lexicon is a personal knowledge and reading workspace where people collect ideas, connect them to what they read, revisit them through lightweight study, and optionally share their work with a community.

## The problem it addresses

Useful ideas tend to get scattered: a word in one note-taking app, a book review somewhere else, a quote in a document, and a conversation in a social feed. The Lexicon brings those activities into one connected flow.

It is for readers, writers, students, and curious people who want to:

- Keep vocabulary, phrases, references, and creative ideas in one place.
- Remember where an idea came from, especially which book, paper, or article prompted it.
- Return to important ideas instead of letting them disappear into an archive.
- Decide what stays private and what they want to share with other readers.

## The central product loop

**Collect → connect → reflect → remember → share**

1. **Collect:** Save a word, phrase, poem, research idea, or reading item to a library.
2. **Connect:** Organize the item in a model or attach it to a book, paper, or article.
3. **Reflect:** Track reading progress and develop notes using structured blocks.
4. **Remember:** Turn words and phrases into study cards and revisit them over time.
5. **Share:** Make selected libraries discoverable, follow readers, join communities, chat, or publish a post.

Sharing is optional. The private library is the personal workspace; the social and publishing features extend it when the user chooses.

## How to think about the library

The product has a simple hierarchy:

```text
Person
└── Library (a shelf or workspace)
    ├── Words
    ├── Phrases & idioms
    ├── Reading spaces (books, papers, articles)
    │   ├── Words collected while reading
    │   ├── Phrases collected while reading
    │   └── Custom theories and questions
    ├── Poetry & drama
    └── Custom research
```

- A **person** can own multiple libraries for different purposes.
- A **library** is a container, such as a private notebook or a public reading shelf.
- A **model** is a way to organize entries inside a library.
- An **entry** is an individual item, such as a word, poem, or book.
- A **reading space** is a book, paper, or article with its own progress and context-specific notes.

This distinction lets someone keep, for example, a general vocabulary library separate from a research project without losing the connection between a newly learned word and the book where it appeared.

## The main areas of the application

### Personal libraries

Users create multiple libraries, organize different kinds of entries, and search or edit their material. Libraries and individual models can be private or public. A public library or model is discoverable to signed-in readers only when the relevant visibility settings allow it.

### Reading spaces and notes

Books, papers, and articles are treated as reading spaces rather than just titles in a list. A reader can track status and percentage complete, add a rating or review, and capture words, phrases, and theories in sections belonging to that reading item.

Notes support ordered blocks such as headings, paragraphs, bullets, checklists, quotes, and callouts. Each library collection has a useful starter note template that can be chosen while adding an entry; users can also save and reuse their own note templates. Saving notes records a revision snapshot.

### AI practice and learning

AI Practice brings together a deterministic library vocabulary quiz, spaced-repetition review, and written or optional voice conversation practice. The quiz asks for a saved word or phrase based on its library note and checks the answer against the entry title in the browser; it does not depend on AI inference. Study cards turn a user's own words and phrases into recall prompts; users reveal a definition, grade recall, set a daily target, and see due cards and review streaks. This is a lightweight study feature, not a full language course or lesson authoring system.

### AI communication practice

The user selects a personal library to load; the browser retrieves relevant entries locally and supplies excerpts as context to a small open-weight language model running on the user's WebGPU-capable device. No AI API key or hosted inference service is required, and chat/library excerpts are not sent to an AI backend. A deterministic writing checker marks a limited set of common language issues in authored prose and can suggest close matches from the currently loaded library. Its hover explanations combine general guidance with library-specific context when available; these are fallible prompts to review, not a full grammar checker.

Model files are downloaded from Hugging Face on first use and cached by the browser. The device needs a modern WebGPU-capable browser and enough memory/storage for local inference. Browser speech recognition and speech synthesis availability and processing vary by browser; voice input may use the browser vendor's speech service.

### People and communities

Readers can find profiles, follow one another, explore public libraries, and save shelves for later. Owners can invite someone to request access to a private library and approve or decline that request. Communities add shared discussion, announcements, and community-contributed library entries.

Direct chat is intended for mutually-following users. Notifications surface relevant account and social activity.

### Publishing

Publishing is an in-app writing and reading feed. Authors can save drafts or publish posts for everyone, followers, or subscribers. Readers can discover creators, and posts can be reported for moderation.

Paid subscriptions are an optional extension, not a requirement for using the product. Real payments require Stripe configuration, creator onboarding, and a working webhook; seeded sample posts do not represent real subscriptions or charges.

## Example: one idea through the whole product

Imagine a reader finds an unfamiliar word while reading a novel:

1. They add the novel as a **Reading space** and update its reading progress.
2. They save the word in that reading space's **Words** section, preserving its source and context.
3. They add a definition or a reminder in a structured note.
4. They create a Learning card from the word and review it later.
5. They keep the reading library private, or make a selected library/model public.
6. If they want to discuss the idea, they can share a post, join a reading community, or talk with a mutual follower.

The value is the continuity between these steps: a saved item can become a note, then something remembered, and eventually something shared.

## What this product is—and is not

The Lexicon combines elements of personal knowledge management, reading logs, spaced repetition, and reader-oriented social publishing. It is not intended to replace every specialized tool in those categories.

- It is **more than a vocabulary list** because ideas can be connected to reading and revisited.
- It is **not a full Notion replacement**: the current notes are blocks attached to library entries, not an unrestricted workspace with arbitrary pages and databases.
- It is **not a Goodreads-scale catalog**: reading metadata is entered manually; there is no integrated external book catalog in the current flow.
- It is **not Duolingo**: learning focuses on cards made from a user's own library and conversational practice, not courses, lessons, or a full language curriculum.
- It is **not a newsletter delivery platform**: publishing is an in-app feed; email delivery is not implemented.
- Paid creator subscriptions depend on external Stripe setup and are not active merely because a sample post appears in the feed.

## Current product boundaries

The existing application provides the core library, reading, block-note, learning-card, local AI communication practice, profile, follow, community, chat, notification, and in-app publishing flows. Some larger product ideas still need additional work or providers:

- External book metadata lookup and import.
- Email verification, password recovery, and email/newsletter delivery.
- Note attachments, backlinks, and restoring an older revision.
- A public template marketplace; templates are currently built-in or private to the user who created them.
- More complete onboarding and discovery guidance.
- Higher-quality voice recognition that is private, offline, and consistent across browsers.
- Larger local AI models or richer coaching workflows for devices with more compute and memory.
- Configured and end-to-end tested Stripe Connect subscriptions.
- A production-ready moderation and administration process.

These are extensions to the core loop, not prerequisites for understanding or using the personal library and study flow. Local AI use has no per-request API charge, but requires compatible user hardware and a first-use model download; do not assume every deployment target/device supports WebGPU.

## How to try the concept locally

Load the local demo data with `npm run db:seed` from `Backend\LibraryService`, start the services and frontend following the root [README](./README.md), and sign in with:

```text
Email: demo@thelexicon.example.test
Password: LexiconDemo123!
```

Then open **A Reader's Shelf**, explore a reading space and its notes, practice a few cards in **Learning**, and see how the same ideas can travel into **Publishing** or a community. The seed credentials and public demo accounts are for local development only.
