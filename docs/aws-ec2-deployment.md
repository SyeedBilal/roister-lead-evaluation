# AWS EC2 + S3 + Nginx Deployment Guide

This setup runs:
- **PostgreSQL**: **AWS RDS** (managed PostgreSQL 16; no local Postgres container on EC2)
- **Backend API** (`node dist/server.js` in Docker, bound to `127.0.0.1:4000`)
- **Backend Worker** (`node dist/worker.js` in Docker, `2 GB` heap limit by default)
- **Frontend + Reverse Proxy** (`nginx:1.27-alpine` on port `80`, serving `/usr/share/nginx/html` and proxying `/api/` → `http://api:4000/api/`)
- **Object Storage**: **AWS S3** (`STORAGE_PROVIDER=s3`)

---

## 1. AWS RDS PostgreSQL Setup

1. Create an **AWS RDS PostgreSQL 16** instance (database name e.g. `roister_leads`).
2. In the RDS **VPC Security Group**, add an inbound rule for **PostgreSQL (TCP 5432)** allowing traffic **only from your EC2 instance's Security Group**.
3. Use `sslmode=require` in your `DATABASE_URL`:
   ```env
   DATABASE_URL=postgresql://roister:STRONG_PASSWORD@your-rds-endpoint.rds.amazonaws.com:5432/roister_leads?schema=public&sslmode=require
   ```

---

## 2. AWS S3 Bucket & IAM Setup

1. Create an S3 bucket (e.g. `roister-leads-prod`) in your target region (e.g. `us-east-1`).
2. **Configure S3 CORS** (required so the browser can upload CSV/PDF files directly via presigned `PUT` / multipart URLs and read the `ETag` header):
   ```json
   [
     {
       "AllowedHeaders": ["*"],
       "AllowedMethods": ["GET", "PUT", "POST", "HEAD"],
       "AllowedOrigins": ["https://your-domain.com", "http://YOUR_EC2_PUBLIC_IP"],
       "ExposeHeaders": ["ETag"],
       "MaxAgeSeconds": 3000
     }
   ]
   ```
3. Attach an IAM Policy (via an EC2 Instance Profile or IAM User keys `S3_ACCESS_KEY_ID` / `S3_SECRET_ACCESS_KEY`) granting `s3:PutObject`, `s3:GetObject`, `s3:DeleteObject`, `s3:AbortMultipartUpload`, `s3:ListBucketMultipartUploads`, and `s3:ListBucket` on `arn:aws:s3:::roister-leads-prod` and `arn:aws:s3:::roister-leads-prod/*`.

---

## 3. EC2 Server Preparation

On an Ubuntu 24.04 / Amazon Linux EC2 instance (with ports `22`, `80`, and optionally `443` open in the Security Group):

```bash
# Install Docker & Docker Compose plugin, then create deploy directory
sudo mkdir -p /opt/roister
sudo chown "$USER":"$USER" /opt/roister
```

Create `/opt/roister/.env` with your production values:

```env
NODE_ENV=production
PORT=4000
CORS_ORIGIN=http://YOUR_EC2_PUBLIC_IP

DATABASE_URL=postgresql://roister:STRONG_PASSWORD@your-rds-endpoint.rds.amazonaws.com:5432/roister_leads?schema=public&sslmode=require
API_DB_POOL_SIZE=10
WORKER_DB_POOL_SIZE=10
PGBOSS_POOL_SIZE=5

STORAGE_PROVIDER=s3
S3_BUCKET=roister-leads-prod
S3_REGION=us-east-1
S3_ACCESS_KEY_ID=YOUR_AWS_ACCESS_KEY_ID
S3_SECRET_ACCESS_KEY=YOUR_AWS_SECRET_ACCESS_KEY

MAX_CSV_SIZE_BYTES=115343360
MAX_PDF_SIZE_BYTES=20971520

AI_PROVIDER=cloudflare
AI_FALLBACK_PROVIDERS=cloudflare,groq,gemini,openai
CLOUDFLARE_ACCOUNT_ID=...
CLOUDFLARE_API_TOKEN=...
GROQ_API_KEY=...
GEMINI_API_KEY=...
```

---

## 4. GitHub Actions CI/CD Secrets & Variables

In your GitHub repository → **Settings → Secrets and variables → Actions**:

### Required Secrets
- `EC2_HOST`: EC2 public IP or hostname
- `EC2_USER`: SSH username (e.g. `ubuntu` or `ec2-user`)
- `EC2_SSH_KEY`: Private SSH key matching the EC2 key pair
- `EC2_PORT`: *(optional, defaults to `22`)*

### Optional Variables
- `DEPLOY_PATH`: *(defaults to `/opt/roister`)*

Every push to `main` runs `ci` (typecheck, lint, build, unit tests) → `build-and-push` (pushes tagged Docker images to `ghcr.io`) → `deploy` (runs Prisma migrations, rolls `api`, `worker`, and `frontend` containers on EC2, and verifies `http://127.0.0.1/api/health`).
