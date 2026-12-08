SET XACT_ABORT ON;

BEGIN TRANSACTION;

DECLARE @PasswordHash NVARCHAR(256) = N'{{DEMO_PASSWORD_HASH}}';

DECLARE @SeedUsers TABLE
(
    Username NVARCHAR(32) NOT NULL PRIMARY KEY
);

INSERT INTO @SeedUsers (Username)
VALUES (N'lexicon_demo'), (N'maya_reads'), (N'arun_writes'), (N'elena_poetry');

INSERT INTO dbo.Users (Username, Email, PasswordHash, FullName, Bio, AvatarUrl, IsPublic)
SELECT seed.Username, seed.Email, @PasswordHash, seed.FullName, seed.Bio, seed.AvatarUrl, 1
FROM
(
    VALUES
        (N'lexicon_demo', N'demo@thelexicon.example.test', N'Lexicon Demo', N'A reader collecting useful words, quotations, and ideas.', N'https://i.pravatar.cc/160?img=12'),
        (N'maya_reads', N'maya@thelexicon.example.test', N'Maya Chen', N'Book notes, nature writing, and the occasional new word.', N'https://i.pravatar.cc/160?img=47'),
        (N'arun_writes', N'arun@thelexicon.example.test', N'Arun Patel', N'Practicing the craft of fiction and keeping a notebook of phrases.', N'https://i.pravatar.cc/160?img=11'),
        (N'elena_poetry', N'elena@thelexicon.example.test', N'Elena Rivera', N'Poetry, drama, and small observations from everyday life.', N'https://i.pravatar.cc/160?img=44')
) AS seed (Username, Email, FullName, Bio, AvatarUrl)
WHERE NOT EXISTS
(
    SELECT 1 FROM dbo.Users AS existing WHERE existing.Username = seed.Username
);

INSERT INTO dbo.Libraries (UserId, LibraryIndex, Name)
SELECT u.Id, 1, N'My Library'
FROM dbo.Users AS u
INNER JOIN @SeedUsers AS seed ON seed.Username = u.Username
WHERE NOT EXISTS
(
    SELECT 1 FROM dbo.Libraries AS existing
    WHERE existing.UserId = u.Id AND existing.LibraryIndex = 1
);

INSERT INTO dbo.Libraries (UserId, LibraryIndex, Name, IsPublic)
SELECT u.Id, 2, N'A Reader''s Shelf', 1
FROM dbo.Users AS u
INNER JOIN @SeedUsers AS seed ON seed.Username = u.Username
WHERE NOT EXISTS
(
    SELECT 1 FROM dbo.Libraries AS existing
    WHERE existing.UserId = u.Id AND existing.LibraryIndex = 2
);

INSERT INTO dbo.LibraryModels (LibraryId, ModelKey, IsPublic)
SELECT l.Id, model.ModelKey, 1
FROM dbo.Libraries AS l
INNER JOIN dbo.Users AS u ON u.Id = l.UserId
INNER JOIN @SeedUsers AS seed ON seed.Username = u.Username
CROSS JOIN
(
    VALUES (N'words'), (N'phrases'), (N'reading-spaces'), (N'poetry'), (N'research')
) AS model (ModelKey)
WHERE l.LibraryIndex = 2
  AND NOT EXISTS
  (
      SELECT 1 FROM dbo.LibraryModels AS existing
      WHERE existing.LibraryId = l.Id AND existing.ModelKey = model.ModelKey
  );

