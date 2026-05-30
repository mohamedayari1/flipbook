# Flipbook SaaS — System Design & Implementation Spec

> This document is the single source of truth for the coding agent.
> Read it fully before writing any code. Follow every section in order.

---

## 1. Project Overview

A multi-tenant SaaS platform where **publishers** upload PDFs that are rendered as interactive flipbooks, and **viewers** consume them under access rules set by publishers. Think Flipsnack.

---

## 2. Tech Stack — Non-Negotiable

| Layer | Technology |
|---|---|
| Frontend | React 18 + Vite + React Router v6 |
| Backend | Node.js + Express.js |
| Auth | Firebase Authentication (JWT) |
| Primary DB | SQL Server (via `mssql` package) |
| File Storage | Azure Blob Storage (via `@azure/storage-blob`) |
| PDF Processing | `pdf2pic` + `sharp` (page image conversion) |
| Flipbook Viewer | `page-flip` (StPageFlip) |
| Job Queue | `bull` + Redis (background workers) |
| Payments | Lemon Squeezy (webhooks for subscription lifecycle) |
| CDN | Azure CDN fronting Blob Storage |

---

## 3. Monorepo Structure

```
/
├── client/                  # React SPA (Vite)
│   ├── src/
│   │   ├── api/             # All fetch calls to Express (one file per domain)
│   │   ├── components/      # Shared UI components
│   │   ├── pages/           # Route-level components
│   │   ├── hooks/           # Custom React hooks
│   │   ├── context/         # AuthContext, PublisherContext
│   │   └── main.jsx
│   └── vite.config.js
│
├── server/                  # Express API
│   ├── src/
│   │   ├── config/          # DB, Azure, Firebase Admin, Redis config
│   │   ├── middleware/       # auth, requireRole, checkQuota, errorHandler
│   │   ├── routes/          # One file per domain
│   │   ├── services/        # Business logic, no HTTP concerns
│   │   ├── workers/         # Bull queue processors
│   │   └── app.js
│   └── package.json
│
├── shared/                  # Types/constants shared across client & server
└── docker-compose.yml       # Redis + SQL Server for local dev
```

---

## 4. Database Schema (SQL Server)

> Run migrations in the exact order listed. Use `db-migrate` or raw SQL scripts under `server/migrations/`.

### 4.1 Users & Identity

```sql
CREATE TABLE Users (
  id            UNIQUEIDENTIFIER  DEFAULT NEWID() PRIMARY KEY,
  firebase_uid  NVARCHAR(128)     NOT NULL UNIQUE,
  email         NVARCHAR(255)     NOT NULL UNIQUE,
  display_name  NVARCHAR(255),
  avatar_url    NVARCHAR(512),
  created_at    DATETIME2         DEFAULT GETUTCDATE(),
  updated_at    DATETIME2         DEFAULT GETUTCDATE()
);
```

### 4.2 Subscription Plans

```sql
CREATE TABLE Plans (
  id                UNIQUEIDENTIFIER  DEFAULT NEWID() PRIMARY KEY,
  name              NVARCHAR(64)      NOT NULL,        -- 'free', 'starter', 'pro', 'enterprise'
  max_flipbooks     INT               NOT NULL,        -- -1 = unlimited
  max_storage_mb    INT               NOT NULL,        -- total storage cap
  max_page_count    INT               NOT NULL,        -- per flipbook
  price_monthly     DECIMAL(10,2)     NOT NULL,
  lemonsqueezy_variant_id   NVARCHAR(128),
  created_at        DATETIME2         DEFAULT GETUTCDATE()
);
```

### 4.3 Publishers

```sql
CREATE TABLE Publishers (
  id               UNIQUEIDENTIFIER  DEFAULT NEWID() PRIMARY KEY,
  name             NVARCHAR(255)     NOT NULL,
  slug             NVARCHAR(128)     NOT NULL UNIQUE,  -- URL-safe, e.g. "acme-corp"
  owner_user_id    UNIQUEIDENTIFIER  NOT NULL REFERENCES Users(id),
  plan_id          UNIQUEIDENTIFIER  NOT NULL REFERENCES Plans(id),
  storage_used_mb  DECIMAL(10,2)     DEFAULT 0,
  logo_url         NVARCHAR(512),
  bio              NVARCHAR(1000),
  created_at       DATETIME2         DEFAULT GETUTCDATE(),
  updated_at       DATETIME2         DEFAULT GETUTCDATE()
);
```

### 4.4 Subscriptions

