-- IronMind initial schema
-- Phase 1: core tables. Auth/billing columns included for Phase 2 readiness.

CREATE TABLE Users (
    Id               UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    Email            VARCHAR(256)  NOT NULL,
    PasswordHash     TEXT          NOT NULL,
    StripeCustomerId VARCHAR(100)  NULL,
    Tier             VARCHAR(20)   NOT NULL DEFAULT 'free',
    TokensUsedMonth  INT           NOT NULL DEFAULT 0,
    CreatedAt        TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    CONSTRAINT UQ_Users_Email UNIQUE (Email)
);

CREATE TABLE Campaigns (
    Id             UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    UserId         UUID NOT NULL REFERENCES Users(Id),
    Name           VARCHAR(100)  NOT NULL,
    WorldTruths    TEXT          NULL,
    JournalSummary TEXT          NULL,
    IsActive       BOOLEAN       NOT NULL DEFAULT TRUE,
    CreatedAt      TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    UpdatedAt      TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

CREATE TABLE Characters (
    Id               UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    CampaignId       UUID NOT NULL REFERENCES Campaigns(Id),
    Name             VARCHAR(100)  NOT NULL,
    Edge             INT           NOT NULL,
    Heart            INT           NOT NULL,
    Iron             INT           NOT NULL,
    Shadow           INT           NOT NULL,
    Wits             INT           NOT NULL,
    Health           INT           NOT NULL DEFAULT 5,
    Spirit           INT           NOT NULL DEFAULT 5,
    Supply           INT           NOT NULL DEFAULT 5,
    Momentum         INT           NOT NULL DEFAULT 2,
    MomentumMax      INT           NOT NULL DEFAULT 10,
    MomentumReset    INT           NOT NULL DEFAULT 2,
    Assets           TEXT          NULL,
    Conditions       TEXT          NULL,
    ExperienceEarned INT           NOT NULL DEFAULT 0,
    ExperienceSpent  INT           NOT NULL DEFAULT 0
);

CREATE TABLE ProgressTracks (
    Id         UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    CampaignId UUID NOT NULL REFERENCES Campaigns(Id),
    Type       VARCHAR(50)   NOT NULL,
    Name       VARCHAR(200)  NOT NULL,
    Rank       VARCHAR(20)   NOT NULL,
    Progress   INT           NOT NULL DEFAULT 0,
    IsComplete BOOLEAN       NOT NULL DEFAULT FALSE,
    CreatedAt  TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

CREATE TABLE Npcs (
    Id          UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    CampaignId  UUID NOT NULL REFERENCES Campaigns(Id),
    Name        VARCHAR(200)  NOT NULL,
    Role        VARCHAR(200)  NULL,
    Disposition VARCHAR(50)   NULL,
    Notes       TEXT          NULL,
    FirstSeen   VARCHAR(200)  NULL,
    IsAlive     BOOLEAN       NOT NULL DEFAULT TRUE
);

CREATE TABLE Messages (
    Id            UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    CampaignId    UUID NOT NULL REFERENCES Campaigns(Id),
    Role          VARCHAR(20)   NOT NULL,
    Content       TEXT          NOT NULL,
    MoveTriggered VARCHAR(50)   NULL,
    RollResult    TEXT          NULL,
    CreatedAt     TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

CREATE TABLE Foes (
    Id         UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    CampaignId UUID NULL REFERENCES Campaigns(Id),
    Name       VARCHAR(200)  NOT NULL,
    Rank       VARCHAR(20)   NOT NULL,
    Moves      TEXT          NULL,
    Harm       INT           NOT NULL DEFAULT 1,
    Special    TEXT          NULL,
    FlavorText TEXT          NULL,
    IsCustom   BOOLEAN       NOT NULL DEFAULT FALSE
);

CREATE TABLE ApiUsageLog (
    Id            UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    UserId        UUID NOT NULL REFERENCES Users(Id),
    CampaignId    UUID NOT NULL REFERENCES Campaigns(Id),
    InputTokens   INT           NOT NULL,
    OutputTokens  INT           NOT NULL,
    Model         VARCHAR(50)   NOT NULL,
    DriftDetected BOOLEAN       NOT NULL DEFAULT FALSE,
    CreatedAt     TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);
