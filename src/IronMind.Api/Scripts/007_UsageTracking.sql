-- Exchange tracking and billing infrastructure

CREATE TABLE IF NOT EXISTS ExchangeLog (
    Id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    CampaignId UUID NOT NULL REFERENCES Campaigns(Id),
    Model VARCHAR(100) NOT NULL,
    ExchangeType VARCHAR(20) NOT NULL,
    InputTokens INT NOT NULL DEFAULT 0,
    OutputTokens INT NOT NULL DEFAULT 0,
    CreatedAt TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS IX_ExchangeLog_CampaignId ON ExchangeLog(CampaignId);

ALTER TABLE Campaigns ADD COLUMN IF NOT EXISTS Tier VARCHAR(20) NOT NULL DEFAULT 'sonnet';
ALTER TABLE Campaigns ADD COLUMN IF NOT EXISTS OpusExchangesBalance INT NOT NULL DEFAULT 0;
