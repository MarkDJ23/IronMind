CREATE INDEX IX_Campaigns_UserId       ON Campaigns(UserId);
CREATE INDEX IX_Characters_CampaignId  ON Characters(CampaignId);
CREATE INDEX IX_ProgressTracks_Active  ON ProgressTracks(CampaignId) WHERE IsComplete = FALSE;
CREATE INDEX IX_Messages_CampaignId    ON Messages(CampaignId, CreatedAt DESC);
CREATE INDEX IX_Foes_CampaignId        ON Foes(CampaignId);
CREATE INDEX IX_Npcs_CampaignId        ON Npcs(CampaignId);
CREATE INDEX IX_ApiUsageLog_UserId     ON ApiUsageLog(UserId, CreatedAt DESC);
