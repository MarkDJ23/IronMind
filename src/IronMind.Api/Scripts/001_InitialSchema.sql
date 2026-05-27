-- IronMind initial schema
-- Phase 1: core tables. Auth/billing columns included for Phase 2 readiness.

CREATE TABLE Users (
    Id               UNIQUEIDENTIFIER NOT NULL DEFAULT NEWSEQUENTIALID() PRIMARY KEY,
    Email            NVARCHAR(256)    NOT NULL,
    PasswordHash     NVARCHAR(MAX)    NOT NULL,
    StripeCustomerId NVARCHAR(100)    NULL,
    Tier             NVARCHAR(20)     NOT NULL DEFAULT 'free',
    TokensUsedMonth  INT              NOT NULL DEFAULT 0,
    CreatedAt        DATETIME2        NOT NULL DEFAULT SYSUTCDATETIME(),
    CONSTRAINT UQ_Users_Email UNIQUE (Email)
);

CREATE TABLE Campaigns (
    Id             UNIQUEIDENTIFIER NOT NULL DEFAULT NEWSEQUENTIALID() PRIMARY KEY,
    UserId         UNIQUEIDENTIFIER NOT NULL REFERENCES Users(Id),
    Name           NVARCHAR(100)    NOT NULL,
    WorldTruths    NVARCHAR(MAX)    NULL,
    JournalSummary NVARCHAR(MAX)    NULL,
    IsActive       BIT              NOT NULL DEFAULT 1,
    CreatedAt      DATETIME2        NOT NULL DEFAULT SYSUTCDATETIME(),
    UpdatedAt      DATETIME2        NOT NULL DEFAULT SYSUTCDATETIME()
);

CREATE TABLE Characters (
    Id               UNIQUEIDENTIFIER NOT NULL DEFAULT NEWSEQUENTIALID() PRIMARY KEY,
    CampaignId       UNIQUEIDENTIFIER NOT NULL REFERENCES Campaigns(Id),
    Name             NVARCHAR(100)    NOT NULL,
    Edge             INT              NOT NULL,
    Heart            INT              NOT NULL,
    Iron             INT              NOT NULL,
    Shadow           INT              NOT NULL,
    Wits             INT              NOT NULL,
    Health           INT              NOT NULL DEFAULT 5,
    Spirit           INT              NOT NULL DEFAULT 5,
    Supply           INT              NOT NULL DEFAULT 5,
    Momentum         INT              NOT NULL DEFAULT 2,
    MomentumMax      INT              NOT NULL DEFAULT 10,
    MomentumReset    INT              NOT NULL DEFAULT 2,
    Assets           NVARCHAR(MAX)    NULL,
    Conditions       NVARCHAR(MAX)    NULL,
    ExperienceEarned INT              NOT NULL DEFAULT 0,
    ExperienceSpent  INT              NOT NULL DEFAULT 0
);

CREATE TABLE ProgressTracks (
    Id         UNIQUEIDENTIFIER NOT NULL DEFAULT NEWSEQUENTIALID() PRIMARY KEY,
    CampaignId UNIQUEIDENTIFIER NOT NULL REFERENCES Campaigns(Id),
    Type       NVARCHAR(50)     NOT NULL,  -- vow / journey / combat / connection
    Name       NVARCHAR(200)    NOT NULL,
    Rank       NVARCHAR(20)     NOT NULL,  -- troublesome/dangerous/formidable/extreme/epic
    Progress   INT              NOT NULL DEFAULT 0,
    IsComplete BIT              NOT NULL DEFAULT 0,
    CreatedAt  DATETIME2        NOT NULL DEFAULT SYSUTCDATETIME()
);

CREATE TABLE Npcs (
    Id         UNIQUEIDENTIFIER NOT NULL DEFAULT NEWSEQUENTIALID() PRIMARY KEY,
    CampaignId UNIQUEIDENTIFIER NOT NULL REFERENCES Campaigns(Id),
    Name       NVARCHAR(200)    NOT NULL,
    Role       NVARCHAR(200)    NULL,
    Disposition NVARCHAR(50)   NULL,
    Notes      NVARCHAR(MAX)    NULL,
    FirstSeen  NVARCHAR(200)    NULL,
    IsAlive    BIT              NOT NULL DEFAULT 1
);

CREATE TABLE Messages (
    Id           UNIQUEIDENTIFIER NOT NULL DEFAULT NEWSEQUENTIALID() PRIMARY KEY,
    CampaignId   UNIQUEIDENTIFIER NOT NULL REFERENCES Campaigns(Id),
    Role         NVARCHAR(20)     NOT NULL,  -- user / assistant
    Content      NVARCHAR(MAX)    NOT NULL,
    MoveTriggered NVARCHAR(50)   NULL,
    RollResult   NVARCHAR(MAX)    NULL,       -- JSON
    CreatedAt    DATETIME2        NOT NULL DEFAULT SYSUTCDATETIME()
);

CREATE TABLE Foes (
    Id         UNIQUEIDENTIFIER NOT NULL DEFAULT NEWSEQUENTIALID() PRIMARY KEY,
    CampaignId UNIQUEIDENTIFIER NULL REFERENCES Campaigns(Id),  -- NULL = built-in
    Name       NVARCHAR(200)    NOT NULL,
    Rank       NVARCHAR(20)     NOT NULL,
    Moves      NVARCHAR(MAX)    NULL,  -- JSON array
    Harm       INT              NOT NULL DEFAULT 1,
    Special    NVARCHAR(MAX)    NULL,
    FlavorText NVARCHAR(MAX)    NULL,
    IsCustom   BIT              NOT NULL DEFAULT 0
);

CREATE TABLE ApiUsageLog (
    Id            UNIQUEIDENTIFIER NOT NULL DEFAULT NEWSEQUENTIALID() PRIMARY KEY,
    UserId        UNIQUEIDENTIFIER NOT NULL REFERENCES Users(Id),
    CampaignId    UNIQUEIDENTIFIER NOT NULL REFERENCES Campaigns(Id),
    InputTokens   INT              NOT NULL,
    OutputTokens  INT              NOT NULL,
    Model         NVARCHAR(50)     NOT NULL,
    DriftDetected BIT              NOT NULL DEFAULT 0,
    CreatedAt     DATETIME2        NOT NULL DEFAULT SYSUTCDATETIME()
);
