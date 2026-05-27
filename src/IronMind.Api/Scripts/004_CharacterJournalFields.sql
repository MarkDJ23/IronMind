IF COL_LENGTH('Characters', 'Inventory') IS NULL
    ALTER TABLE Characters ADD Inventory NVARCHAR(MAX) NULL;

IF COL_LENGTH('Characters', 'Description') IS NULL
    ALTER TABLE Characters ADD Description NVARCHAR(MAX) NULL;
