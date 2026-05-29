CREATE TABLE IF NOT EXISTS Chronicles (
    Id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    UserId UUID NOT NULL REFERENCES Users(Id),
    SourceCampaignId UUID NULL,
    Slug VARCHAR(120) NOT NULL,
    Title TEXT NOT NULL,
    CharacterName TEXT NOT NULL,
    Summary TEXT NULL,
    Excerpt TEXT NULL,
    WorldTruths TEXT NULL,
    NpcsJson TEXT NOT NULL DEFAULT '[]',
    VowsJson TEXT NOT NULL DEFAULT '[]',
    Visibility VARCHAR(20) NOT NULL DEFAULT 'public',
    IsFeatured BOOLEAN NOT NULL DEFAULT FALSE,
    PublishedAt TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UpdatedAt TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS IX_Chronicles_Slug ON Chronicles (Slug);