INSERT INTO dbo.LibraryEntries (LibraryId, EntryType, Title, Content, Url)
SELECT l.Id, seed.EntryType, seed.Title, seed.Content, seed.Url
FROM
(
    VALUES
        (N'lexicon_demo', N'WORD', N'serendipity', N'The happy accident of finding something valuable while looking for something else.', CAST(NULL AS NVARCHAR(2048))),
        (N'lexicon_demo', N'PHRASE', N'Pay attention', N'A reminder to notice what is happening before deciding what it means.', CAST(NULL AS NVARCHAR(2048))),
        (N'lexicon_demo', N'IDIOM', N'turn over a new leaf', N'To make a fresh start or change one''s behavior for the better.', CAST(NULL AS NVARCHAR(2048))),
        (N'lexicon_demo', N'BOOK', N'The Dispossessed', N'Ursula K. Le Guin. Notes on language, community, and imagined worlds.', N'https://en.wikipedia.org/wiki/The_Dispossessed'),
        (N'lexicon_demo', N'ARTICLE', N'How to Keep a Notebook', N'A short reading space for collecting observations and ideas.', N'https://example.com/notebook'),
        (N'lexicon_demo', N'POEM', N'Instructions for a Rainy Morning', N'Listen for the quiet rhythm of the city before the day begins.', CAST(NULL AS NVARCHAR(2048))),
        (N'lexicon_demo', N'POETIC_DEVICE', N'Enjambment', N'When a line continues into the next without terminal punctuation.', CAST(NULL AS NVARCHAR(2048))),
        (N'lexicon_demo', N'THEORY', N'Useful questions', N'What surprised me? What do I want to remember? What should I look up next?', CAST(NULL AS NVARCHAR(2048))),
        (N'maya_reads', N'WORD', N'palimpsest', N'Something reused or altered while still bearing traces of its earlier form.', CAST(NULL AS NVARCHAR(2048))),
        (N'maya_reads', N'BOOK', N'Braiding Sweetgrass', N'Robin Wall Kimmerer. Notes on reciprocity, plants, and attention.', N'https://en.wikipedia.org/wiki/Braiding_Sweetgrass'),
        (N'maya_reads', N'ARTICLE', N'Field Notes from the Garden', N'Observations gathered over a slow afternoon outdoors.', N'https://example.com/field-notes'),
        (N'arun_writes', N'WORD', N'halcyon', N'Calm, peaceful, and happy; often used of an idealized past.', CAST(NULL AS NVARCHAR(2048))),
        (N'arun_writes', N'PHRASE', N'In medias res', N'Beginning a story in the middle of the action.', CAST(NULL AS NVARCHAR(2048))),
        (N'arun_writes', N'BOOK', N'The Art of Fiction', N'John Gardner. Notes on craft, detail, and the fictional dream.', N'https://en.wikipedia.org/wiki/John_Gardner_(American_writer)'),
        (N'elena_poetry', N'WORD', N'susurrus', N'A soft whispering or rustling sound.', CAST(NULL AS NVARCHAR(2048))),
        (N'elena_poetry', N'POEM', N'Blue Hour', N'A draft about the moment between daylight and night.', CAST(NULL AS NVARCHAR(2048))),
        (N'elena_poetry', N'PLAY', N'A Room of One''s Own', N'Reading notes on voice, space, and creative independence.', CAST(NULL AS NVARCHAR(2048))),
        (N'elena_poetry', N'BOOK', N'Selected Poems', N'A reading space for poems and their marginal notes.', CAST(NULL AS NVARCHAR(2048))),
        (N'elena_poetry', N'POETIC_DEVICE', N'Assonance', N'The repetition of similar vowel sounds in nearby words.', CAST(NULL AS NVARCHAR(2048)))
) AS seed (Username, EntryType, Title, Content, Url)
INNER JOIN dbo.Users AS u ON u.Username = seed.Username
INNER JOIN dbo.Libraries AS l ON l.UserId = u.Id AND l.LibraryIndex = 2
WHERE NOT EXISTS
(
    SELECT 1 FROM dbo.LibraryEntries AS existing
    WHERE existing.LibraryId = l.Id
      AND existing.EntryType = seed.EntryType
      AND existing.Title = seed.Title
      AND existing.ParentEntryId IS NULL
);

INSERT INTO dbo.LibraryEntries (LibraryId, EntryType, Title, Content, Url)
SELECT l.Id, seed.EntryType, seed.Title, seed.Content, seed.Url
FROM
(
    VALUES
        (N'lexicon_demo', 1, N'WORD', N'luminous', N'Giving off or reflecting light; clear and inspiring.', CAST(NULL AS NVARCHAR(2048))),
        (N'lexicon_demo', 1, N'WORD', N'interstice', N'A small intervening space or pause between things.', CAST(NULL AS NVARCHAR(2048))),
        (N'lexicon_demo', 1, N'PHRASE', N'hold space', N'To make room for someone to experience something without rushing to fix it.', CAST(NULL AS NVARCHAR(2048))),
        (N'lexicon_demo', 1, N'IDIOM', N'read between the lines', N'To understand meaning that is implied rather than directly stated.', CAST(NULL AS NVARCHAR(2048))),
        (N'lexicon_demo', 1, N'RESEARCH', N'Questions for a field study', N'What changed? Who benefits? Which voices are missing from the record?', CAST(NULL AS NVARCHAR(2048))),
        (N'lexicon_demo', 1, N'CUSTOM_MODEL', N'Places I want to remember', N'A custom collection model for places, sensory details, and the stories attached to them.', CAST(NULL AS NVARCHAR(2048))),
        (N'lexicon_demo', 1, N'PLAY', N'A Small Weather', N'An original short-play idea about two neighbors learning one another''s routines.', CAST(NULL AS NVARCHAR(2048))),
        (N'lexicon_demo', 2, N'WORD', N'ephemeral', N'Lasting for a very short time; brief and passing.', CAST(NULL AS NVARCHAR(2048))),
        (N'lexicon_demo', 2, N'PHRASE', N'by and large', N'On the whole; generally speaking.', CAST(NULL AS NVARCHAR(2048))),
        (N'lexicon_demo', 2, N'BOOK', N'The Left Hand of Darkness', N'Ursula K. Le Guin. A reading space for tracking progress and collecting questions.', N'https://en.wikipedia.org/wiki/The_Left_Hand_of_Darkness'),
        (N'lexicon_demo', 2, N'PAPER', N'The Ecology of Attention', N'A sample research paper reading space with a source URL and room for notes.', N'https://example.org/ecology-of-attention'),
        (N'lexicon_demo', 2, N'ARTICLE', N'A Practice of Noticing', N'A sample article reading space for testing progress tracking and structured notes.', N'https://example.org/practice-of-noticing'),
        (N'lexicon_demo', 2, N'POEM', N'Instructions for a Rainy Morning', N'Listen for the quiet rhythm of the city before the day begins.', CAST(NULL AS NVARCHAR(2048))),
        (N'lexicon_demo', 2, N'RESEARCH', N'Attention and the everyday', N'Collect questions, sources, and observations for a small research project.', CAST(NULL AS NVARCHAR(2048)))
) AS seed (Username, LibraryIndex, EntryType, Title, Content, Url)
INNER JOIN dbo.Users AS u ON u.Username = seed.Username
INNER JOIN dbo.Libraries AS l ON l.UserId = u.Id AND l.LibraryIndex = seed.LibraryIndex
WHERE NOT EXISTS
(
    SELECT 1 FROM dbo.LibraryEntries AS existing
    WHERE existing.LibraryId = l.Id
      AND existing.EntryType = seed.EntryType
      AND existing.Title = seed.Title
      AND existing.ParentEntryId IS NULL
);