```sql
CREATE TABLE Subscriptions (
  id              UNIQUEIDENTIFIER  DEFAULT NEWID() PRIMARY KEY,
  publisher_id    UNIQUEIDENTIFIER  NOT NULL REFERENCES Publishers(id),
  plan_id         UNIQUEIDENTIFIER  NOT NULL REFERENCES Plans(id),
  lemonsqueezy_sub_id   NVARCHAR(128)     UNIQUE,
  status          NVARCHAR(32)      NOT NULL  -- 'active','past_due','cancelled','trialing'
                  CHECK (status IN ('active','past_due','cancelled','trialing')),
  period_start    DATETIME2,
  period_end      DATETIME2,
  created_at      DATETIME2         DEFAULT GETUTCDATE(),
  updated_at      DATETIME2         DEFAULT GETUTCDATE()
);
```

### 4.5 Publisher Team Members

```sql
CREATE TABLE PublisherMembers (
  id            UNIQUEIDENTIFIER  DEFAULT NEWID() PRIMARY KEY,
  publisher_id  UNIQUEIDENTIFIER  NOT NULL REFERENCES Publishers(id),
  user_id       UNIQUEIDENTIFIER  NOT NULL REFERENCES Users(id),
  role          NVARCHAR(16)      NOT NULL
                CHECK (role IN ('owner','admin','editor','analyst')),
  invited_by    UNIQUEIDENTIFIER  REFERENCES Users(id),
  joined_at     DATETIME2         DEFAULT GETUTCDATE(),
  UNIQUE (publisher_id, user_id)
);
```

**Role Structure:**

The platform has two distinct user categories:

1. **Publishing Team** (can manage flipbooks) — has 4 roles:
   - `owner` - Full control including billing and ownership transfer
   - `admin` - Manage team, flipbooks, and viewer groups
   - `editor` - Create and edit flipbooks
   - `analyst` - View-only access to analytics and reports

2. **Viewer** (external) — Can ONLY view flipbooks they have access to (not part of the publishing team)

**Publishing Team Role Capabilities:**

| Action | owner | admin | editor | analyst |
|---|---|---|---|---|
| Upload flipbook | ✅ | ✅ | ✅ | ❌ |
| Delete flipbook | ✅ | ✅ | own only | ❌ |
| Manage viewer groups | ✅ | ✅ | ❌ | ❌ |
| Manage team members | ✅ | ✅ | ❌ | ❌ |
| View analytics | ✅ | ✅ | ✅ | ✅ |
| Manage billing | ✅ | ❌ | ❌ | ❌ |
| Transfer ownership | ✅ | ❌ | ❌ | ❌ |

### 4.6 Viewer Access Control

```sql
-- Named groups of viewers per publisher (e.g. "Premium", "Company A")
CREATE TABLE ViewerGroups (
  id            UNIQUEIDENTIFIER  DEFAULT NEWID() PRIMARY KEY,
  publisher_id  UNIQUEIDENTIFIER  NOT NULL REFERENCES Publishers(id),
  name          NVARCHAR(128)     NOT NULL,
  created_at    DATETIME2         DEFAULT GETUTCDATE(),
  UNIQUE (publisher_id, name)
);

-- Which users belong to which groups
CREATE TABLE ViewerGroupMembers (
  group_id      UNIQUEIDENTIFIER  NOT NULL REFERENCES ViewerGroups(id),
  user_id       UNIQUEIDENTIFIER  NOT NULL REFERENCES Users(id),
  added_at      DATETIME2         DEFAULT GETUTCDATE(),
  PRIMARY KEY (group_id, user_id)
);
```

### 4.7 Flipbooks

```sql
CREATE TABLE Flipbooks (
  id              UNIQUEIDENTIFIER  DEFAULT NEWID() PRIMARY KEY,
  publisher_id    UNIQUEIDENTIFIER  NOT NULL REFERENCES Publishers(id),
  uploaded_by     UNIQUEIDENTIFIER  NOT NULL REFERENCES Users(id),
  title           NVARCHAR(255)     NOT NULL,
  slug            NVARCHAR(128)     NOT NULL,
  description     NVARCHAR(1000),

  -- Visibility: public | viewers_only | private
  visibility      NVARCHAR(16)      NOT NULL DEFAULT 'public'
                  CHECK (visibility IN ('public','viewers_only','private')),
  private_token   NVARCHAR(64),      -- random token for private link sharing

  -- Storage
  pdf_blob_path   NVARCHAR(512),     -- original PDF path in Blob
  page_count      INT,
  size_mb         DECIMAL(10,2),
  thumbnail_url   NVARCHAR(512),     -- CDN URL of page 1 thumbnail

  -- Processing
  status          NVARCHAR(16)      NOT NULL DEFAULT 'pending'
                  CHECK (status IN ('pending','processing','ready','error')),
  error_message   NVARCHAR(512),

  created_at      DATETIME2         DEFAULT GETUTCDATE(),
  updated_at      DATETIME2         DEFAULT GETUTCDATE(),
  deleted_at      DATETIME2,         -- soft delete
  UNIQUE (publisher_id, slug)
);

-- Which viewer groups can access a viewers_only flipbook
CREATE TABLE FlipbookAccess (
  flipbook_id   UNIQUEIDENTIFIER  NOT NULL REFERENCES Flipbooks(id),
  group_id      UNIQUEIDENTIFIER  NOT NULL REFERENCES ViewerGroups(id),
  PRIMARY KEY (flipbook_id, group_id)
);
```

