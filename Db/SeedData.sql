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

INSERT INTO dbo.LibraryEntries (LibraryId, ParentEntryId, EntryType, Title)
SELECT l.Id, book.Id, section.EntryType, section.Title
FROM dbo.Libraries AS l
INNER JOIN dbo.Users AS u ON u.Id = l.UserId
INNER JOIN @SeedUsers AS seedUser ON seedUser.Username = u.Username
INNER JOIN dbo.LibraryEntries AS book
    ON book.LibraryId = l.Id AND book.EntryType = N'BOOK'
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

COMMIT TRANSACTION;