INSERT INTO dbo.LibraryEntries (LibraryId, ParentEntryId, EntryType, Title)
SELECT l.Id, book.Id, section.EntryType, section.Title
FROM dbo.Libraries AS l
INNER JOIN dbo.Users AS u ON u.Id = l.UserId
INNER JOIN @SeedUsers AS seedUser ON seedUser.Username = u.Username
INNER JOIN dbo.LibraryEntries AS book
    ON book.LibraryId = l.Id AND book.EntryType IN (N'BOOK', N'PAPER', N'ARTICLE')
CROSS JOIN
(
    VALUES
        (N'WORDS_SECTION', N'Words'),
        (N'PHRASES_SECTION', N'Phrases'),
        (N'THEORIES_SECTION', N'Custom theories')
) AS section (EntryType, Title)
WHERE l.LibraryIndex = 2
  AND NOT EXISTS
  (
      SELECT 1 FROM dbo.LibraryEntries AS existing
      WHERE existing.LibraryId = l.Id
        AND existing.ParentEntryId = book.Id
        AND existing.EntryType = section.EntryType
  );

INSERT INTO dbo.LibraryEntries (LibraryId, ParentEntryId, EntryType, Title, Content)
SELECT l.Id, section.Id, seed.EntryType, seed.Title, seed.Content
FROM
(
    VALUES
          (N'lexicon_demo', N'The Left Hand of Darkness', N'WORDS_SECTION', N'WORD', N'kemmer', N'A recurring term in the novel; save unfamiliar words here while reading.'),
          (N'lexicon_demo', N'The Left Hand of Darkness', N'PHRASES_SECTION', N'PHRASE', N'a question of loyalty', N'A theme to trace across the characters and their choices.'),
          (N'lexicon_demo', N'The Ecology of Attention', N'WORDS_SECTION', N'WORD', N'salience', N'The quality of standing out or being especially noticeable.'),
          (N'lexicon_demo', N'The Ecology of Attention', N'PHRASES_SECTION', N'PHRASE', N'attention economy', N'A phrase for the competition to capture and hold human attention.'),
          (N'lexicon_demo', N'A Practice of Noticing', N'WORDS_SECTION', N'WORD', N'ordinary', N'An idea worth challenging: the everyday can still be remarkable.')
) AS seed (Username, ReadingTitle, SectionType, EntryType, Title, Content)
INNER JOIN dbo.Users AS u ON u.Username = seed.Username
INNER JOIN dbo.Libraries AS l ON l.UserId = u.Id AND l.LibraryIndex = 2
INNER JOIN dbo.LibraryEntries AS readingSpace
    ON readingSpace.LibraryId = l.Id
   AND readingSpace.Title = seed.ReadingTitle
   AND readingSpace.EntryType IN (N'BOOK', N'PAPER', N'ARTICLE')
INNER JOIN dbo.LibraryEntries AS section
    ON section.LibraryId = l.Id
   AND section.ParentEntryId = readingSpace.Id
   AND section.EntryType = seed.SectionType
WHERE NOT EXISTS
(
    SELECT 1 FROM dbo.LibraryEntries AS existing
    WHERE existing.LibraryId = l.Id
        AND existing.ParentEntryId = section.Id
        AND existing.EntryType = seed.EntryType
        AND existing.Title = seed.Title
);

