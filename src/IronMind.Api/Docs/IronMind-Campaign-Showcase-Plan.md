# IronMind – Campaign Showcase / Chronicles Feature Plan

## Goal

Create a public-facing Campaign Showcase page where players can optionally share their campaigns with others.

The purpose is to:

- showcase what IronMind can create
- help new users understand the experience quickly
- create social proof through real player stories
- inspire campaign ideas
- increase retention by giving players something worth publishing

This should feel like browsing a library of living adventures.

---

## Core UX

### Entry points

#### Homepage

Add section:

Featured Chronicles

or

Campaign Showcase

Display 3–6 featured campaigns.

#### Campaign screen

Within an existing campaign, allow:

Share Campaign

or

Publish Chronicle

Button opens modal.

---

## Share Campaign Flow

User can choose:

### Visibility

- Private (default)
- Unlisted link
- Public Showcase

### Optional metadata

- Campaign title
- Character name
- System (Ironsworn initially)
- Short summary / tagline
- Cover image (optional, future)

---

## Showcase Page Layout

Grid or card-based layout.

Each card displays:

- Campaign title
- Character name
- Short summary
- Last updated
- Featured quote/excerpt

### Example:

## The Ashes of Kelcha

Ryu Dragonslayer

The iron vow weighs heavy as dawn breaks over Kelcha’s frozen harbor…

[Read Chronicle]

---

## Chronicle Detail Page

Dedicated public page for a campaign.

Contains:

- title
- summary
- character
- world truths (optional)
- notable NPCs
- timeline/journal excerpts

---

## Database Additions

Campaigns table:

- IsPublic BIT
- IsFeatured BIT
- PublicSlug NVARCHAR
- PublicSummary NVARCHAR
- PublicExcerpt NVARCHAR
- PublishedAt DATETIME

Optional:

CampaignCoverImageUrl NVARCHAR

---

## Moderation / Safety

Need:

- report campaign button
- remove from showcase admin action
- optional profanity filtering on public summaries

Default should remain PRIVATE unless user explicitly shares.

---

## Future Ideas

### Community features

- likes / favorites
- save campaign inspiration
- browse by tag

### Filters

- dark fantasy
- survival
- exploration
- revenge
- mystery

### Featured categories

- Most Active
- Recently Shared

---

Focus on:

“Look at the stories IronMind creates.”