### 4.8 Analytics

```sql
-- Raw event log — append-only, never update
CREATE TABLE Events (
  id              BIGINT            IDENTITY(1,1) PRIMARY KEY,
  flipbook_id     UNIQUEIDENTIFIER  NOT NULL REFERENCES Flipbooks(id),
  session_id      NVARCHAR(64)      NOT NULL,   -- client-generated UUID per visit
  viewer_user_id  UNIQUEIDENTIFIER  REFERENCES Users(id),  -- NULL = anonymous
  event_type      NVARCHAR(32)      NOT NULL
                  CHECK (event_type IN ('view_start','view_end','page_enter','page_exit','link_click')),
  page_num        INT,              -- for page_enter / page_exit / link_click
  metadata        NVARCHAR(MAX),   -- JSON: { url, duration_ms, referrer }
  occurred_at     DATETIME2         DEFAULT GETUTCDATE()
);

-- Nightly aggregation (populated by worker, queried by dashboard)
CREATE TABLE FlipbookStats (
  flipbook_id    UNIQUEIDENTIFIER  NOT NULL REFERENCES Flipbooks(id),
  stat_date      DATE              NOT NULL,
  total_views    INT               DEFAULT 0,
  unique_views   INT               DEFAULT 0,
  avg_time_sec   INT               DEFAULT 0,
  PRIMARY KEY (flipbook_id, stat_date)
);

CREATE TABLE PageStats (
  flipbook_id   UNIQUEIDENTIFIER  NOT NULL REFERENCES Flipbooks(id),
  page_num      INT               NOT NULL,
  stat_date     DATE              NOT NULL,
  views         INT               DEFAULT 0,
  avg_time_sec  INT               DEFAULT 0,
  PRIMARY KEY (flipbook_id, page_num, stat_date)
);
```

### 4.9 Indexes

```sql
CREATE INDEX IX_Users_firebase_uid   ON Users(firebase_uid);
CREATE INDEX IX_Publishers_slug      ON Publishers(slug);
CREATE INDEX IX_Flipbooks_publisher  ON Flipbooks(publisher_id) WHERE deleted_at IS NULL;
CREATE INDEX IX_Flipbooks_status     ON Flipbooks(status);
CREATE INDEX IX_Events_flipbook_date ON Events(flipbook_id, occurred_at);
CREATE INDEX IX_Events_session       ON Events(session_id);
```

---

## 5. Azure Blob Storage Layout

### Container structure

```
[container: flipbooks]          ← private, access via SAS tokens
  /{publisher_id}/{flipbook_id}/original.pdf
  /{publisher_id}/{flipbook_id}/pages/page_001.webp
  /{publisher_id}/{flipbook_id}/pages/page_002.webp
  ...
  /{publisher_id}/{flipbook_id}/thumbnail.webp

[container: public-assets]      ← public CDN access
  /publisher-logos/{publisher_id}.webp
```

### Access rules

- **Public flipbooks** → pages served via Azure CDN URL directly (no auth).
- **viewers_only / private flipbooks** → pages served via **SAS tokens** generated server-side with 1-hour TTL per request. Client receives token URLs, not permanent paths.
- Never expose raw Blob Storage URLs to the client for protected content.

---

## 6. Express API

### 6.1 Middleware Stack (applied in this order)

```
app.use(helmet())
app.use(cors({ origin: process.env.CLIENT_URL, credentials: true }))
app.use(express.json())
app.use(morgan('combined'))
app.use(authMiddleware)       ← Firebase JWT verification on all /api routes
```

### 6.2 Auth Middleware

