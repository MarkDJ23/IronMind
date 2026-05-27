-- Dev seed: fixed user + campaign + character for Phase 1 (no auth yet).
-- These GUIDs are the well-known dev IDs referenced in code.
-- This script is idempotent — safe to run multiple times.

IF NOT EXISTS (SELECT 1 FROM Users WHERE Id = '00000000-0000-0000-0000-000000000001')
BEGIN
    INSERT INTO Users (Id, Email, PasswordHash, Tier)
    VALUES ('00000000-0000-0000-0000-000000000001', 'dev@ironmind.local', 'not-a-real-hash', 'pro');
END

IF NOT EXISTS (SELECT 1 FROM Campaigns WHERE Id = '00000000-0000-0000-0000-000000000001')
BEGIN
    INSERT INTO Campaigns (Id, UserId, Name)
    VALUES ('00000000-0000-0000-0000-000000000001',
            '00000000-0000-0000-0000-000000000001',
            'Dev Campaign');
END

IF NOT EXISTS (SELECT 1 FROM Characters WHERE CampaignId = '00000000-0000-0000-0000-000000000001')
BEGIN
    INSERT INTO Characters (CampaignId, Name, Edge, Heart, Iron, Shadow, Wits,
                            Health, Spirit, Supply, Momentum, Conditions, Assets)
    VALUES ('00000000-0000-0000-0000-000000000001',
            'Kael', 2, 1, 3, 1, 2,
            5, 5, 4, 2, '[]', '[]');
END