INSERT INTO dbo.LibraryEntries (LibraryId, ParentEntryId, EntryType, Title, Content)
SELECT l.Id, section.Id, seed.EntryType, seed.Title, seed.Content
FROM
(
    VALUES
        (N'lexicon_demo', N'The Dispossessed', N'WORDS_SECTION', N'WORD', N'ambiguous', N'Open to more than one interpretation.'),
        (N'lexicon_demo', N'The Dispossessed', N'PHRASES_SECTION', N'PHRASE', N'Walls are doors', N'A note to revisit the novel''s recurring image.'),
        (N'lexicon_demo', N'The Dispossessed', N'THEORIES_SECTION', N'THEORY', N'Freedom and responsibility', N'How does the book balance individual freedom with obligations to others?'),
        (N'maya_reads', N'Braiding Sweetgrass', N'WORDS_SECTION', N'WORD', N'reciprocity', N'A mutual exchange; giving and receiving in return.'),
        (N'maya_reads', N'Braiding Sweetgrass', N'PHRASES_SECTION', N'PHRASE', N'honorable harvest', N'A set of practices for taking respectfully and giving back.'),
        (N'arun_writes', N'The Art of Fiction', N'WORDS_SECTION', N'WORD', N'vivid', N'Producing powerful feelings or strong, clear images.'),
        (N'arun_writes', N'The Art of Fiction', N'PHRASES_SECTION', N'PHRASE', N'significant detail', N'A concrete detail that carries meaning beyond itself.'),
        (N'elena_poetry', N'Selected Poems', N'WORDS_SECTION', N'WORD', N'afterglow', N'A lingering light or feeling after the source has gone.')
) AS seed (Username, BookTitle, SectionType, EntryType, Title, Content)
INNER JOIN dbo.Users AS u ON u.Username = seed.Username
INNER JOIN dbo.Libraries AS l ON l.UserId = u.Id AND l.LibraryIndex = 2
INNER JOIN dbo.LibraryEntries AS book
    ON book.LibraryId = l.Id AND book.Title = seed.BookTitle AND book.EntryType = N'BOOK'
INNER JOIN dbo.LibraryEntries AS section
    ON section.LibraryId = l.Id
   AND section.ParentEntryId = book.Id
   AND section.EntryType = seed.SectionType
WHERE NOT EXISTS
(
    SELECT 1 FROM dbo.LibraryEntries AS existing
    WHERE existing.LibraryId = l.Id
      AND existing.ParentEntryId = section.Id
      AND existing.EntryType = seed.EntryType
      AND existing.Title = seed.Title
);

INSERT INTO dbo.UserFollows (FollowerUserId, FollowedUserId)
SELECT follower.Id, followed.Id
FROM
(
    VALUES
        (N'lexicon_demo', N'maya_reads'),
        (N'maya_reads', N'lexicon_demo'),
        (N'lexicon_demo', N'arun_writes'),
        (N'arun_writes', N'lexicon_demo'),
        (N'lexicon_demo', N'elena_poetry'),
        (N'elena_poetry', N'lexicon_demo'),
        (N'maya_reads', N'elena_poetry'),
        (N'elena_poetry', N'maya_reads')
) AS seed (FollowerUsername, FollowedUsername)
INNER JOIN dbo.Users AS follower ON follower.Username = seed.FollowerUsername
INNER JOIN dbo.Users AS followed ON followed.Username = seed.FollowedUsername
WHERE NOT EXISTS
(
    SELECT 1 FROM dbo.UserFollows AS existing
    WHERE existing.FollowerUserId = follower.Id
      AND existing.FollowedUserId = followed.Id
);

INSERT INTO dbo.SavedLibraries (UserId, LibraryId)
SELECT viewer.Id, library.Id
FROM dbo.Users AS viewer
INNER JOIN dbo.Users AS owner ON owner.Username = N'maya_reads'
INNER JOIN dbo.Libraries AS library ON library.UserId = owner.Id AND library.LibraryIndex = 2
WHERE viewer.Username = N'lexicon_demo'
  AND NOT EXISTS
  (
      SELECT 1 FROM dbo.SavedLibraries AS existing
      WHERE existing.UserId = viewer.Id AND existing.LibraryId = library.Id
  );

INSERT INTO dbo.Communities (Name, Genre, Description, Privacy, OwnerUserId)
SELECT N'The Reading Room', N'Reading & writing',
       N'A friendly place to share reading notes, favorite words, and works in progress.',
       N'PUBLIC', owner.Id
FROM dbo.Users AS owner
WHERE owner.Username = N'maya_reads'
  AND NOT EXISTS
  (
      SELECT 1 FROM dbo.Communities AS existing
      WHERE existing.OwnerUserId = owner.Id AND existing.Name = N'The Reading Room'
  );

INSERT INTO dbo.CommunityMemberships (CommunityId, UserId, Role)
SELECT community.Id, member.Id,
       CASE WHEN member.Username = N'maya_reads' THEN N'OWNER' ELSE N'MEMBER' END
FROM dbo.Communities AS community
INNER JOIN dbo.Users AS owner ON owner.Id = community.OwnerUserId
CROSS JOIN @SeedUsers AS seedUser
INNER JOIN dbo.Users AS member ON member.Username = seedUser.Username
WHERE community.Name = N'The Reading Room'
  AND owner.Username = N'maya_reads'
  AND NOT EXISTS
  (
      SELECT 1 FROM dbo.CommunityMemberships AS existing
      WHERE existing.CommunityId = community.Id AND existing.UserId = member.Id
  );

INSERT INTO dbo.CommunityAnnouncements (CommunityId, AuthorUserId, Title, Body)
SELECT community.Id, owner.Id, N'Welcome to the Reading Room',
       N'Share a passage, a new word, or a question you are carrying from your latest read. Be generous with context and kind with feedback.'
FROM dbo.Communities AS community
INNER JOIN dbo.Users AS owner ON owner.Id = community.OwnerUserId
WHERE community.Name = N'The Reading Room'
  AND owner.Username = N'maya_reads'
  AND NOT EXISTS
  (
      SELECT 1 FROM dbo.CommunityAnnouncements AS existing
      WHERE existing.CommunityId = community.Id
        AND existing.Title = N'Welcome to the Reading Room'
  );