```js
// server/src/middleware/auth.js
import { getAuth } from 'firebase-admin/auth';
import { db } from '../config/db.js';

export async function authMiddleware(req, res, next) {
  if (!req.path.startsWith('/api')) return next();

  const token = req.headers.authorization?.split('Bearer ')[1];
  if (!token) return res.status(401).json({ error: 'Unauthorized' });

  try {
    const decoded = await getAuth().verifyIdToken(token);
    // Attach full DB user to req
    const result = await db.query(
      'SELECT * FROM Users WHERE firebase_uid = @uid',
      { uid: decoded.uid }
    );
    if (!result.recordset.length) return res.status(401).json({ error: 'User not found' });
    req.user = result.recordset[0];
    next();
  } catch {
    res.status(401).json({ error: 'Invalid token' });
  }
}
```

### 6.3 Role Middleware

```js
// server/src/middleware/requireRole.js
import { db } from '../config/db.js';

export function requireRole(...roles) {
  return async (req, res, next) => {
    const publisherId = req.params.publisherId || req.body.publisherId;
    const result = await db.query(
      `SELECT role FROM PublisherMembers
       WHERE publisher_id = @pid AND user_id = @uid`,
      { pid: publisherId, uid: req.user.id }
    );
    const member = result.recordset[0];
    if (!member || !roles.includes(member.role)) {
      return res.status(403).json({ error: 'Insufficient permissions' });
    }
    req.publisherRole = member.role;
    next();
  };
}
```

### 6.4 Quota Middleware

```js
// server/src/middleware/checkQuota.js
export async function checkQuota(req, res, next) {
  const { publisherId } = req.params;
  const result = await db.query(`
    SELECT
      p.storage_used_mb,
      pl.max_storage_mb,
      pl.max_flipbooks,
      pl.max_page_count,
      (SELECT COUNT(*) FROM Flipbooks WHERE publisher_id = @pid AND deleted_at IS NULL) AS flipbook_count
    FROM Publishers p
    JOIN Plans pl ON p.plan_id = pl.id
    WHERE p.id = @pid
  `, { pid: publisherId });

  const quota = result.recordset[0];
  if (quota.flipbook_count >= quota.max_flipbooks && quota.max_flipbooks !== -1) {
    return res.status(402).json({ error: 'Flipbook limit reached for current plan' });
  }
  req.quota = quota;
  next();
}
```

### 6.5 Route Map

```
POST   /api/auth/register                          ← create User row after Firebase signup

GET    /api/publishers/:slug                       ← public publisher profile
POST   /api/publishers                             ← create publisher (auth required)
PATCH  /api/publishers/:publisherId                ← update (owner/admin)
GET    /api/publishers/:publisherId/members        ← list team
POST   /api/publishers/:publisherId/members        ← invite member
PATCH  /api/publishers/:publisherId/members/:uid   ← change role
DELETE /api/publishers/:publisherId/members/:uid   ← remove member

GET    /api/publishers/:publisherId/flipbooks      ← list (respects visibility + viewer access)
POST   /api/publishers/:publisherId/flipbooks      ← upload (multipart/form-data)
GET    /api/flipbooks/:flipbookId                  ← get meta + SAS page URLs
PATCH  /api/flipbooks/:flipbookId                  ← update title/visibility
DELETE /api/flipbooks/:flipbookId                  ← soft delete

GET    /api/publishers/:publisherId/groups         ← list viewer groups
POST   /api/publishers/:publisherId/groups         ← create group
POST   /api/publishers/:publisherId/groups/:gid/members  ← add viewer to group
DELETE /api/publishers/:publisherId/groups/:gid/members/:uid

GET    /api/publishers/:publisherId/flipbooks/:fid/access  ← list groups with access
POST   /api/publishers/:publisherId/flipbooks/:fid/access  ← grant group access
DELETE /api/publishers/:publisherId/flipbooks/:fid/access/:gid

POST   /api/analytics/event                        ← ingest viewer event (fire-and-forget)
GET    /api/analytics/:flipbookId/summary          ← aggregate stats (owner/admin/editor)
GET    /api/analytics/:flipbookId/pages            ← per-page stats

GET    /api/subscriptions/plans                    ← list available plans
GET    /api/subscriptions/current                  ← get current subscription
POST   /api/subscriptions/checkout                 ← create Lemon Squeezy checkout session
POST   /api/subscriptions/portal                   ← get customer portal URL (manage subscription)
POST   /webhooks/lemonsqueezy                      ← Lemon Squeezy webhook
```

### 6.6 Flipbook Access Resolution

Every request to `GET /api/flipbooks/:id` (viewer perspective) runs this logic server-side:

```
1. Load flipbook (visibility, publisher_id, private_token)
2. If status != 'ready' → 404

3. If visibility == 'public'
     → NO authentication required (even non-signed-up users can view)
     → return page CDN URLs directly

4. If visibility == 'private' (private link sharing)
     → NO authentication required
     → check ?token= query param matches flipbook.private_token
     → if token doesn't match → 403
     → generate SAS token URLs (1hr TTL) → return

5. If visibility == 'viewers_only'
     → Authentication REQUIRED
     → if !req.user → 401 (redirect to login)
     → check ViewerGroupMembers JOIN FlipbookAccess for (user_id, flipbook_id)
     → if no matching row → 403
     → generate SAS token URLs (1hr TTL) → return
```

