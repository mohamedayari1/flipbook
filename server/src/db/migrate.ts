import { closePool, sql } from '../config/db.js';
import { env } from '../config/env.js';

/**
 * Database migration script
 * Creates database and all tables in the correct order
 */
async function migrate(): Promise<void> {
  console.log('Starting database migration...');

  // First connect to master to create database if needed
  const masterConfig: sql.config = {
    server: env.db.server,
    port: env.db.port,
    database: 'master',
    user: env.db.user,
    password: env.db.password,
    options: {
      encrypt: false,
      trustServerCertificate: true,
      enableArithAbort: true,
    },
  };

  const masterPool = await sql.connect(masterConfig);

  try {
    // Create database if not exists
    console.log('Ensuring database exists...');
    await masterPool.request().query(`
      IF NOT EXISTS (SELECT * FROM sys.databases WHERE name = 'fleepbook')
      CREATE DATABASE fleepbook
    `);
    console.log('✓ Database ready');
  } finally {
    await masterPool.close();
  }

  // Now connect to fleepbook database
  const appConfig: sql.config = {
    server: env.db.server,
    port: env.db.port,
    database: env.db.database,
    user: env.db.user,
    password: env.db.password,
    options: {
      encrypt: false,
      trustServerCertificate: true,
      enableArithAbort: true,
    },
  };

  const pool = await sql.connect(appConfig);

  try {

    // 1. Users table
    await pool.request().query(`
      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'Users')
      CREATE TABLE Users (
        id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
        firebase_uid NVARCHAR(128) NOT NULL UNIQUE,
        email NVARCHAR(255) NOT NULL UNIQUE,
        display_name NVARCHAR(100),
        avatar_url NVARCHAR(500),
        email_verified BIT NOT NULL DEFAULT 0,
        created_at DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
        updated_at DATETIME2 NOT NULL DEFAULT GETUTCDATE()
      )
    `);
    console.log('✓ Users table');

    // 2. Plans table
    await pool.request().query(`
      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'Plans')
      CREATE TABLE Plans (
        id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
        name NVARCHAR(50) NOT NULL UNIQUE,
        display_name NVARCHAR(100) NOT NULL,
        description NVARCHAR(500),
        max_flipbooks INT NOT NULL,
        max_storage_mb INT NOT NULL,
        max_page_count INT NOT NULL,
        max_team_members INT NOT NULL,
        price_monthly DECIMAL(10,2) NOT NULL,
        lemonsqueezy_variant_id NVARCHAR(100),
        is_active BIT NOT NULL DEFAULT 1,
        created_at DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
        updated_at DATETIME2 NOT NULL DEFAULT GETUTCDATE()
      )
    `);
    console.log('✓ Plans table');

    // 3. Publishers table
    await pool.request().query(`
      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'Publishers')
      CREATE TABLE Publishers (
        id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
        name NVARCHAR(100) NOT NULL,
        slug NVARCHAR(100) NOT NULL UNIQUE,
        owner_user_id UNIQUEIDENTIFIER NOT NULL,
        plan_id UNIQUEIDENTIFIER NOT NULL,
        storage_used_mb DECIMAL(10,2) NOT NULL DEFAULT 0,
        logo_url NVARCHAR(500),
        bio NVARCHAR(1000),
        created_at DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
        updated_at DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
        CONSTRAINT FK_Publishers_Owner FOREIGN KEY (owner_user_id) REFERENCES Users(id),
        CONSTRAINT FK_Publishers_Plan FOREIGN KEY (plan_id) REFERENCES Plans(id)
      )
    `);
    console.log('✓ Publishers table');

    // 4. Subscriptions table
    await pool.request().query(`
      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'Subscriptions')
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
        CONSTRAINT FK_Subscriptions_Publisher FOREIGN KEY (publisher_id) REFERENCES Publishers(id) ON DELETE CASCADE,
        CONSTRAINT FK_Subscriptions_Plan FOREIGN KEY (plan_id) REFERENCES Plans(id),
        CONSTRAINT CK_Subscriptions_Status CHECK (status IN ('active', 'past_due', 'cancelled', 'trialing', 'incomplete'))
      )
    `);
    console.log('✓ Subscriptions table');

    // 5. PublisherMembers table
    await pool.request().query(`
      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'PublisherMembers')
      CREATE TABLE PublisherMembers (
        id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
        publisher_id UNIQUEIDENTIFIER NOT NULL,
        user_id UNIQUEIDENTIFIER NOT NULL,
        role NVARCHAR(20) NOT NULL,
        invited_by UNIQUEIDENTIFIER,
        joined_at DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
        CONSTRAINT FK_PublisherMembers_Publisher FOREIGN KEY (publisher_id) REFERENCES Publishers(id) ON DELETE CASCADE,
        CONSTRAINT FK_PublisherMembers_User FOREIGN KEY (user_id) REFERENCES Users(id) ON DELETE CASCADE,
        CONSTRAINT FK_PublisherMembers_InvitedBy FOREIGN KEY (invited_by) REFERENCES Users(id),
        CONSTRAINT CK_PublisherMembers_Role CHECK (role IN ('owner', 'admin', 'editor', 'analyst')),
        CONSTRAINT UQ_PublisherMembers_PublisherUser UNIQUE (publisher_id, user_id)
      )
    `);
    console.log('✓ PublisherMembers table');

    // 6. Invitations table
    await pool.request().query(`
      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'Invitations')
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
        CONSTRAINT FK_Invitations_Publisher FOREIGN KEY (publisher_id) REFERENCES Publishers(id) ON DELETE CASCADE,
        CONSTRAINT FK_Invitations_InvitedBy FOREIGN KEY (invited_by) REFERENCES Users(id),
        CONSTRAINT CK_Invitations_Role CHECK (role IN ('admin', 'editor', 'analyst'))
      )
    `);
    console.log('✓ Invitations table');

    // 7. ViewerGroups table
    await pool.request().query(`
      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'ViewerGroups')
      CREATE TABLE ViewerGroups (
        id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
        publisher_id UNIQUEIDENTIFIER NOT NULL,
        name NVARCHAR(100) NOT NULL,
        description NVARCHAR(500),
        created_at DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
        updated_at DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
        CONSTRAINT FK_ViewerGroups_Publisher FOREIGN KEY (publisher_id) REFERENCES Publishers(id) ON DELETE CASCADE
      )
    `);
    console.log('✓ ViewerGroups table');

    // 8. ViewerGroupMembers table
    await pool.request().query(`
      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'ViewerGroupMembers')
      CREATE TABLE ViewerGroupMembers (
        group_id UNIQUEIDENTIFIER NOT NULL,
        user_id UNIQUEIDENTIFIER NOT NULL,
        added_at DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
        added_by UNIQUEIDENTIFIER,
        PRIMARY KEY (group_id, user_id),
        CONSTRAINT FK_ViewerGroupMembers_Group FOREIGN KEY (group_id) REFERENCES ViewerGroups(id) ON DELETE CASCADE,
        CONSTRAINT FK_ViewerGroupMembers_User FOREIGN KEY (user_id) REFERENCES Users(id) ON DELETE CASCADE,
        CONSTRAINT FK_ViewerGroupMembers_AddedBy FOREIGN KEY (added_by) REFERENCES Users(id)
      )
    `);
    console.log('✓ ViewerGroupMembers table');

    // 9. Flipbooks table
    await pool.request().query(`
      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'Flipbooks')
      CREATE TABLE Flipbooks (
        id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
        publisher_id UNIQUEIDENTIFIER NOT NULL,
        uploaded_by UNIQUEIDENTIFIER NOT NULL,
        title NVARCHAR(200) NOT NULL,
        slug NVARCHAR(200) NOT NULL,
        description NVARCHAR(2000),
        visibility NVARCHAR(20) NOT NULL DEFAULT 'public',
        private_token NVARCHAR(64) UNIQUE,
        pdf_blob_path NVARCHAR(500),
        page_count INT,
        size_mb DECIMAL(10,2),
        thumbnail_url NVARCHAR(500),
        status NVARCHAR(20) NOT NULL DEFAULT 'pending',
        error_message NVARCHAR(1000),
        created_at DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
        updated_at DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
        deleted_at DATETIME2,
        CONSTRAINT FK_Flipbooks_Publisher FOREIGN KEY (publisher_id) REFERENCES Publishers(id) ON DELETE CASCADE,
        CONSTRAINT FK_Flipbooks_UploadedBy FOREIGN KEY (uploaded_by) REFERENCES Users(id),
        CONSTRAINT CK_Flipbooks_Visibility CHECK (visibility IN ('public', 'viewers_only', 'private')),
        CONSTRAINT CK_Flipbooks_Status CHECK (status IN ('pending', 'processing', 'ready', 'error')),
        CONSTRAINT UQ_Flipbooks_PublisherSlug UNIQUE (publisher_id, slug)
      )
    `);
    console.log('✓ Flipbooks table');

    // 10. FlipbookPages table
    await pool.request().query(`
      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'FlipbookPages')
      CREATE TABLE FlipbookPages (
        id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
        flipbook_id UNIQUEIDENTIFIER NOT NULL,
        page_number INT NOT NULL,
        blob_path NVARCHAR(500) NOT NULL,
        cdn_url NVARCHAR(500),
        width INT,
        height INT,
        created_at DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
        CONSTRAINT FK_FlipbookPages_Flipbook FOREIGN KEY (flipbook_id) REFERENCES Flipbooks(id) ON DELETE CASCADE,
        CONSTRAINT UQ_FlipbookPages_FlipbookPageNum UNIQUE (flipbook_id, page_number)
      )
    `);
    console.log('✓ FlipbookPages table');

    // 11. FlipbookAccess table (NO ACTION to avoid cascade cycles in SQL Server)
    await pool.request().query(`
      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'FlipbookAccess')
      CREATE TABLE FlipbookAccess (
        flipbook_id UNIQUEIDENTIFIER NOT NULL,
        group_id UNIQUEIDENTIFIER NOT NULL,
        granted_at DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
        PRIMARY KEY (flipbook_id, group_id),
        CONSTRAINT FK_FlipbookAccess_Flipbook FOREIGN KEY (flipbook_id) REFERENCES Flipbooks(id) ON DELETE CASCADE,
        CONSTRAINT FK_FlipbookAccess_Group FOREIGN KEY (group_id) REFERENCES ViewerGroups(id) ON DELETE NO ACTION
      )
    `);
    console.log('✓ FlipbookAccess table');

    // 12. AnalyticsEvents table
    await pool.request().query(`
      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'AnalyticsEvents')
      CREATE TABLE AnalyticsEvents (
        id BIGINT IDENTITY(1,1) PRIMARY KEY,
        flipbook_id UNIQUEIDENTIFIER NOT NULL,
        session_id NVARCHAR(64) NOT NULL,
        user_id UNIQUEIDENTIFIER,
        event_type NVARCHAR(20) NOT NULL,
        page_num INT,
        duration_ms INT,
        metadata NVARCHAR(MAX),
        ip_address NVARCHAR(45),
        user_agent NVARCHAR(500),
        referrer NVARCHAR(500),
        created_at DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
        CONSTRAINT FK_AnalyticsEvents_Flipbook FOREIGN KEY (flipbook_id) REFERENCES Flipbooks(id) ON DELETE CASCADE,
        CONSTRAINT CK_AnalyticsEvents_Type CHECK (event_type IN ('view_start', 'view_end', 'page_enter', 'page_exit', 'link_click'))
      )
    `);
    console.log('✓ AnalyticsEvents table');

    // 13. FlipbookStats table
    await pool.request().query(`
      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'FlipbookStats')
      CREATE TABLE FlipbookStats (
        flipbook_id UNIQUEIDENTIFIER NOT NULL,
        stat_date DATE NOT NULL,
        total_views INT NOT NULL DEFAULT 0,
        unique_views INT NOT NULL DEFAULT 0,
        avg_time_sec INT NOT NULL DEFAULT 0,
        created_at DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
        updated_at DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
        PRIMARY KEY (flipbook_id, stat_date),
        CONSTRAINT FK_FlipbookStats_Flipbook FOREIGN KEY (flipbook_id) REFERENCES Flipbooks(id) ON DELETE CASCADE
      )
    `);
    console.log('✓ FlipbookStats table');

    // 14. PageStats table
    await pool.request().query(`
      IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'PageStats')
      CREATE TABLE PageStats (
        flipbook_id UNIQUEIDENTIFIER NOT NULL,
        page_num INT NOT NULL,
        stat_date DATE NOT NULL,
        views INT NOT NULL DEFAULT 0,
        avg_time_sec INT NOT NULL DEFAULT 0,
        created_at DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
        updated_at DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
        PRIMARY KEY (flipbook_id, page_num, stat_date),
        CONSTRAINT FK_PageStats_Flipbook FOREIGN KEY (flipbook_id) REFERENCES Flipbooks(id) ON DELETE CASCADE
      )
    `);
    console.log('✓ PageStats table');

    // Create indexes
    console.log('\nCreating indexes...');

    await pool.request().query(`
      IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_Users_FirebaseUid')
      CREATE INDEX IX_Users_FirebaseUid ON Users(firebase_uid)
    `);

    await pool.request().query(`
      IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_Publishers_Slug')
      CREATE INDEX IX_Publishers_Slug ON Publishers(slug)
    `);

    await pool.request().query(`
      IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_Flipbooks_Status')
      CREATE INDEX IX_Flipbooks_Status ON Flipbooks(status) WHERE deleted_at IS NULL
    `);

    await pool.request().query(`
      IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_AnalyticsEvents_FlipbookId')
      CREATE INDEX IX_AnalyticsEvents_FlipbookId ON AnalyticsEvents(flipbook_id, created_at DESC)
    `);

    console.log('✓ Indexes created');

    console.log('\n✅ Migration completed successfully!');

  } catch (error) {
    console.error('Migration failed:', error);
    throw error;
  } finally {
    await closePool();
  }
}

migrate().catch((err) => {
  console.error(err);
  process.exit(1);
});