INSERT INTO dbo.CommunityChatMessages (CommunityId, SenderUserId, Body)
SELECT community.Id, sender.Id, seed.Body
FROM
(
    VALUES
        (N'maya_reads', N'Welcome, everyone! What are you reading this week?'),
        (N'lexicon_demo', N'I am collecting words from The Dispossessed. What a book to discuss together.'),
        (N'arun_writes', N'I brought a phrase from my notebook: start in the middle, then discover the beginning.')
) AS seed (Username, Body)
INNER JOIN dbo.Users AS sender ON sender.Username = seed.Username
INNER JOIN dbo.Users AS owner ON owner.Username = N'maya_reads'
INNER JOIN dbo.Communities AS community
    ON community.OwnerUserId = owner.Id AND community.Name = N'The Reading Room'
WHERE NOT EXISTS
(
    SELECT 1 FROM dbo.CommunityChatMessages AS existing
    WHERE existing.CommunityId = community.Id
      AND existing.SenderUserId = sender.Id
      AND existing.Body = seed.Body
);

INSERT INTO dbo.CommunitySharedLibraries
    (CommunityId, Name, Description, ModelKey, CreatedByUserId)
SELECT community.Id, N'Words Worth Keeping',
       N'Community-contributed vocabulary with definitions and reading context.',
       N'words', owner.Id
FROM dbo.Communities AS community
INNER JOIN dbo.Users AS owner ON owner.Id = community.OwnerUserId
WHERE community.Name = N'The Reading Room'
  AND owner.Username = N'maya_reads'
  AND NOT EXISTS
  (
      SELECT 1 FROM dbo.CommunitySharedLibraries AS existing
      WHERE existing.CommunityId = community.Id AND existing.ModelKey = N'words'
  );

INSERT INTO dbo.CommunitySharedLibraryEntries
    (LibraryId, ContributorUserId, EntryType, Title, Content)
SELECT library.Id, contributor.Id, seed.EntryType, seed.Title, seed.Content
FROM
(
    VALUES
        (N'maya_reads', N'WORD', N'liminal', N'Occupying a threshold or transitional space.'),
        (N'arun_writes', N'PHRASE', N'In medias res', N'Beginning a narrative in the middle of the action.')
) AS seed (Username, EntryType, Title, Content)
INNER JOIN dbo.Users AS contributor ON contributor.Username = seed.Username
INNER JOIN dbo.Users AS owner ON owner.Username = N'maya_reads'
INNER JOIN dbo.Communities AS community
    ON community.OwnerUserId = owner.Id AND community.Name = N'The Reading Room'
INNER JOIN dbo.CommunitySharedLibraries AS library
    ON library.CommunityId = community.Id AND library.ModelKey = N'words'
WHERE NOT EXISTS
(
    SELECT 1 FROM dbo.CommunitySharedLibraryEntries AS existing
    WHERE existing.LibraryId = library.Id AND existing.Title = seed.Title
);

INSERT INTO dbo.CommunityNotificationSettings (CommunityId, UserId, IsMuted)
SELECT community.Id, member.Id, 0
FROM dbo.Communities AS community
INNER JOIN dbo.Users AS owner ON owner.Id = community.OwnerUserId
INNER JOIN dbo.CommunityMemberships AS membership ON membership.CommunityId = community.Id
INNER JOIN dbo.Users AS member ON member.Id = membership.UserId
WHERE community.Name = N'The Reading Room'
  AND owner.Username = N'maya_reads'
  AND NOT EXISTS
  (
      SELECT 1 FROM dbo.CommunityNotificationSettings AS existing
      WHERE existing.CommunityId = community.Id AND existing.UserId = member.Id
  );

INSERT INTO dbo.ChatConversations (UserOneId, UserTwoId)
SELECT demo.Id, maya.Id
FROM dbo.Users AS demo
CROSS JOIN dbo.Users AS maya
WHERE demo.Username = N'lexicon_demo'
  AND maya.Username = N'maya_reads'
  AND demo.Id < maya.Id
  AND NOT EXISTS
  (
      SELECT 1 FROM dbo.ChatConversations AS existing
      WHERE existing.UserOneId = demo.Id AND existing.UserTwoId = maya.Id
  );

INSERT INTO dbo.ChatMessages (ConversationId, SenderUserId, Body)
SELECT conversation.Id, sender.Id, seed.Body
FROM
(
    VALUES
        (N'lexicon_demo', N'Hi Maya! I saved a few notes from The Dispossessed for the Reading Room.'),
        (N'maya_reads', N'Lovely. I have been collecting words from Braiding Sweetgrass. Let us compare notes!')
) AS seed (Username, Body)
INNER JOIN dbo.Users AS sender ON sender.Username = seed.Username
INNER JOIN dbo.Users AS demo ON demo.Username = N'lexicon_demo'
INNER JOIN dbo.Users AS maya ON maya.Username = N'maya_reads'
INNER JOIN dbo.ChatConversations AS conversation
    ON conversation.UserOneId = CASE WHEN demo.Id < maya.Id THEN demo.Id ELSE maya.Id END
   AND conversation.UserTwoId = CASE WHEN demo.Id < maya.Id THEN maya.Id ELSE demo.Id END