**Access Control Summary:**

| Visibility | Auth Required | Access Check |
|------------|--------------|--------------|
| `public` | ❌ No | Anyone can view |
| `private` | ❌ No | Valid private token in URL |
| `viewers_only` | ✅ Yes | User must be in authorized ViewerGroup |

---

## 7. PDF Processing Worker

### Why workers?

PDF-to-image conversion is **CPU-intensive and slow** (10–60 seconds for large PDFs). If done synchronously in the HTTP request, the upload endpoint would time out and block the server. Workers decouple the upload (instant acknowledgment) from the processing (happens in the background). The client polls or listens for status changes.

### Queue setup (Bull + Redis)

```js
// server/src/workers/queues.js
import Bull from 'bull';
export const pdfQueue = new Bull('pdf-processing', {
  redis: { host: process.env.REDIS_HOST, port: 6379 }
});
```

### Upload route flow

```
POST /api/publishers/:publisherId/flipbooks
  1. Validate file (PDF only, size <= plan limit)
  2. Insert Flipbook row (status: 'pending')
  3. Stream PDF to Azure Blob: /{publisher_id}/{flipbook_id}/original.pdf
  4. Update Flipbook: pdf_blob_path, size_mb
  5. Enqueue job: pdfQueue.add({ flipbookId, publisherId, blobPath })
  6. Return 202 { flipbookId, status: 'pending' }
     ← Client shows a "processing" spinner and polls GET /api/flipbooks/:id
```

### Worker processor

```js
// server/src/workers/pdfProcessor.js
import { pdfQueue } from './queues.js';
import { fromPath } from 'pdf2pic';
import sharp from 'sharp';
import { blobService } from '../services/blobService.js';
import { db } from '../config/db.js';
import os from 'os';
import path from 'path';
import fs from 'fs/promises';

pdfQueue.process(async (job) => {
  const { flipbookId, publisherId, blobPath } = job.data;

  try {
    await db.query(
      `UPDATE Flipbooks SET status='processing' WHERE id=@id`,
      { id: flipbookId }
    );

    // 1. Download PDF from Blob to temp dir
    const tmpDir = path.join(os.tmpdir(), flipbookId);
    await fs.mkdir(tmpDir, { recursive: true });
    const pdfPath = path.join(tmpDir, 'original.pdf');
    await blobService.downloadToFile(blobPath, pdfPath);

    // 2. Convert PDF pages to WebP
    const converter = fromPath(pdfPath, {
      density: 150,
      saveFilename: 'page',
      savePath: tmpDir,
      format: 'png',         // pdf2pic outputs PNG; we re-encode to WebP via sharp
      width: 1200,
      height: 1600,
    });
    const pageCount = await getPdfPageCount(pdfPath);  // use pdf-parse

    const pageUrls = [];
    for (let i = 1; i <= pageCount; i++) {
      await converter(i);                              // writes page.i.png to tmpDir
      const pngPath = path.join(tmpDir, `page.${i}.png`);
      const webpBuffer = await sharp(pngPath).webp({ quality: 85 }).toBuffer();

      const blobPagePath = `${publisherId}/${flipbookId}/pages/page_${String(i).padStart(3,'0')}.webp`;
      await blobService.uploadBuffer(webpBuffer, blobPagePath, 'image/webp');
      pageUrls.push(blobPagePath);

      // Thumbnail = page 1
      if (i === 1) {
        const thumbBuffer = await sharp(pngPath).resize(400).webp({ quality: 75 }).toBuffer();
        await blobService.uploadBuffer(thumbBuffer, `${publisherId}/${flipbookId}/thumbnail.webp`, 'image/webp');
      }

      await job.progress(Math.round((i / pageCount) * 100));
    }

    // 3. Mark ready
    await db.query(`
      UPDATE Flipbooks
      SET status='ready', page_count=@count, updated_at=GETUTCDATE()
      WHERE id=@id
    `, { count: pageCount, id: flipbookId });

    // 4. Cleanup tmp
    await fs.rm(tmpDir, { recursive: true, force: true });

  } catch (err) {
    await db.query(`
      UPDATE Flipbooks SET status='error', error_message=@msg WHERE id=@id
    `, { msg: err.message, id: flipbookId });
    throw err;   // Bull will retry per backoff config
  }
});
```

### Worker retry policy

