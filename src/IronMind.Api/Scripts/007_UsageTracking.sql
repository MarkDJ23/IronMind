-- Exchange tracking and billing infrastructure

IF OBJECT_ID('ExchangeLog', 'U') IS NULL
CREATE TABLE ExchangeLog (
    Id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    CampaignId UNIQUEIDENTIFIER NOT NULL REFERENCES Campaigns(Id),
    Model NVARCHAR(100) NOT NULL,
    ExchangeType NVARCHAR(20) NOT NULL,
    InputTokens INT NOT NULL DEFAULT 0,
    OutputTokens INT NOT NULL DEFAULT 0,
    CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
);

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_ExchangeLog_CampaignId')
    CREATE INDEX IX_ExchangeLog_CampaignId ON ExchangeLog(CampaignId);

IF COL_LENGTH('Campaigns', 'Tier') IS NULL
    ALTER TABLE Campaigns ADD Tier NVARCHAR(20) NOT NULL DEFAULT 'sonnet';

IF COL_LENGTH('Campaigns', 'OpusExchangesBalance') IS NULL
    ALTER TABLE Campaigns ADD OpusExchangesBalance INT NOT NULL DEFAULT 0;