WHERE NOT EXISTS
(
    SELECT 1 FROM dbo.ChatMessages AS existing
    WHERE existing.ConversationId = conversation.Id
      AND existing.SenderUserId = sender.Id
      AND existing.Body = seed.Body
);

UPDATE conversation
SET LastMessageAt = latest.CreatedAt
FROM dbo.ChatConversations AS conversation
INNER JOIN dbo.Users AS demo ON demo.Username = N'lexicon_demo'
CROSS JOIN dbo.Users AS maya
CROSS APPLY
(
    SELECT MAX(message.CreatedAt) AS CreatedAt
    FROM dbo.ChatMessages AS message
    WHERE message.ConversationId = conversation.Id
) AS latest
WHERE maya.Username = N'maya_reads'
  AND conversation.UserOneId = CASE WHEN demo.Id < maya.Id THEN demo.Id ELSE maya.Id END
  AND conversation.UserTwoId = CASE WHEN demo.Id < maya.Id THEN maya.Id ELSE demo.Id END
  AND latest.CreatedAt IS NOT NULL;

INSERT INTO dbo.ChatRequests (RequesterUserId, RecipientUserId, Status)
SELECT requester.Id, recipient.Id, N'PENDING'
FROM dbo.Users AS requester
CROSS JOIN dbo.Users AS recipient
WHERE requester.Username = N'arun_writes'
  AND recipient.Username = N'lexicon_demo'
  AND NOT EXISTS
  (
      SELECT 1 FROM dbo.ChatRequests AS existing
      WHERE existing.RequesterUserId = requester.Id
        AND existing.RecipientUserId = recipient.Id
        AND existing.Status = N'PENDING'
  );

INSERT INTO dbo.Notifications
    (RecipientUserId, ActorUserId, Type, ConversationId, ChatRequestId, CommunityId, Details)
SELECT recipient.Id, actor.Id, seed.Type, seed.ConversationId, seed.ChatRequestId, seed.CommunityId, seed.Details
FROM
(
    SELECT N'maya_reads' AS Recipient, N'lexicon_demo' AS Actor, N'FOLLOW' AS Type,
           CAST(NULL AS INT) AS ConversationId, CAST(NULL AS INT) AS ChatRequestId,
           CAST(NULL AS INT) AS CommunityId, CAST(N'lexicon_demo followed you' AS NVARCHAR(256)) AS Details
    UNION ALL
    SELECT N'lexicon_demo', N'arun_writes', N'CHAT_REQUEST',
           NULL, request.Id, NULL, N'arun_writes sent you a chat request'
    FROM dbo.ChatRequests AS request
    INNER JOIN dbo.Users AS requester ON requester.Id = request.RequesterUserId
    INNER JOIN dbo.Users AS recipient ON recipient.Id = request.RecipientUserId
    WHERE requester.Username = N'arun_writes'
      AND recipient.Username = N'lexicon_demo'
      AND request.Status = N'PENDING'
    UNION ALL
    SELECT N'lexicon_demo', N'maya_reads', N'COMMUNITY_ACTIVITY',
           NULL, NULL, community.Id, N'Maya shared a welcome announcement'
    FROM dbo.Communities AS community
    INNER JOIN dbo.Users AS owner ON owner.Id = community.OwnerUserId
    WHERE community.Name = N'The Reading Room'
      AND owner.Username = N'maya_reads'
) AS seed
INNER JOIN dbo.Users AS recipient ON recipient.Username = seed.Recipient
INNER JOIN dbo.Users AS actor ON actor.Username = seed.Actor
WHERE NOT EXISTS
(
    SELECT 1 FROM dbo.Notifications AS existing
    WHERE existing.RecipientUserId = recipient.Id
      AND existing.ActorUserId = actor.Id
      AND existing.Type = seed.Type
      AND ISNULL(existing.Details, N'') = ISNULL(seed.Details, N'')
);

INSERT INTO dbo.ReadingProgress
    (UserId, EntryId, Status, ProgressPercent, Rating, Review, StartedAt, CompletedAt)
SELECT owner.Id, entry.Id, seed.Status, seed.ProgressPercent, seed.Rating, seed.Review,
       CASE WHEN seed.Status <> N'TO_READ' THEN DATEADD(DAY, -14, SYSDATETIMEOFFSET()) ELSE NULL END,
       CASE WHEN seed.Status = N'COMPLETED' THEN DATEADD(DAY, -3, SYSDATETIMEOFFSET()) ELSE NULL END