```js
pdfQueue.add(jobData, {
  attempts: 3,
  backoff: { type: 'exponential', delay: 5000 },
  removeOnComplete: true,
  removeOnFail: false,    // keep failed jobs for debugging
});
```

### Analytics aggregation worker (nightly)

```js
// server/src/workers/analyticsAggregator.js
// Runs via node-cron at 02:00 UTC daily
import cron from 'node-cron';

cron.schedule('0 2 * * *', async () => {
  // Aggregate yesterday's Events into FlipbookStats + PageStats
  await db.query(`
    MERGE FlipbookStats AS target
    USING (
      SELECT
        flipbook_id,
        CAST(occurred_at AS DATE) AS stat_date,
        COUNT(DISTINCT session_id) AS total_views,
        COUNT(DISTINCT viewer_user_id) AS unique_views,
        AVG(CAST(JSON_VALUE(metadata,'$.duration_ms') AS INT)) / 1000 AS avg_time_sec
      FROM Events
      WHERE event_type = 'view_end'
        AND CAST(occurred_at AS DATE) = CAST(DATEADD(day,-1,GETUTCDATE()) AS DATE)
      GROUP BY flipbook_id, CAST(occurred_at AS DATE)
    ) AS source ON target.flipbook_id = source.flipbook_id AND target.stat_date = source.stat_date
    WHEN MATCHED THEN UPDATE SET ...
    WHEN NOT MATCHED THEN INSERT ...;
  `);
});
```

---

## 8. Analytics — Client-Side Event Capture

```js
// client/src/lib/analytics.js
const SESSION_ID = crypto.randomUUID();
let pageEnterTime = null;
let currentPage = null;

const post = (payload) =>
  navigator.sendBeacon('/api/analytics/event', JSON.stringify(payload));

export const Analytics = {
  viewStart(flipbookId) {
    post({ flipbookId, sessionId: SESSION_ID, eventType: 'view_start' });
  },
  viewEnd(flipbookId) {
    post({ flipbookId, sessionId: SESSION_ID, eventType: 'view_end' });
  },
  pageEnter(flipbookId, pageNum) {
    if (currentPage !== null) {
      Analytics.pageExit(flipbookId, currentPage);
    }
    currentPage = pageNum;
    pageEnterTime = Date.now();
    post({ flipbookId, sessionId: SESSION_ID, eventType: 'page_enter', pageNum });
  },
  pageExit(flipbookId, pageNum) {
    const duration_ms = Date.now() - pageEnterTime;
    post({
      flipbookId, sessionId: SESSION_ID, eventType: 'page_exit',
      pageNum, metadata: { duration_ms }
    });
  },
  linkClick(flipbookId, pageNum, url) {
    post({ flipbookId, sessionId: SESSION_ID, eventType: 'link_click', pageNum, metadata: { url } });
  },
};
```

Wire `viewEnd` on `window.beforeunload` and `visibilitychange`.

---

## 9. Flipbook Viewer Component

```jsx
// client/src/components/FlipbookViewer.jsx
import { useEffect, useRef } from 'react';
import { PageFlip } from 'page-flip';
import { Analytics } from '../lib/analytics';

export function FlipbookViewer({ flipbookId, pageUrls }) {
  const containerRef = useRef(null);
  const flipRef = useRef(null);

  useEffect(() => {
    flipRef.current = new PageFlip(containerRef.current, {
      width: 600,
      height: 800,
      showCover: true,
      mobileScrollSupport: false,
      usePortrait: true,
    });
    flipRef.current.loadFromHTML(document.querySelectorAll('.page-img'));
    Analytics.viewStart(flipbookId);
    Analytics.pageEnter(flipbookId, 1);

    flipRef.current.on('flip', (e) => {
      Analytics.pageEnter(flipbookId, e.data + 1);
    });

    const handleUnload = () => Analytics.viewEnd(flipbookId);
    window.addEventListener('beforeunload', handleUnload);
    return () => {
      flipRef.current?.destroy();
      window.removeEventListener('beforeunload', handleUnload);
    };
  }, [flipbookId]);

  return (
    <div ref={containerRef}>
      {pageUrls.map((url, i) => (
        <div key={i} className="page-img">
          <img src={url} alt={`Page ${i + 1}`} loading="lazy" draggable={false} />
        </div>
      ))}
    </div>
  );
}
```

---

## 10. Azure Blob Service

```js
// server/src/services/blobService.js
import { BlobServiceClient, generateBlobSASQueryParameters, BlobSASPermissions, StorageSharedKeyCredential } from '@azure/storage-blob';
import { createReadStream } from 'fs';

const account = process.env.AZURE_STORAGE_ACCOUNT;
const accountKey = process.env.AZURE_STORAGE_KEY;
const credential = new StorageSharedKeyCredential(account, accountKey);
const client = new BlobServiceClient(`https://${account}.blob.core.windows.net`, credential);

