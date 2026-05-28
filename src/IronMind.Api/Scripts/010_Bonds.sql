IF COL_LENGTH('Characters', 'Bonds') IS NULL
    ALTER TABLE Characters ADD Bonds NVARCHAR(MAX) NULL;
