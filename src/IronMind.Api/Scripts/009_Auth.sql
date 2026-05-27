-- Auth and tier enforcement columns on Users

IF COL_LENGTH('Users', 'IsAdmin') IS NULL
    ALTER TABLE Users ADD IsAdmin BIT NOT NULL DEFAULT 0;

IF COL_LENGTH('Users', 'DisplayName') IS NULL
    ALTER TABLE Users ADD DisplayName NVARCHAR(100) NULL;

IF COL_LENGTH('Users', 'RefreshToken') IS NULL
    ALTER TABLE Users ADD RefreshToken NVARCHAR(500) NULL;

IF COL_LENGTH('Users', 'RefreshTokenExpiry') IS NULL
    ALTER TABLE Users ADD RefreshTokenExpiry DATETIME2 NULL;

IF COL_LENGTH('Users', 'FreeExchangesUsed') IS NULL
    ALTER TABLE Users ADD FreeExchangesUsed INT NOT NULL DEFAULT 0;

IF COL_LENGTH('Users', 'OpusExchangesBalance') IS NULL
    ALTER TABLE Users ADD OpusExchangesBalance INT NOT NULL DEFAULT 0;

IF COL_LENGTH('Users', 'MonthlyResetAt') IS NULL
    ALTER TABLE Users ADD MonthlyResetAt DATETIME2 NULL;

-- Dev seed user becomes admin (dynamic SQL to avoid parse-time error on new column)
EXEC('UPDATE Users SET IsAdmin = 1 WHERE Id = ''00000000-0000-0000-0000-000000000001''');

-- Index for refresh token lookup
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_Users_RefreshToken')
    EXEC('CREATE INDEX IX_Users_RefreshToken ON Users(RefreshToken) WHERE RefreshToken IS NOT NULL');