export const blobService = {
  async uploadStream(readableStream, blobPath, contentType) {
    const container = client.getContainerClient('flipbooks');
    const blob = container.getBlockBlobClient(blobPath);
    await blob.uploadStream(readableStream, undefined, undefined, {
      blobHTTPHeaders: { blobContentType: contentType }
    });
  },

  async uploadBuffer(buffer, blobPath, contentType) {
    const container = client.getContainerClient('flipbooks');
    const blob = container.getBlockBlobClient(blobPath);
    await blob.uploadData(buffer, { blobHTTPHeaders: { blobContentType: contentType } });
  },

  async downloadToFile(blobPath, localPath) {
    const container = client.getContainerClient('flipbooks');
    const blob = container.getBlockBlobClient(blobPath);
    await blob.downloadToFile(localPath);
  },

  // Generates a time-limited signed URL for protected content
  generateSasUrl(blobPath, ttlMinutes = 60) {
    const expiresOn = new Date(Date.now() + ttlMinutes * 60 * 1000);
    const sasToken = generateBlobSASQueryParameters({
      containerName: 'flipbooks',
      blobName: blobPath,
      permissions: BlobSASPermissions.parse('r'),
      expiresOn,
    }, credential).toString();
    return `https://${account}.blob.core.windows.net/flipbooks/${blobPath}?${sasToken}`;
  },
};
```

---

## 11. Subscription & Billing

### Plan enforcement points

- **Upload** → `checkQuota` middleware: flipbook count + storage size.
- **Page count** → `pdfProcessor` checks `quota.max_page_count` before converting.
- **Lemon Squeezy webhook** → updates `Subscriptions` table status, changes `Publishers.plan_id` on upgrade/downgrade.

### Lemon Squeezy webhook handler

```js
// server/src/routes/subscriptions.js (excerpt)
import crypto from 'crypto';

app.post('/webhooks/lemonsqueezy', express.raw({ type: 'application/json' }), async (req, res) => {
  const signature = req.headers['x-signature'];
  const hash = crypto
    .createHmac('sha256', process.env.LEMONSQUEEZY_WEBHOOK_SECRET)
    .update(req.body)
    .digest('hex');

  if (hash !== signature) {
    return res.status(401).json({ error: 'Invalid signature' });
  }

  const event = JSON.parse(req.body);
  const { publisher_id } = event.meta.custom_data;

  switch (event.meta.event_name) {
    case 'subscription_payment_success': {
      await db.query(`
        UPDATE Subscriptions
        SET status='active', period_end=@end, updated_at=GETUTCDATE()
        WHERE publisher_id=@pid
      `, { end: new Date(event.data.attributes.renews_at), pid: publisher_id });
      break;
    }
    case 'subscription_cancelled': {
      const freePlan = await db.query(`SELECT id FROM Plans WHERE name='free'`);
      await db.query(`
        UPDATE Publishers SET plan_id=@planId WHERE id=@pid;
        UPDATE Subscriptions SET status='cancelled' WHERE publisher_id=@pid;
      `, { planId: freePlan.recordset[0].id, pid: publisher_id });
      break;
    }
    case 'subscription_updated': {
      // Handle plan upgrade/downgrade
      const newVariantId = event.data.attributes.variant_id;
      const plan = await db.query(
        `SELECT id FROM Plans WHERE lemonsqueezy_variant_id=@variantId`,
        { variantId: newVariantId.toString() }
      );
      if (plan.recordset.length) {
        await db.query(`
          UPDATE Publishers SET plan_id=@planId, updated_at=GETUTCDATE() WHERE id=@pid;
          UPDATE Subscriptions SET plan_id=@planId, updated_at=GETUTCDATE() WHERE publisher_id=@pid;
        `, { planId: plan.recordset[0].id, pid: publisher_id });
      }
      break;
    }
  }
  res.json({ received: true });
});
```

---

## 12. Environment Variables

```bash
# server/.env
NODE_ENV=development
PORT=4000
CLIENT_URL=http://localhost:5173

# SQL Server
DB_SERVER=localhost
DB_NAME=flipbook_saas
DB_USER=sa
DB_PASSWORD=your_password

# Firebase Admin
FIREBASE_PROJECT_ID=
FIREBASE_CLIENT_EMAIL=
FIREBASE_PRIVATE_KEY=

# Azure
AZURE_STORAGE_ACCOUNT=
AZURE_STORAGE_KEY=
AZURE_CDN_BASE_URL=https://your-cdn.azureedge.net

