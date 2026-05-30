# Flipbook SaaS — Database Schema (SQL Server)

**Version:** 1.0
**Author:** Engineering Team
**Last Updated:** May 2026
**Database:** Microsoft SQL Server 2019+

---

## Table of Contents

1. [Overview](#overview)
2. [Database Design Principles](#database-design-principles)
3. [Entity Relationship Diagram](#entity-relationship-diagram)
4. [Table Definitions](#table-definitions)
5. [Indexes](#indexes)
6. [Constraints & Business Rules](#constraints--business-rules)
7. [Views](#views)
8. [Sample Queries](#sample-queries)

---

## Overview

This document defines the complete database schema for the Flipbook SaaS platform. The schema supports:

- **Multi-tenancy** via Publishers (Workspaces)
- **Workspace Model**: One user account can belong to multiple publisher organizations
- **Many-to-Many Relationships**:
  - Users ↔ Publishers (via PublisherMembers junction table)
  - Users ↔ ViewerGroups (via ViewerGroupMembers junction table)
- **Firebase Authentication** integration
- **Role-based access control** (RBAC) with different roles per workspace
- **Subscription management** with Lemon Squeezy
- **PDF-to-Flipbook** processing pipeline
- **Granular viewer access control**
- **Analytics event tracking**
- **Soft deletes** for data recovery
- **User workspace preferences** for enhanced UX (favorites, last accessed)

---

## Database Design Principles

1. **UUID Primary Keys**: All tables use `UNIQUEIDENTIFIER` (NEWID()) for global uniqueness
2. **Many-to-Many Relationships**: Junction tables (`PublisherMembers`, `ViewerGroupMembers`) enable one user to belong to multiple workspaces/groups
3. **Audit Trails**: Every table has `created_at` and `updated_at` timestamps
4. **Soft Deletes**: Critical entities use `deleted_at` instead of hard deletes
5. **Cascading Deletes**: Foreign keys configured with appropriate cascade rules
6. **Indexes**: Optimized for common query patterns (covered in Indexes section)
7. **Normalization**: 3NF compliance with denormalization only where performance requires
8. **Constraints**: CHECK constraints for enum-like fields
9. **Workspace Isolation**: Each publisher's data is completely isolated despite shared user accounts

---

## Entity Relationship Diagram

```
┌──────────────┐
│    Users     │ ◄──────────────────────────────────┐
└──────┬───────┘                                    │
       │                                            │
       │ M:N (via PublisherMembers)                 │ M:N (via ViewerGroupMembers)
       │ ONE USER → MULTIPLE WORKSPACES             │ ONE USER → MULTIPLE VIEWER GROUPS
       ▼                                            │
┌──────────────────┐      ┌──────────────┐         │
│  Publishers      │◄─────┤ Subscriptions│         │
│  (Workspaces)    │ 1:1  └──────┬───────┘         │
└────┬─────────────┘             │                 │
     │                            │ N:1             │
     │ 1:N                        ▼                 │
     │                      ┌──────────────┐        │
     │                      │    Plans     │        │
     │                      └──────────────┘        │
     │                                              │
     ├─────────────┬────────────────┬───────────────┼──────────────┐
     │             │                │               │              │
     │ 1:N         │ 1:N            │ 1:N           │              │ 1:N
     ▼             ▼                ▼               ▼              ▼
┌─────────────┐ ┌────────────┐ ┌─────────────┐ ┌─────────────┐ ┌──────────────┐
│Publisher    │ │ Flipbooks  │ │ViewerGroups │ │UserWorkspace│ │ Invitations  │
│Members      │ └──────┬─────┘ └──────┬──────┘ │Preferences  │ └──────────────┘
│(Junction)   │        │              │        └─────────────┘
└──────┬──────┘        │              │
       │               │              │
       │ M:N to Users  │ 1:N          │ 1:N
       └───────────────┼──────────────┼────────────────────────────┘
                       ▼              ▼
                ┌──────────────┐ ┌──────────────────┐
                │Flipbook      │ │ViewerGroupMembers│
                │Access        │ │(Junction)        │
                └──────────────┘ └────────┬─────────┘
                       │                  │
                       │ 1:N              │ M:N to Users
                       ▼                  └──────────────────┘
                ┌──────────────┐
                │Analytics     │
                │Events        │
                └──────┬───────┘
                       │
                       ▼
             ┌──────────────────┐
             │  Aggregated      │
             │  Stats Tables    │
             └──────────────────┘
```

**Key Relationships:**
- **Users ↔ Publishers**: Many-to-Many (one user can belong to multiple workspaces)
- **Users ↔ ViewerGroups**: Many-to-Many (one user can be in multiple viewer groups across different publishers)
- **Publisher → User**: One owner, but many members through PublisherMembers junction table

---

## ⚠️ CRITICAL: Many-to-Many Relationships

**This schema implements TRUE many-to-many relationships. Please note:**

### 🔄 Users ↔ Publishers (Workspaces)

**A SINGLE USER can be a member of MULTIPLE publishers (workspaces)**

- Junction Table: `PublisherMembers`
- Example: `alice@example.com` can simultaneously be:
  - `owner` at "Alice's Publishing" (publisher_id: pub-1)
  - `admin` at "Acme Corporation" (publisher_id: pub-2)
  - `editor` at "TechPress Ltd" (publisher_id: pub-3)
- **Same user account, different workspaces, different roles in each**

```
User: alice@example.com (id: user-123)
   ├─ PublisherMembers record 1: (user_id: user-123, publisher_id: pub-1, role: 'owner')
   ├─ PublisherMembers record 2: (user_id: user-123, publisher_id: pub-2, role: 'admin')
   └─ PublisherMembers record 3: (user_id: user-123, publisher_id: pub-3, role: 'editor')
```

### 🔄 Users ↔ ViewerGroups

**A SINGLE USER can be a member of MULTIPLE viewer groups across DIFFERENT publishers**

- Junction Table: `ViewerGroupMembers`
- Example: `viewer@example.com` can simultaneously be in:
  - "Beta Testers" group (belongs to Publisher A)
  - "VIP Customers" group (belongs to Publisher A)
  - "External Reviewers" group (belongs to Publisher B)
  - "Partners" group (belongs to Publisher C)
- **Same user account, multiple groups, can span across different publishers**

```
User: viewer@example.com (id: user-456)
   ├─ ViewerGroupMembers record 1: (user_id: user-456, group_id: group-1) → Publisher A
   ├─ ViewerGroupMembers record 2: (user_id: user-456, group_id: group-2) → Publisher A
   ├─ ViewerGroupMembers record 3: (user_id: user-456, group_id: group-3) → Publisher B
   └─ ViewerGroupMembers record 4: (user_id: user-456, group_id: group-4) → Publisher C
```

**Key Takeaway:** Both `PublisherMembers` and `ViewerGroupMembers` are **junction tables** that enable many-to-many relationships. One user account can have MULTIPLE memberships across different workspaces and groups.

---

## Table Definitions

### 1. Users

Stores user account information. Primary authentication is handled by Firebase.

```sql
CREATE TABLE Users (
    id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    firebase_uid NVARCHAR(128) NOT NULL UNIQUE,
    email NVARCHAR(255) NOT NULL UNIQUE,
    display_name NVARCHAR(100),
    avatar_url NVARCHAR(500),
    email_verified BIT NOT NULL DEFAULT 0,
    created_at DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
    updated_at DATETIME2 NOT NULL DEFAULT GETUTCDATE(),

    INDEX IX_Users_FirebaseUid (firebase_uid),
    INDEX IX_Users_Email (email)
);
```

**Fields:**
- `firebase_uid`: Unique identifier from Firebase Authentication
- `email`: User's email address (unique)
- `display_name`: Optional display name
- `avatar_url`: URL to user's profile picture
- `email_verified`: Whether email has been verified via Firebase

---

### 2. Plans

Subscription plan tiers (free, starter, pro, enterprise).

```sql
CREATE TABLE Plans (
    id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    name NVARCHAR(50) NOT NULL UNIQUE,
    display_name NVARCHAR(100) NOT NULL,
    description NVARCHAR(500),
    max_flipbooks INT NOT NULL,           -- -1 = unlimited
    max_storage_mb INT NOT NULL,          -- Total storage in MB
    max_page_count INT NOT NULL,          -- Max pages per flipbook
    max_team_members INT NOT NULL,        -- -1 = unlimited
    price_monthly DECIMAL(10,2) NOT NULL,
    lemonsqueezy_variant_id NVARCHAR(100),        -- Lemon Squeezy Variant ID
    is_active BIT NOT NULL DEFAULT 1,
    created_at DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
    updated_at DATETIME2 NOT NULL DEFAULT GETUTCDATE(),

    CONSTRAINT CK_Plans_Name CHECK (name IN ('free', 'starter', 'pro', 'enterprise')),
    CONSTRAINT CK_Plans_MaxFlipbooks CHECK (max_flipbooks = -1 OR max_flipbooks > 0),
    INDEX IX_Plans_Name (name)
);
```

**Sample Data:**

```sql
INSERT INTO Plans (name, display_name, max_flipbooks, max_storage_mb, max_page_count, max_team_members, price_monthly) VALUES
('free', 'Free', 3, 100, 50, 1, 0.00),
('starter', 'Starter', 10, 500, 100, 5, 19.00),
('pro', 'Pro', 50, 2000, 200, 20, 49.00),
('enterprise', 'Enterprise', -1, 10000, -1, -1, 199.00);
```

---

### 3. Publishers (Workspaces)

Multi-tenant entities representing publishing organizations. **One user can belong to multiple publishers/workspaces** through the PublisherMembers junction table.

```sql
CREATE TABLE Publishers (
    id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    name NVARCHAR(100) NOT NULL,
    slug NVARCHAR(100) NOT NULL UNIQUE,
    owner_user_id UNIQUEIDENTIFIER NOT NULL,
    plan_id UNIQUEIDENTIFIER NOT NULL,
    storage_used_mb INT NOT NULL DEFAULT 0,
    logo_url NVARCHAR(500),
    bio NVARCHAR(1000),
    created_at DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
    updated_at DATETIME2 NOT NULL DEFAULT GETUTCDATE(),

    CONSTRAINT FK_Publishers_Owner FOREIGN KEY (owner_user_id)
        REFERENCES Users(id) ON DELETE NO ACTION,
    CONSTRAINT FK_Publishers_Plan FOREIGN KEY (plan_id)
        REFERENCES Plans(id) ON DELETE NO ACTION,
    CONSTRAINT CK_Publishers_StorageUsed CHECK (storage_used_mb >= 0),
    CONSTRAINT CK_Publishers_Slug CHECK (slug LIKE '%[a-z0-9-]%' AND slug NOT LIKE '%[^a-z0-9-]%'),

    INDEX IX_Publishers_Slug (slug),
    INDEX IX_Publishers_OwnerId (owner_user_id),
    INDEX IX_Publishers_PlanId (plan_id)
);
```

**Fields:**
- `slug`: URL-friendly unique identifier (e.g., "acme-publishing")
- `owner_user_id`: User who created and owns the publisher (primary owner)
- `plan_id`: Current subscription plan
- `storage_used_mb`: Total storage consumed (updated on flipbook operations)

**Workspace Model:**
- Users can be members of multiple publishers (workspaces)
- Each workspace is isolated with its own billing, content, and team
- User switches between workspaces via workspace selector in UI

---

### 4. Subscriptions

Tracks active subscriptions linked to Lemon Squeezy.

```sql
CREATE TABLE Subscriptions (
    id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    publisher_id UNIQUEIDENTIFIER NOT NULL UNIQUE,
    plan_id UNIQUEIDENTIFIER NOT NULL,
    lemonsqueezy_subscription_id NVARCHAR(100) UNIQUE,
    lemonsqueezy_customer_id NVARCHAR(100),
    status NVARCHAR(20) NOT NULL DEFAULT 'active',
    period_start DATETIME2,
    period_end DATETIME2,
    cancel_at_period_end BIT NOT NULL DEFAULT 0,
    created_at DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
    updated_at DATETIME2 NOT NULL DEFAULT GETUTCDATE(),

    CONSTRAINT FK_Subscriptions_Publisher FOREIGN KEY (publisher_id)
        REFERENCES Publishers(id) ON DELETE CASCADE,
    CONSTRAINT FK_Subscriptions_Plan FOREIGN KEY (plan_id)
        REFERENCES Plans(id) ON DELETE NO ACTION,
    CONSTRAINT CK_Subscriptions_Status CHECK (status IN ('active', 'past_due', 'cancelled', 'trialing', 'incomplete')),

    INDEX IX_Subscriptions_PublisherId (publisher_id),
    INDEX IX_Subscriptions_LemonSqueezySubId (lemonsqueezy_subscription_id)
);
```

**Fields:**
- `lemonsqueezy_subscription_id`: Lemon Squeezy Subscription ID
- `status`: Subscription status synced from Lemon Squeezy webhooks
- `cancel_at_period_end`: Whether subscription cancels at end of current period

---

### 5. PublisherMembers (Junction Table)

**⚠️ MANY-TO-MANY JUNCTION TABLE ⚠️**

This table creates a **many-to-many relationship** between Users and Publishers (Workspaces).

**CRITICAL:** One user can have multiple rows in this table, one for each publisher they belong to.

**Example:**
```sql
-- User alice@example.com belongs to THREE different workspaces
INSERT INTO PublisherMembers (publisher_id, user_id, role) VALUES
('pub-1', 'alice-user-id', 'owner'),   -- Alice owns "Alice's Books"
('pub-2', 'alice-user-id', 'admin'),   -- Alice is admin at "Acme Corp"
('pub-3', 'alice-user-id', 'editor');  -- Alice is editor at "TechPress"

-- Result: 3 SEPARATE records for the SAME user, different workspaces
```

```sql
CREATE TABLE PublisherMembers (
    id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    publisher_id UNIQUEIDENTIFIER NOT NULL,
    user_id UNIQUEIDENTIFIER NOT NULL,
    role NVARCHAR(20) NOT NULL,
    invited_by UNIQUEIDENTIFIER,
    joined_at DATETIME2 NOT NULL DEFAULT GETUTCDATE(),

    CONSTRAINT FK_PublisherMembers_Publisher FOREIGN KEY (publisher_id)
        REFERENCES Publishers(id) ON DELETE CASCADE,
    CONSTRAINT FK_PublisherMembers_User FOREIGN KEY (user_id)
        REFERENCES Users(id) ON DELETE CASCADE,
    CONSTRAINT FK_PublisherMembers_InvitedBy FOREIGN KEY (invited_by)
        REFERENCES Users(id) ON DELETE NO ACTION,
    CONSTRAINT CK_PublisherMembers_Role CHECK (role IN ('owner', 'admin', 'editor', 'analyst')),
    CONSTRAINT UQ_PublisherMembers_PublisherUser UNIQUE (publisher_id, user_id),

    INDEX IX_PublisherMembers_PublisherId (publisher_id),
    INDEX IX_PublisherMembers_UserId (user_id),
    INDEX IX_PublisherMembers_Role (role)
);
```

**Role Structure:**

The platform has two distinct user categories:

1. **Publishing Team** (can manage flipbooks) — has 4 roles:
   - `owner`: Full control, billing access, can transfer ownership
   - `admin`: Manage team, create/delete flipbooks, manage viewer groups
   - `editor`: Upload and edit flipbooks, view analytics
   - `analyst`: View-only access to analytics and reports (cannot create/edit content)

2. **Viewer** (external) — Can ONLY view flipbooks they have access to (not part of the publishing team, managed via ViewerGroups)

**Many-to-Many Relationship:**
- A single user can be a member of multiple publishers (e.g., alice@example.com can be admin at "Acme Corp" and editor at "TechBooks Inc")
- Each membership has its own role assignment
- User sees workspace selector in UI to switch between publishers they belong to

---

### 6. Invitations

Pending team invitations (emails not yet registered).

```sql
CREATE TABLE Invitations (
    id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    publisher_id UNIQUEIDENTIFIER NOT NULL,
    email NVARCHAR(255) NOT NULL,
    role NVARCHAR(20) NOT NULL,
    invited_by UNIQUEIDENTIFIER NOT NULL,
    token NVARCHAR(64) NOT NULL UNIQUE,
    expires_at DATETIME2 NOT NULL,
    accepted_at DATETIME2,
    created_at DATETIME2 NOT NULL DEFAULT GETUTCDATE(),

    CONSTRAINT FK_Invitations_Publisher FOREIGN KEY (publisher_id)
        REFERENCES Publishers(id) ON DELETE CASCADE,
    CONSTRAINT FK_Invitations_InvitedBy FOREIGN KEY (invited_by)
        REFERENCES Users(id) ON DELETE NO ACTION,
    CONSTRAINT CK_Invitations_Role CHECK (role IN ('admin', 'editor', 'analyst')),

    INDEX IX_Invitations_Token (token),
    INDEX IX_Invitations_Email (email),
    INDEX IX_Invitations_ExpiresAt (expires_at)
);
```

---

### 7. Flipbooks

Core flipbook entities representing uploaded PDFs.

```sql
CREATE TABLE Flipbooks (
    id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    publisher_id UNIQUEIDENTIFIER NOT NULL,
    uploaded_by UNIQUEIDENTIFIER NOT NULL,
    title NVARCHAR(200) NOT NULL,
    slug NVARCHAR(200) NOT NULL,
    description NVARCHAR(2000),
    visibility NVARCHAR(20) NOT NULL DEFAULT 'private',
    private_token NVARCHAR(64) UNIQUE,
    pdf_blob_path NVARCHAR(500),                  -- Azure Blob path
    page_count INT,
    size_mb DECIMAL(10,2),
    thumbnail_url NVARCHAR(500),
    status NVARCHAR(20) NOT NULL DEFAULT 'pending',
    error_message NVARCHAR(1000),
    created_at DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
    updated_at DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
    deleted_at DATETIME2,

    CONSTRAINT FK_Flipbooks_Publisher FOREIGN KEY (publisher_id)
        REFERENCES Publishers(id) ON DELETE CASCADE,
    CONSTRAINT FK_Flipbooks_UploadedBy FOREIGN KEY (uploaded_by)
        REFERENCES Users(id) ON DELETE NO ACTION,
    CONSTRAINT CK_Flipbooks_Visibility CHECK (visibility IN ('public', 'viewers_only', 'private')),
    CONSTRAINT CK_Flipbooks_Status CHECK (status IN ('pending', 'processing', 'ready', 'error')),
    CONSTRAINT UQ_Flipbooks_PublisherSlug UNIQUE (publisher_id, slug),

    INDEX IX_Flipbooks_PublisherId (publisher_id),
    INDEX IX_Flipbooks_Slug (slug),
    INDEX IX_Flipbooks_Status (status),
    INDEX IX_Flipbooks_Visibility (visibility),
    INDEX IX_Flipbooks_DeletedAt (deleted_at),
    INDEX IX_Flipbooks_CreatedAt (created_at DESC)
);
```

**Visibility Options:**
- `public`: Accessible via CDN, no authentication required
- `viewers_only`: Requires membership in authorized ViewerGroup
- `private`: Requires private token parameter

**Status Flow:**
`pending` → `processing` → `ready` | `error`

---

### 8. FlipbookPages

Stores individual page metadata and blob paths.

```sql
CREATE TABLE FlipbookPages (
    id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    flipbook_id UNIQUEIDENTIFIER NOT NULL,
    page_number INT NOT NULL,
    blob_path NVARCHAR(500) NOT NULL,             -- Azure Blob path to WebP
    cdn_url NVARCHAR(500),                         -- CDN URL (for public flipbooks)
    width INT,
    height INT,
    created_at DATETIME2 NOT NULL DEFAULT GETUTCDATE(),

    CONSTRAINT FK_FlipbookPages_Flipbook FOREIGN KEY (flipbook_id)
        REFERENCES Flipbooks(id) ON DELETE CASCADE,
    CONSTRAINT UQ_FlipbookPages_FlipbookPageNum UNIQUE (flipbook_id, page_number),

    INDEX IX_FlipbookPages_FlipbookId (flipbook_id),
    INDEX IX_FlipbookPages_PageNumber (page_number)
);
```

---

### 9. ViewerGroups

Groups of viewers who can access specific flipbooks.

```sql
CREATE TABLE ViewerGroups (
    id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    publisher_id UNIQUEIDENTIFIER NOT NULL,
    name NVARCHAR(100) NOT NULL,
    description NVARCHAR(500),
    created_at DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
    updated_at DATETIME2 NOT NULL DEFAULT GETUTCDATE(),

    CONSTRAINT FK_ViewerGroups_Publisher FOREIGN KEY (publisher_id)
        REFERENCES Publishers(id) ON DELETE CASCADE,

    INDEX IX_ViewerGroups_PublisherId (publisher_id)
);
```

---

### 10. ViewerGroupMembers (Junction Table)

**⚠️ MANY-TO-MANY JUNCTION TABLE ⚠️**

This table creates a **many-to-many relationship** between Users and ViewerGroups.

**CRITICAL:** One user can have multiple rows in this table, one for each viewer group they belong to. Viewer groups can belong to different publishers.

**Example:**
```sql
-- User viewer@example.com belongs to FOUR different viewer groups
INSERT INTO ViewerGroupMembers (group_id, user_id) VALUES
('group-1', 'viewer-user-id'),  -- "Beta Testers" group (Publisher A)
('group-2', 'viewer-user-id'),  -- "VIP Customers" group (Publisher A)
('group-3', 'viewer-user-id'),  -- "External Reviewers" group (Publisher B)
('group-4', 'viewer-user-id');  -- "Partners" group (Publisher C)

-- Result: 4 SEPARATE records for the SAME user across multiple groups and publishers
```

```sql
CREATE TABLE ViewerGroupMembers (
    group_id UNIQUEIDENTIFIER NOT NULL,
    user_id UNIQUEIDENTIFIER NOT NULL,
    added_at DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
    added_by UNIQUEIDENTIFIER,

    PRIMARY KEY (group_id, user_id),

    CONSTRAINT FK_ViewerGroupMembers_Group FOREIGN KEY (group_id)
        REFERENCES ViewerGroups(id) ON DELETE CASCADE,
    CONSTRAINT FK_ViewerGroupMembers_User FOREIGN KEY (user_id)
        REFERENCES Users(id) ON DELETE CASCADE,
    CONSTRAINT FK_ViewerGroupMembers_AddedBy FOREIGN KEY (added_by)
        REFERENCES Users(id) ON DELETE NO ACTION,

    INDEX IX_ViewerGroupMembers_UserId (user_id),
    INDEX IX_ViewerGroupMembers_GroupId (group_id)
);
```

**Many-to-Many Relationship:**
- A single user can belong to multiple viewer groups
- Viewer groups can span across different publishers (e.g., viewer@example.com can be in "Beta Testers" group for Publisher A and "VIP Readers" group for Publisher B)
- Each group membership grants access to specific flipbooks via the FlipbookAccess table
- `added_by`: Tracks which admin/owner added this user to the group

---

### 11. UserWorkspacePreferences

Stores user preferences and settings per workspace for enhanced multi-workspace UX.

```sql
CREATE TABLE UserWorkspacePreferences (
    user_id UNIQUEIDENTIFIER NOT NULL,
    publisher_id UNIQUEIDENTIFIER NOT NULL,
    is_favorited BIT NOT NULL DEFAULT 0,
    last_accessed_at DATETIME2,
    notification_settings NVARCHAR(MAX),              -- JSON: {email: true, inApp: false, ...}
    ui_preferences NVARCHAR(MAX),                     -- JSON: {theme: 'dark', density: 'comfortable', ...}
    created_at DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
    updated_at DATETIME2 NOT NULL DEFAULT GETUTCDATE(),

    PRIMARY KEY (user_id, publisher_id),

    CONSTRAINT FK_UserWorkspacePrefs_User FOREIGN KEY (user_id)
        REFERENCES Users(id) ON DELETE CASCADE,
    CONSTRAINT FK_UserWorkspacePrefs_Publisher FOREIGN KEY (publisher_id)
        REFERENCES Publishers(id) ON DELETE CASCADE,

    INDEX IX_UserWorkspacePrefs_LastAccessed (user_id, last_accessed_at DESC),
    INDEX IX_UserWorkspacePrefs_Favorited (user_id, is_favorited)
);
```

**Fields:**
- `is_favorited`: User can star/favorite specific workspaces for quick access
- `last_accessed_at`: Track when user last switched to this workspace (for sorting)
- `notification_settings`: Per-workspace notification preferences (JSON)
- `ui_preferences`: Workspace-specific UI settings (JSON)

**Use Cases:**
- Display workspaces ordered by last accessed or favorites first
- Remember user's preferred settings per workspace
- Show "Recently accessed" workspaces in workspace switcher

---

### 12. FlipbookAccess

Maps which viewer groups can access which flipbooks.

```sql
CREATE TABLE FlipbookAccess (
    flipbook_id UNIQUEIDENTIFIER NOT NULL,
    group_id UNIQUEIDENTIFIER NOT NULL,
    granted_at DATETIME2 NOT NULL DEFAULT GETUTCDATE(),

    PRIMARY KEY (flipbook_id, group_id),

    CONSTRAINT FK_FlipbookAccess_Flipbook FOREIGN KEY (flipbook_id)
        REFERENCES Flipbooks(id) ON DELETE CASCADE,
    CONSTRAINT FK_FlipbookAccess_Group FOREIGN KEY (group_id)
        REFERENCES ViewerGroups(id) ON DELETE CASCADE,

    INDEX IX_FlipbookAccess_GroupId (group_id)
);
```

---

### 13. AnalyticsEvents

Raw analytics event stream.

```sql
CREATE TABLE AnalyticsEvents (
    id BIGINT IDENTITY(1,1) PRIMARY KEY,          -- Auto-increment for performance
    flipbook_id UNIQUEIDENTIFIER NOT NULL,
    session_id NVARCHAR(64) NOT NULL,
    user_id UNIQUEIDENTIFIER,                      -- NULL if anonymous
    event_type NVARCHAR(20) NOT NULL,
    page_num INT,
    duration_ms INT,
    metadata NVARCHAR(MAX),                        -- JSON metadata
    ip_address NVARCHAR(45),
    user_agent NVARCHAR(500),
    referrer NVARCHAR(500),
    created_at DATETIME2 NOT NULL DEFAULT GETUTCDATE(),

    CONSTRAINT FK_AnalyticsEvents_Flipbook FOREIGN KEY (flipbook_id)
        REFERENCES Flipbooks(id) ON DELETE CASCADE,
    CONSTRAINT CK_AnalyticsEvents_Type CHECK (event_type IN ('view_start', 'view_end', 'page_enter', 'page_exit', 'link_click')),

    INDEX IX_AnalyticsEvents_FlipbookId (flipbook_id),
    INDEX IX_AnalyticsEvents_SessionId (session_id),
    INDEX IX_AnalyticsEvents_CreatedAt (created_at DESC),
    INDEX IX_AnalyticsEvents_EventType (event_type)
);
```

**Event Types:**
- `view_start`: User opens flipbook
- `view_end`: User closes/navigates away
- `page_enter`: User lands on a page
- `page_exit`: User leaves a page (includes duration)
- `link_click`: User clicks embedded link

---

### 14. FlipbookStats

Daily aggregated statistics per flipbook.

```sql
CREATE TABLE FlipbookStats (
    flipbook_id UNIQUEIDENTIFIER NOT NULL,
    stat_date DATE NOT NULL,
    total_views INT NOT NULL DEFAULT 0,
    unique_views INT NOT NULL DEFAULT 0,
    avg_time_sec INT NOT NULL DEFAULT 0,
    created_at DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
    updated_at DATETIME2 NOT NULL DEFAULT GETUTCDATE(),

    PRIMARY KEY (flipbook_id, stat_date),

    CONSTRAINT FK_FlipbookStats_Flipbook FOREIGN KEY (flipbook_id)
        REFERENCES Flipbooks(id) ON DELETE CASCADE,

    INDEX IX_FlipbookStats_StatDate (stat_date DESC)
);
```

**Populated by scheduled job** that aggregates `AnalyticsEvents` nightly.

---

### 15. PageStats

Daily aggregated statistics per page.

```sql
CREATE TABLE PageStats (
    flipbook_id UNIQUEIDENTIFIER NOT NULL,
    page_num INT NOT NULL,
    stat_date DATE NOT NULL,
    views INT NOT NULL DEFAULT 0,
    avg_time_sec INT NOT NULL DEFAULT 0,
    created_at DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
    updated_at DATETIME2 NOT NULL DEFAULT GETUTCDATE(),

    PRIMARY KEY (flipbook_id, page_num, stat_date),

    CONSTRAINT FK_PageStats_Flipbook FOREIGN KEY (flipbook_id)
        REFERENCES Flipbooks(id) ON DELETE CASCADE,

    INDEX IX_PageStats_StatDate (stat_date DESC)
);
```

---

### 16. AuditLogs

System-wide audit trail for critical operations.

```sql
CREATE TABLE AuditLogs (
    id BIGINT IDENTITY(1,1) PRIMARY KEY,
    user_id UNIQUEIDENTIFIER,
    publisher_id UNIQUEIDENTIFIER,
    action NVARCHAR(50) NOT NULL,
    entity_type NVARCHAR(50) NOT NULL,
    entity_id UNIQUEIDENTIFIER,
    old_values NVARCHAR(MAX),                      -- JSON
    new_values NVARCHAR(MAX),                      -- JSON
    ip_address NVARCHAR(45),
    created_at DATETIME2 NOT NULL DEFAULT GETUTCDATE(),

    INDEX IX_AuditLogs_UserId (user_id),
    INDEX IX_AuditLogs_PublisherId (publisher_id),
    INDEX IX_AuditLogs_EntityType (entity_type),
    INDEX IX_AuditLogs_CreatedAt (created_at DESC)
);
```

**Sample Actions:**
- `flipbook_created`, `flipbook_deleted`, `member_invited`, `role_changed`, `plan_upgraded`

---

## Indexes

### Composite Indexes for Common Queries

```sql
-- Fetch flipbooks by publisher with filters
CREATE INDEX IX_Flipbooks_Publisher_Status_CreatedAt
ON Flipbooks (publisher_id, status, created_at DESC)
WHERE deleted_at IS NULL;

-- Viewer access check
CREATE INDEX IX_ViewerAccess_User_Flipbook
ON ViewerGroupMembers (user_id)
INCLUDE (group_id);

-- Analytics date range queries
CREATE INDEX IX_FlipbookStats_Flipbook_DateRange
ON FlipbookStats (flipbook_id, stat_date DESC);

-- Team member lookups
CREATE INDEX IX_PublisherMembers_Publisher_Role
ON PublisherMembers (publisher_id, role);
```

### Full-Text Indexes (Optional)

```sql
-- Enable full-text search on flipbook titles and descriptions
CREATE FULLTEXT CATALOG FlipbookCatalog AS DEFAULT;

CREATE FULLTEXT INDEX ON Flipbooks(title, description)
KEY INDEX PK__Flipbook__<auto_generated>;
```

---

## Constraints & Business Rules

### Quota Enforcement (Application-Level)

These checks are enforced in the API layer:

```sql
-- Example: Check before uploading a flipbook
SELECT
    p.max_flipbooks,
    COUNT(f.id) as current_count
FROM Publishers pub
JOIN Plans p ON pub.plan_id = p.id
LEFT JOIN Flipbooks f ON pub.id = f.publisher_id AND f.deleted_at IS NULL
WHERE pub.id = @publisher_id
GROUP BY p.max_flipbooks
HAVING p.max_flipbooks <> -1 AND COUNT(f.id) >= p.max_flipbooks;
```

### Cascade Rules Summary

| Parent Table | Child Table | On Delete |
|--------------|-------------|-----------|
| Publishers | Flipbooks | CASCADE |
| Publishers | PublisherMembers | CASCADE |
| Publishers | ViewerGroups | CASCADE |
| Publishers | UserWorkspacePreferences | CASCADE |
| Flipbooks | FlipbookPages | CASCADE |
| Flipbooks | AnalyticsEvents | CASCADE |
| ViewerGroups | ViewerGroupMembers | CASCADE |
| Users | PublisherMembers | CASCADE |
| Users | ViewerGroupMembers | CASCADE |
| Users | UserWorkspacePreferences | CASCADE |

---

## Views

### v_PublisherMembersWithUsers

Denormalized view for team management UI.

```sql
CREATE VIEW v_PublisherMembersWithUsers AS
SELECT
    pm.id,
    pm.publisher_id,
    pm.user_id,
    pm.role,
    pm.joined_at,
    u.email,
    u.display_name,
    u.avatar_url,
    inviter.display_name as invited_by_name
FROM PublisherMembers pm
JOIN Users u ON pm.user_id = u.id
LEFT JOIN Users inviter ON pm.invited_by = inviter.id;
```

### v_FlipbookAccessControl

Check if a user can access a flipbook.

```sql
CREATE VIEW v_FlipbookAccessControl AS
SELECT DISTINCT
    f.id as flipbook_id,
    vgm.user_id,
    f.visibility,
    f.publisher_id
FROM Flipbooks f
LEFT JOIN FlipbookAccess fa ON f.id = fa.flipbook_id
LEFT JOIN ViewerGroupMembers vgm ON fa.group_id = vgm.group_id
WHERE f.deleted_at IS NULL;
```

### v_PublisherQuotaUsage

Real-time quota usage for billing UI.

```sql
CREATE VIEW v_PublisherQuotaUsage AS
SELECT
    pub.id as publisher_id,
    pub.name,
    pub.storage_used_mb,
    p.max_storage_mb,
    p.max_flipbooks,
    COUNT(f.id) as current_flipbooks,
    CASE
        WHEN p.max_flipbooks = -1 THEN 0
        ELSE (COUNT(f.id) * 100.0 / p.max_flipbooks)
    END as flipbook_usage_percent,
    (pub.storage_used_mb * 100.0 / p.max_storage_mb) as storage_usage_percent
FROM Publishers pub
JOIN Plans p ON pub.plan_id = p.id
LEFT JOIN Flipbooks f ON pub.id = f.publisher_id AND f.deleted_at IS NULL
GROUP BY
    pub.id, pub.name, pub.storage_used_mb,
    p.max_storage_mb, p.max_flipbooks;
```

### v_UserWorkspaceSwitcher

Optimized view for workspace switcher UI component.

```sql
CREATE VIEW v_UserWorkspaceSwitcher AS
SELECT
    pm.user_id,
    p.id as publisher_id,
    p.name as workspace_name,
    p.slug,
    p.logo_url,
    pm.role,
    pl.name as plan_type,
    uwp.is_favorited,
    uwp.last_accessed_at,
    CASE
        WHEN uwp.is_favorited = 1 THEN 1
        WHEN uwp.last_accessed_at IS NOT NULL THEN 2
        ELSE 3
    END as sort_priority
FROM PublisherMembers pm
JOIN Publishers p ON pm.publisher_id = p.id
JOIN Plans pl ON p.plan_id = pl.id
LEFT JOIN UserWorkspacePreferences uwp
    ON uwp.user_id = pm.user_id AND uwp.publisher_id = p.id;
```

**Usage:**
```sql
-- Get workspaces for workspace switcher dropdown
SELECT *
FROM v_UserWorkspaceSwitcher
WHERE user_id = @user_id
ORDER BY sort_priority, last_accessed_at DESC NULLS LAST, workspace_name;
```

---

## Sample Queries

### 1. Get User's Workspaces (Publishers) with Role and Preferences

Retrieves all workspaces a user belongs to, ordered by favorites and last accessed.

```sql
SELECT
    p.id,
    p.name,
    p.slug,
    p.logo_url,
    pm.role,
    pl.display_name as plan_name,
    pl.name as plan_type,
    uwp.is_favorited,
    uwp.last_accessed_at,
    pm.joined_at,
    -- Calculate workspace member count
    (SELECT COUNT(*) FROM PublisherMembers WHERE publisher_id = p.id) as member_count,
    -- Calculate flipbook count
    (SELECT COUNT(*) FROM Flipbooks WHERE publisher_id = p.id AND deleted_at IS NULL) as flipbook_count
FROM PublisherMembers pm
JOIN Publishers p ON pm.publisher_id = p.id
JOIN Plans pl ON p.plan_id = pl.id
LEFT JOIN UserWorkspacePreferences uwp ON uwp.user_id = pm.user_id AND uwp.publisher_id = p.id
WHERE pm.user_id = @user_id
ORDER BY
    uwp.is_favorited DESC,           -- Favorited workspaces first
    uwp.last_accessed_at DESC NULLS LAST,  -- Then by recently accessed
    pm.joined_at DESC;               -- Finally by join date
```

### 2. List Flipbooks with Pagination and Filters

```sql
SELECT
    f.id,
    f.title,
    f.slug,
    f.visibility,
    f.status,
    f.page_count,
    f.thumbnail_url,
    f.created_at,
    u.display_name as uploaded_by_name
FROM Flipbooks f
JOIN Users u ON f.uploaded_by = u.id
WHERE f.publisher_id = @publisher_id
    AND f.deleted_at IS NULL
    AND (@status IS NULL OR f.status = @status)
    AND (@search IS NULL OR f.title LIKE '%' + @search + '%')
ORDER BY f.created_at DESC
OFFSET @offset ROWS
FETCH NEXT @page_size ROWS ONLY;
```

### 3. Check Viewer Access to Flipbook

```sql
DECLARE @has_access BIT = 0;

-- Check if flipbook is public
IF EXISTS (
    SELECT 1 FROM Flipbooks
    WHERE id = @flipbook_id
        AND visibility = 'public'
        AND status = 'ready'
        AND deleted_at IS NULL
)
    SET @has_access = 1;

-- Check if user is in authorized viewer group
IF @user_id IS NOT NULL AND @has_access = 0
BEGIN
    IF EXISTS (
        SELECT 1
        FROM Flipbooks f
        JOIN FlipbookAccess fa ON f.id = fa.flipbook_id
        JOIN ViewerGroupMembers vgm ON fa.group_id = vgm.group_id
        WHERE f.id = @flipbook_id
            AND vgm.user_id = @user_id
            AND f.deleted_at IS NULL
    )
        SET @has_access = 1;
END

-- Check if user is publisher team member
IF @user_id IS NOT NULL AND @has_access = 0
BEGIN
    IF EXISTS (
        SELECT 1
        FROM Flipbooks f
        JOIN PublisherMembers pm ON f.publisher_id = pm.publisher_id
        WHERE f.id = @flipbook_id
            AND pm.user_id = @user_id
            AND f.deleted_at IS NULL
    )
        SET @has_access = 1;
END

SELECT @has_access as has_access;
```

### 4. Get Analytics Summary for Date Range

```sql
SELECT
    f.id,
    f.title,
    SUM(fs.total_views) as total_views,
    SUM(fs.unique_views) as unique_views,
    AVG(fs.avg_time_sec) as avg_time_seconds
FROM Flipbooks f
LEFT JOIN FlipbookStats fs ON f.id = fs.flipbook_id
WHERE f.publisher_id = @publisher_id
    AND f.deleted_at IS NULL
    AND fs.stat_date BETWEEN @start_date AND @end_date
GROUP BY f.id, f.title
ORDER BY total_views DESC;
```

### 5. Page Heatmap for Flipbook

```sql
SELECT
    page_num,
    SUM(views) as total_views,
    AVG(avg_time_sec) as avg_time_seconds
FROM PageStats
WHERE flipbook_id = @flipbook_id
    AND stat_date BETWEEN @start_date AND @end_date
GROUP BY page_num
ORDER BY page_num;
```

### 6. Get User's Viewer Group Memberships Across All Publishers

Retrieves all viewer groups a user belongs to, showing which publishers they're associated with.

```sql
SELECT
    vg.id as group_id,
    vg.name as group_name,
    vg.description,
    p.id as publisher_id,
    p.name as publisher_name,
    p.slug as publisher_slug,
    vgm.added_at,
    -- Count of flipbooks this group can access
    (SELECT COUNT(DISTINCT flipbook_id)
     FROM FlipbookAccess
     WHERE group_id = vg.id) as accessible_flipbooks_count
FROM ViewerGroupMembers vgm
JOIN ViewerGroups vg ON vgm.group_id = vg.id
JOIN Publishers p ON vg.publisher_id = p.id
WHERE vgm.user_id = @user_id
ORDER BY p.name, vg.name;
```

### 7. Update User's Workspace Preferences

Track workspace access and update preferences.

```sql
-- Update or insert workspace preferences when user switches workspace
MERGE INTO UserWorkspacePreferences AS target
USING (SELECT @user_id AS user_id, @publisher_id AS publisher_id) AS source
ON target.user_id = source.user_id AND target.publisher_id = source.publisher_id
WHEN MATCHED THEN
    UPDATE SET
        last_accessed_at = GETUTCDATE(),
        updated_at = GETUTCDATE()
WHEN NOT MATCHED THEN
    INSERT (user_id, publisher_id, last_accessed_at)
    VALUES (source.user_id, source.publisher_id, GETUTCDATE());
```

### 8. Toggle Workspace Favorite

```sql
UPDATE UserWorkspacePreferences
SET is_favorited = CASE WHEN is_favorited = 1 THEN 0 ELSE 1 END,
    updated_at = GETUTCDATE()
WHERE user_id = @user_id
    AND publisher_id = @publisher_id;

-- If no preference record exists, create one with favorited=true
IF @@ROWCOUNT = 0
BEGIN
    INSERT INTO UserWorkspacePreferences (user_id, publisher_id, is_favorited, last_accessed_at)
    VALUES (@user_id, @publisher_id, 1, GETUTCDATE());
END
```

### 9. Soft Delete Flipbook

```sql
UPDATE Flipbooks
SET deleted_at = GETUTCDATE(),
    updated_at = GETUTCDATE()
WHERE id = @flipbook_id
    AND publisher_id = @publisher_id
    AND deleted_at IS NULL;

-- Update storage quota
UPDATE Publishers
SET storage_used_mb = storage_used_mb - (
    SELECT ISNULL(size_mb, 0) FROM Flipbooks WHERE id = @flipbook_id
),
updated_at = GETUTCDATE()
WHERE id = @publisher_id;
```

---

## Migration Strategy

### Initial Seed Data

```sql
-- Insert default plans
INSERT INTO Plans (name, display_name, max_flipbooks, max_storage_mb, max_page_count, max_team_members, price_monthly, lemonsqueezy_variant_id) VALUES
('free', 'Free', 3, 100, 50, 1, 0.00, NULL),
('starter', 'Starter', 10, 500, 100, 5, 19.00, 'variant_starter'),
('pro', 'Pro', 50, 2000, 200, 20, 49.00, 'variant_pro'),
('enterprise', 'Enterprise', -1, 10000, -1, -1, 199.00, 'variant_enterprise');
```

### Triggers for Audit Trails and Workspace Management

```sql
-- Auto-update timestamp on Flipbooks
CREATE TRIGGER trg_Flipbooks_Update_Timestamp
ON Flipbooks
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE Flipbooks
    SET updated_at = GETUTCDATE()
    FROM Flipbooks f
    INNER JOIN inserted i ON f.id = i.id;
END;
GO

-- Auto-create workspace preferences when user joins a publisher
CREATE TRIGGER trg_PublisherMembers_Create_Preferences
ON PublisherMembers
AFTER INSERT
AS
BEGIN
    SET NOCOUNT ON;

    INSERT INTO UserWorkspacePreferences (user_id, publisher_id, last_accessed_at)
    SELECT
        i.user_id,
        i.publisher_id,
        GETUTCDATE()
    FROM inserted i
    WHERE NOT EXISTS (
        SELECT 1
        FROM UserWorkspacePreferences uwp
        WHERE uwp.user_id = i.user_id
            AND uwp.publisher_id = i.publisher_id
    );
END;
GO

-- Update publisher storage when flipbook is soft deleted
CREATE TRIGGER trg_Flipbooks_Update_Storage_On_Delete
ON Flipbooks
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;

    -- Only trigger if deleted_at changed from NULL to a value
    IF UPDATE(deleted_at)
    BEGIN
        UPDATE Publishers
        SET storage_used_mb = storage_used_mb - i.size_mb,
            updated_at = GETUTCDATE()
        FROM Publishers p
        INNER JOIN inserted i ON p.id = i.publisher_id
        INNER JOIN deleted d ON i.id = d.id
        WHERE d.deleted_at IS NULL
            AND i.deleted_at IS NOT NULL
            AND i.size_mb IS NOT NULL;
    END
END;
GO
```

---

## Performance Considerations

1. **Partitioning**: Consider partitioning `AnalyticsEvents` by `created_at` (monthly) for tables exceeding 100M rows
2. **Archival**: Move old analytics events to cold storage after 90 days
3. **Materialized Views**: Use indexed views for complex aggregations
4. **Connection Pooling**: Configure max pool size based on expected concurrent users
5. **Read Replicas**: Use read replicas for analytics queries to reduce load on primary

---

## Backup & Recovery

- **Daily Full Backups**: Scheduled at 2 AM UTC
- **Hourly Differential Backups**: During business hours
- **Transaction Log Backups**: Every 15 minutes
- **Point-in-Time Recovery**: 30-day retention
- **Geo-Redundant Storage**: Enabled for disaster recovery

---

## Workspace Model - Implementation Guide

### Multi-Workspace User Experience

The schema implements a **workspace-based multi-tenancy model** where:

1. **One User, Multiple Workspaces**: A single user account (e.g., `alice@example.com`) can be a member of multiple publisher organizations
2. **Different Roles Per Workspace**: Alice can be an `admin` at "Acme Corp" and an `editor` at "TechBooks Inc"
3. **Isolated Workspace Data**: Each publisher/workspace has completely isolated:
   - Flipbooks and content
   - Team members
   - Billing and subscriptions
   - Viewer groups
   - Analytics

### Visual Representation: One User, Multiple Workspaces

```
┌─────────────────────────────────────────────────────────────────┐
│  Single User Account: alice@example.com (User ID: user-123)    │
└────────┬───────────────────────┬──────────────────┬─────────────┘
         │                       │                  │
         │ M:N via              │ M:N via         │ M:N via
         │ PublisherMembers     │ PublisherMembers│ PublisherMembers
         ▼                       ▼                  ▼
┌────────────────────┐  ┌────────────────┐  ┌─────────────────┐
│ Publisher 1        │  │ Publisher 2    │  │ Publisher 3     │
│ "Alice's Books"    │  │ "Acme Corp"    │  │ "TechPress Ltd" │
│                    │  │                │  │                 │
│ Alice's Role: OWNER│  │ Alice's: ADMIN │  │ Alice's: EDITOR │
│ Plan: Pro          │  │ Plan: Enterprise│ │ Plan: Starter   │
│ Storage: 450 MB    │  │ Storage: 1.2 GB│  │ Storage: 120 MB │
└────────────────────┘  └────────────────┘  └─────────────────┘

Database Records in PublisherMembers table:
┌──────────────┬──────────┬──────┐
│ publisher_id │ user_id  │ role │
├──────────────┼──────────┼──────┤
│ pub-1        │ user-123 │ owner│  ← Same user_id
│ pub-2        │ user-123 │ admin│  ← Same user_id
│ pub-3        │ user-123 │ editor│ ← Same user_id
└──────────────┴──────────┴──────┘
```

### Visual Representation: One User, Multiple Viewer Groups

```
┌─────────────────────────────────────────────────────────────────┐
│  Single User: viewer@example.com (User ID: user-456)           │
└────┬──────────────┬──────────────┬──────────────┬──────────────┘
     │              │              │              │
     │ M:N via      │ M:N via      │ M:N via      │ M:N via
     │ ViewerGroup  │ ViewerGroup  │ ViewerGroup  │ ViewerGroup
     │ Members      │ Members      │ Members      │ Members
     ▼              ▼              ▼              ▼
┌─────────────┐ ┌─────────────┐ ┌─────────────┐ ┌─────────────┐
│ Group 1     │ │ Group 2     │ │ Group 3     │ │ Group 4     │
│"Beta Testers│ │"VIP Readers"│ │ "External   │ │ "Partners"  │
│             │ │             │ │  Reviewers" │ │             │
│Publisher: A │ │Publisher: A │ │Publisher: B │ │Publisher: C │
│Access: 5    │ │Access: 12   │ │Access: 3    │ │Access: 8    │
│flipbooks    │ │flipbooks    │ │flipbooks    │ │flipbooks    │
└─────────────┘ └─────────────┘ └─────────────┘ └─────────────┘

Database Records in ViewerGroupMembers table:
┌──────────┬──────────┐
│ group_id │ user_id  │
├──────────┼──────────┤
│ group-1  │ user-456 │  ← Same user_id, different groups
│ group-2  │ user-456 │  ← Same user_id, different groups
│ group-3  │ user-456 │  ← Same user_id, different groups
│ group-4  │ user-456 │  ← Same user_id, different groups
└──────────┴──────────┘

Note: Groups can belong to different publishers!
```

### Workspace Switcher Implementation

**Frontend Flow:**

```
1. User logs in → Fetch all workspaces via v_UserWorkspaceSwitcher view
2. Display workspace selector (ordered by favorites → recently accessed → alphabetical)
3. User selects workspace → Update last_accessed_at in UserWorkspacePreferences
4. Store current workspace_id in user session/localStorage
5. All subsequent API calls include workspace_id in context/headers
```

**Backend API Pattern:**

```typescript
// Middleware to verify user has access to requested workspace
async function verifyWorkspaceAccess(userId: string, publisherId: string) {
  const membership = await db.query(`
    SELECT role FROM PublisherMembers
    WHERE user_id = @userId AND publisher_id = @publisherId
  `);

  if (!membership) {
    throw new ForbiddenError('User is not a member of this workspace');
  }

  return membership.role;
}
```

### Viewer Groups Across Workspaces

**Important Design Decision:**

ViewerGroups are **scoped to a single publisher** (via `publisher_id` foreign key), but a **user can be a member of viewer groups across different publishers**:

```
User: viewer@example.com
├─ Member of "Beta Testers" group (Publisher A)
│  └─ Can access Flipbook X, Flipbook Y
└─ Member of "VIP Readers" group (Publisher B)
   └─ Can access Flipbook Z
```

This allows:
- User authenticates once with Firebase
- Can view flipbooks from multiple publishers they have viewer access to
- Each publisher controls their own viewer groups independently

### Example User Journey

**Alice's Account:**

```sql
-- Alice is a member of 3 workspaces
SELECT * FROM PublisherMembers WHERE user_id = 'alice-user-id';

-- Results:
-- | publisher_id | role   | workspace_name  |
-- |--------------|--------|-----------------|
-- | pub-1        | owner  | Alice's Books   |
-- | pub-2        | admin  | Acme Corp       |
-- | pub-3        | editor | TechPress Ltd   |

-- Alice favorites her own workspace
UPDATE UserWorkspacePreferences
SET is_favorited = 1
WHERE user_id = 'alice-user-id' AND publisher_id = 'pub-1';

-- Workspace switcher query returns ordered list:
-- 1. Alice's Books ⭐ (favorited)
-- 2. TechPress Ltd (last accessed 2 hours ago)
-- 3. Acme Corp (last accessed 3 days ago)
```

### Database Schema Benefits

| Requirement | Solution |
|-------------|----------|
| User belongs to multiple orgs | Many-to-many via `PublisherMembers` junction table |
| Different roles per org | `role` field in `PublisherMembers` (user-specific per workspace) |
| Recent workspaces | `last_accessed_at` in `UserWorkspacePreferences` |
| Favorite workspaces | `is_favorited` in `UserWorkspacePreferences` |
| Viewer access across orgs | `ViewerGroupMembers` allows cross-publisher group membership |
| Isolated billing | Each `Publisher` has own `Subscription` (1:1 relationship) |
| Per-workspace settings | JSON columns in `UserWorkspacePreferences` |

---

## Security Considerations

### Row-Level Security (RLS) Recommendations

For enhanced security, implement Row-Level Security policies:

```sql
-- Example: Ensure users can only query their own workspaces
CREATE SECURITY POLICY PublisherMemberSecurity
ON PublisherMembers
ADD FILTER PREDICATE dbo.fn_UserHasWorkspaceAccess(user_id)
WITH (STATE = ON);

-- Function to check current authenticated user
CREATE FUNCTION dbo.fn_UserHasWorkspaceAccess(@user_id UNIQUEIDENTIFIER)
RETURNS BIT
AS
BEGIN
    RETURN CASE
        WHEN @user_id = CONVERT(UNIQUEIDENTIFIER, SESSION_CONTEXT(N'current_user_id'))
        THEN 1
        ELSE 0
    END
END;
```

### API Authorization Patterns

1. **Workspace Context Required**: Every API endpoint (except auth/signup) must include workspace context
2. **Role-Based Authorization**: Check user's role in the workspace before allowing operations
3. **Viewer Group Validation**: When serving flipbooks, verify user is in authorized viewer group OR is team member

---

**Document Status:** Ready for Implementation
**Next Steps:** Generate migration scripts and seed data
**Total Tables:** 16 tables + 3 views