FROM
(
    VALUES
        (N'lexicon_demo', N'The Dispossessed', N'READING', 42, CAST(NULL AS TINYINT), CAST(NULL AS NVARCHAR(4000))),
        (N'lexicon_demo', N'The Left Hand of Darkness', N'TO_READ', 0, NULL, NULL),
        (N'lexicon_demo', N'How to Keep a Notebook', N'COMPLETED', 100, 5, N'A useful reminder that a notebook is a tool for noticing, not just recording.'),
        (N'maya_reads', N'Braiding Sweetgrass', N'COMPLETED', 100, 5, N'An inviting reading space for thinking about reciprocity and attention.'),
        (N'arun_writes', N'The Art of Fiction', N'READING', 67, NULL, NULL),
        (N'elena_poetry', N'Selected Poems', N'ON_HOLD', 25, NULL, NULL)
) AS seed (Username, EntryTitle, Status, ProgressPercent, Rating, Review)
INNER JOIN dbo.Users AS owner ON owner.Username = seed.Username
INNER JOIN dbo.Libraries AS library ON library.UserId = owner.Id AND library.LibraryIndex = 2
INNER JOIN dbo.LibraryEntries AS entry
    ON entry.LibraryId = library.Id
   AND entry.Title = seed.EntryTitle
   AND entry.EntryType IN (N'BOOK', N'PAPER', N'ARTICLE')
   AND entry.ParentEntryId IS NULL
WHERE NOT EXISTS
(
    SELECT 1 FROM dbo.ReadingProgress AS existing
    WHERE existing.UserId = owner.Id AND existing.EntryId = entry.Id
);

INSERT INTO dbo.LibraryEntryBlocks (EntryId, SortOrder, BlockType, Content)
SELECT entry.Id, seed.SortOrder, seed.BlockType, seed.Content
FROM
(
    VALUES
        (N'lexicon_demo', N'The Dispossessed', 0, N'HEADING', N'First impressions'),
        (N'lexicon_demo', N'The Dispossessed', 1, N'PARAGRAPH', N'I am reading this as a story about how ideals change when people have to live them together.'),
        (N'lexicon_demo', N'The Dispossessed', 2, N'QUOTE', N'Which parts of a society are made visible by the words it chooses?'),
        (N'lexicon_demo', N'The Dispossessed', 3, N'CHECKLIST', N'Return to the opening chapters after finishing the book.'),
        (N'lexicon_demo', N'A Practice of Noticing', 0, N'HEADING', N'Ideas to try'),
        (N'lexicon_demo', N'A Practice of Noticing', 1, N'BULLET', N'Write down one detail before explaining what it means.')
) AS seed (Username, EntryTitle, SortOrder, BlockType, Content)
INNER JOIN dbo.Users AS owner ON owner.Username = seed.Username
INNER JOIN dbo.Libraries AS library ON library.UserId = owner.Id AND library.LibraryIndex = 2
INNER JOIN dbo.LibraryEntries AS entry
    ON entry.LibraryId = library.Id AND entry.Title = seed.EntryTitle AND entry.ParentEntryId IS NULL
WHERE NOT EXISTS
(
    SELECT 1 FROM dbo.LibraryEntryBlocks AS existing
    WHERE existing.EntryId = entry.Id AND existing.SortOrder = seed.SortOrder
);

INSERT INTO dbo.LibraryEntryRevisions (EntryId, EditorUserId, Title, Content, BlocksJson)
SELECT entry.Id, owner.Id, entry.Title, entry.Content,
       N'[{"sortOrder":0,"type":"HEADING","content":"First impressions"},{"sortOrder":1,"type":"PARAGRAPH","content":"A first reading note, saved as a revision when the structured notes were updated."}]'
FROM dbo.Users AS owner
INNER JOIN dbo.Libraries AS library ON library.UserId = owner.Id AND library.LibraryIndex = 2
INNER JOIN dbo.LibraryEntries AS entry
    ON entry.LibraryId = library.Id
   AND entry.Title = N'The Dispossessed'
   AND entry.EntryType = N'BOOK'
   AND entry.ParentEntryId IS NULL
WHERE owner.Username = N'lexicon_demo'
  AND NOT EXISTS
  (
      SELECT 1 FROM dbo.LibraryEntryRevisions AS existing
      WHERE existing.EntryId = entry.Id
  );

INSERT INTO dbo.LibraryEntryTemplates (UserId, Name, BlocksJson)
SELECT owner.Id, N'Reading reflection',
       N'[{"type":"HEADING","content":"Key idea"},{"type":"PARAGRAPH","content":"What is the author asking me to notice?"},{"type":"QUOTE","content":"A passage to revisit"},{"type":"CHECKLIST","content":"One question to carry forward"}]'
FROM dbo.Users AS owner
WHERE owner.Username = N'lexicon_demo'
  AND NOT EXISTS
  (
      SELECT 1 FROM dbo.LibraryEntryTemplates AS existing
      WHERE existing.UserId = owner.Id AND existing.Name = N'Reading reflection'
  );

INSERT INTO dbo.LearningGoals (UserId, DailyTarget)
SELECT owner.Id, 5
FROM dbo.Users AS owner
WHERE owner.Username = N'lexicon_demo'
  AND NOT EXISTS
  (
      SELECT 1 FROM dbo.LearningGoals AS existing WHERE existing.UserId = owner.Id
  );

