-- Tiered context memory: location tracking, established lore, NPC recency

IF COL_LENGTH('Campaigns', 'CurrentLocation') IS NULL
    ALTER TABLE Campaigns ADD CurrentLocation NVARCHAR(500) NULL;

IF COL_LENGTH('Campaigns', 'EstablishedLore') IS NULL
    ALTER TABLE Campaigns ADD EstablishedLore NVARCHAR(MAX) NULL;

IF COL_LENGTH('Npcs', 'LastSeenAt') IS NULL
    ALTER TABLE Npcs ADD LastSeenAt DATETIME2 NULL;