# Redis (for Bull)
REDIS_HOST=localhost

# Lemon Squeezy
LEMONSQUEEZY_API_KEY=
LEMONSQUEEZY_STORE_ID=
LEMONSQUEEZY_WEBHOOK_SECRET=

# client/.env
VITE_API_URL=http://localhost:4000
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
```

---

## 13. React App Structure & Key Pages

```
/                          → landing page (public)
/login                     → Firebase auth (email + Google)
/register                  → same page, tab switch
/dashboard                 → publisher dashboard (requires auth + publisher membership)
/dashboard/upload          → upload new flipbook
/dashboard/flipbooks       → manage flipbooks, set visibility
/dashboard/team            → manage PublisherMembers
/dashboard/viewers         → manage ViewerGroups + FlipbookAccess
/dashboard/analytics       → stats dashboard
/dashboard/billing         → current plan + usage indicators
/dashboard/subscription    → subscription management (upgrade/downgrade via Lemon Squeezy portal)
/p/:slug                   → public publisher profile (library of flipbooks)
/view/:flipbookId          → flipbook viewer (FlipbookViewer component)
/view/:flipbookId?t=TOKEN  → private link viewer (no auth required)
```

### AuthContext pattern

```jsx
// client/src/context/AuthContext.jsx
export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);       // Firebase user
  const [dbUser, setDbUser] = useState(null);   // SQL Server user row
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    return onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        const token = await firebaseUser.getIdToken();
        const res = await fetch('/api/auth/me', {
          headers: { Authorization: `Bearer ${token}` }
        });
        setDbUser(await res.json());
      }
      setUser(firebaseUser);
      setLoading(false);
    });
  }, []);

  // Attach token to every API call automatically
  const apiFetch = useCallback(async (url, options = {}) => {
    const token = await user?.getIdToken(true);   // force-refresh if near expiry
    return fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    });
  }, [user]);

  return (
    <AuthContext.Provider value={{ user, dbUser, loading, apiFetch }}>
      {children}
    </AuthContext.Provider>
  );
}
```

---

## 14. Implementation Order

Build in this sequence. Each phase produces something testable.

**Phase 1 — Foundation**
- Set up monorepo, Docker Compose (Redis + SQL Server)
- Run all migrations
- Firebase Admin SDK + `authMiddleware`
- `POST /api/auth/register` (creates User row on first login)
- React app boot + `AuthContext` + login page

**Phase 2 — Publisher Setup**
- Publisher CRUD routes
- `PublisherMembers` with role enforcement
- Publisher dashboard shell + team management UI

**Phase 3 — Upload & Processing**
- Azure Blob setup + `blobService`
- Bull queue + Redis
- Upload route → Blob → enqueue job
- `pdfProcessor` worker
- Flipbook status polling on frontend

**Phase 4 — Viewer**
- `FlipbookViewer` component with `page-flip`
- SAS token generation for protected books
- Access resolution logic
- Publisher library page `/p/:slug` with lock overlays

**Phase 5 — Access Control**
- `ViewerGroups` CRUD
- `FlipbookAccess` assignment UI
- Visibility toggle per flipbook

**Phase 6 — Analytics**
- Client-side event capture (`Analytics` lib)
- `POST /api/analytics/event` (fire-and-forget, non-blocking)
- Nightly aggregation cron worker
- Analytics dashboard UI (charts per flipbook, per page)

**Phase 7 — Billing**
- Plans table seeded
- Lemon Squeezy checkout + webhook handler
- `checkQuota` middleware enforced on upload
- Subscription management UI (upgrade/downgrade plans via customer portal)

---

## 15. Key Constraints for the Agent

- **Never do PDF conversion synchronously in an HTTP handler.** Always enqueue.
- **Never return raw Blob Storage URLs for protected content.** Always use SAS tokens with TTL.
- **Soft-delete only** for flipbooks (`deleted_at` timestamp). Never hard-delete.
- **All DB queries use parameterized inputs.** No string concatenation in SQL.
- **`getIdToken(true)`** on the client forces a token refresh before expiry. Do not cache tokens manually.
- **`navigator.sendBeacon`** for analytics events on page unload — `fetch` is not reliable there.
- **Flipbook `slug` must be unique per publisher**, not globally.
- **Private token** (`private_token`) is a `crypto.randomUUID()` generated server-side at creation and never regenerated unless the publisher explicitly resets it.
- **Role checks happen in middleware**, not inside service functions. Services are role-agnostic.
- **Lemon Squeezy webhook route must use `express.raw()`** before `express.json()` globally — mount it before the JSON middleware.