INSERT INTO dbo.LearningCards (UserId, SourceEntryId, DueAt)
SELECT owner.Id, entry.Id, DATEADD(DAY, -1, SYSDATETIMEOFFSET())
FROM
(
    VALUES
        (N'lexicon_demo', 1, N'serendipity'),
        (N'lexicon_demo', 1, N'luminous'),
        (N'lexicon_demo', 1, N'hold space'),
        (N'lexicon_demo', 1, N'interstice'),
        (N'lexicon_demo', 1, N'ephemeral'),
        (N'lexicon_demo', 2, N'by and large'),
        (N'maya_reads', 2, N'palimpsest'),
        (N'arun_writes', 2, N'halcyon'),
        (N'elena_poetry', 2, N'susurrus')
) AS seed (Username, LibraryIndex, EntryTitle)
INNER JOIN dbo.Users AS owner ON owner.Username = seed.Username
INNER JOIN dbo.Libraries AS library ON library.UserId = owner.Id AND library.LibraryIndex = seed.LibraryIndex
INNER JOIN dbo.LibraryEntries AS entry
    ON entry.LibraryId = library.Id
   AND entry.Title = seed.EntryTitle
   AND entry.EntryType IN (N'WORD', N'PHRASE', N'IDIOM')
WHERE NOT EXISTS
(
    SELECT 1 FROM dbo.LearningCards AS existing
    WHERE existing.UserId = owner.Id AND existing.SourceEntryId = entry.Id
);

INSERT INTO dbo.LearningReviews (CardId, UserId, Grade, ReviewedAt)
SELECT card.Id, owner.Id, days.Grade, days.ReviewedAt
FROM dbo.Users AS owner
INNER JOIN dbo.LearningCards AS card ON card.UserId = owner.Id
INNER JOIN dbo.LibraryEntries AS entry ON entry.Id = card.SourceEntryId
CROSS JOIN
(
    VALUES
        (N'GOOD', DATEADD(DAY, -2, SYSDATETIMEOFFSET())),
        (N'EASY', DATEADD(DAY, -1, SYSDATETIMEOFFSET())),
        (N'GOOD', SYSDATETIMEOFFSET())
) AS days (Grade, ReviewedAt)
WHERE owner.Username = N'lexicon_demo'
  AND entry.Title IN (N'serendipity', N'luminous', N'hold space', N'interstice', N'ephemeral')
  AND NOT EXISTS
  (
      SELECT 1 FROM dbo.LearningReviews AS existing
      WHERE existing.CardId = card.Id
        AND existing.UserId = owner.Id
        AND CONVERT(date, existing.ReviewedAt) = CONVERT(date, days.ReviewedAt)
  );

INSERT INTO dbo.PublicationPosts
    (AuthorUserId, Title, Body, Visibility, IsPaid, Status, PublishedAt)
SELECT author.Id, seed.Title, seed.Body, seed.Visibility, seed.IsPaid, seed.Status,
       CASE WHEN seed.Status = N'PUBLISHED'
         THEN DATEADD(DAY, -seed.DaysAgo, SYSDATETIMEOFFSET()) ELSE NULL END
FROM
(
    VALUES
        (N'lexicon_demo', N'Why I keep a word garden', N'I used to think collecting words meant memorizing definitions. Now I think of it as keeping small doors open: each word helps me notice something I might otherwise pass by.', N'PUBLIC', 0, N'PUBLISHED', 5),
        (N'lexicon_demo', N'Questions from my current read', N'A draft for a future post: what does it mean for a community to make room for disagreement?', N'PUBLIC', 0, N'DRAFT', 0),
        (N'maya_reads', N'A notebook is a practice of attention', N'The most useful notes are not always the polished ones. Sometimes a quick record of what surprised you is enough to find your way back to an idea later.', N'PUBLIC', 0, N'PUBLISHED', 4),
        (N'maya_reads', N'Three questions I carry into a book', N'What feels strange? What feels familiar? What changed in my thinking while I read?', N'FOLLOWERS', 0, N'PUBLISHED', 2),
        (N'maya_reads', N'For supporting readers: a monthly field letter', N'A subscriber-only sample post. Real paid access requires the creator to connect Stripe and a reader to complete checkout; this seed does not create a fake payment.', N'SUBSCRIBERS', 1, N'PUBLISHED', 1),
        (N'arun_writes', N'Begin in the middle', N'A writing exercise: start with a character already making a choice, then discover what led them there.', N'FOLLOWERS', 0, N'PUBLISHED', 3),
        (N'arun_writes', N'A phrase worth keeping', N'In medias res: beginning a story in the middle of the action. It is also a useful reminder for getting unstuck.', N'PUBLIC', 0, N'PUBLISHED', 1),
        (N'elena_poetry', N'Listening for the blue hour', N'I am collecting small sounds and images from the transition between afternoon and night. The notebook is becoming a map of moments.', N'PUBLIC', 0, N'PUBLISHED', 2)
) AS seed (Username, Title, Body, Visibility, IsPaid, Status, DaysAgo)
INNER JOIN dbo.Users AS author ON author.Username = seed.Username
WHERE NOT EXISTS
(
    SELECT 1 FROM dbo.PublicationPosts AS existing
    WHERE existing.AuthorUserId = author.Id AND existing.Title = seed.Title
);

COMMIT TRANSACTION;
