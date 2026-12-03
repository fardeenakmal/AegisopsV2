# AegisOps Bharat — Step-by-Step Deployment Guide (Vercel, Render, Docker & Kubernetes)

**Related Configs:** [`frontend/vercel.json`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/frontend/vercel.json) • [`render.yaml`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/render.yaml) • [`docker-compose.yml`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/docker-compose.yml) • [`backend/Dockerfile`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/backend/Dockerfile) • [`frontend/Dockerfile`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/frontend/Dockerfile) • [`scripts/deploy.sh`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/scripts/deploy.sh)

---

## 1. Deployment Topologies at a Glance

| Topology | Frontend Host | Backend Host | Database | Best For |
| :--- | :--- | :--- | :--- | :--- |
| **Split Cloud (Recommended)** | **Vercel** (Vite Static CDN) | **Render** (Docker Web Service) | External **MySQL 8+** (or Render Disk + H2 `local`) | Fast global CDN UI + zero-ops HTTPS API |
| **Full Docker on Render** | Render Web Service (`frontend/Dockerfile`) | Render Web Service (`backend/Dockerfile`) | External MySQL 8+ (or H2 Disk) | Single vendor dashboard via [`render.yaml`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/render.yaml) |
| **Docker Compose (VPS / VM)** | Nginx Alpine (`:80`) | Spring Boot Container (`:4000`) | MySQL 8.4 LTS + Redis 7 containers | Self-hosted cloud VM / on-prem server |
| **Kubernetes (`k8s/`)** | Nginx Deployment + Ingress | Spring Boot Deployment | MySQL + Redis Stateful workloads | State/National EOC clusters |

---

## 2. Pre-Deployment Checklist

1. **Repository & Branch**: Ensure your code is pushed to GitHub (`https://github.com/fardeenakmal/AegisopsV2` on `main`).
2. **JWT Secret**: Generate a strong random signing secret of **at least 32 characters** (`openssl rand -base64 48`) for `JWT_SECRET` (required by [`JwtTokenProvider.java`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/backend/src/main/java/com/aegisops/platform/security/JwtTokenProvider.java)).
3. **CORS & WebSockets**:
   - [`SecurityConfig.java`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/backend/src/main/java/com/aegisops/platform/security/SecurityConfig.java#L78-L90) permits cross-origin requests (`allowedOriginPatterns: *`, `allowCredentials: true`) and permits `/ws/**` and `/ws-emergency/**`.
   - Frontend REST calls in [`api.ts`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/frontend/src/services/api.ts#L3-L5) and STOMP WebSocket connections in [`stompClient.ts`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/frontend/src/services/stompClient.ts#L26-L28) both switch automatically to your hosted backend URL when `VITE_API_URL` is set.
4. **Database Profile Choice**:
   - **Production MySQL (`SPRING_PROFILES_ACTIVE=mysql`)**: Uses [`application-mysql.yml`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/backend/src/main/resources/application-mysql.yml) with Hibernate `ddl-auto: validate` and Flyway migrations `V1`–`V4` (`SPRING_FLYWAY_ENABLED=true`).
   - **Single-Node Embedded H2 (`SPRING_PROFILES_ACTIVE=local`)**: Uses [`application-local.yml`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/backend/src/main/resources/application-local.yml) (`jdbc:h2:file:./data/emergency_db;MODE=MySQL;DATABASE_TO_LOWER=TRUE`), Hibernate `ddl-auto: update`, and `flyway.enabled: false`. Attach persistent storage to `/app/data` if deploying this mode in Docker.

---

## 3. Option A: Deploy Backend on Render + Frontend on Vercel (Step-by-Step)

### Part 1 — Provision Database (Choose One)

#### Choice 1: External Managed MySQL 8+ (Recommended for Production)
Use any managed MySQL 8+ provider (e.g., Aiven for MySQL, Railway MySQL, TiDB Cloud, AWS RDS) and create a database named `emergency_db`:
1. Create database `emergency_db` (`utf8mb4` / `utf8mb4_unicode_ci`).
2. Note your connection parameters (`HOST`, `PORT`, `USER`, `PASSWORD`).
3. Format your Spring JDBC URL:
   ```text
   jdbc:mysql://<HOST>:<PORT>/emergency_db?useSSL=true&serverTimezone=UTC&characterEncoding=UTF-8
   ```
   *(If connecting to a local/private MySQL without TLS, use `useSSL=false&allowPublicKeyRetrieval=true`.)*

#### Choice 2: Embedded Persistent H2 (`local` Profile, Zero External DB)
If deploying quickly without provisioning a separate MySQL instance:
- Set `SPRING_PROFILES_ACTIVE=local` and `SPRING_FLYWAY_ENABLED=false` on Render.
- *(Optional on paid Render instances)* Mount a **Persistent Disk** at **`/app/data`** so incident reports survive container restarts (matching [`backend/Dockerfile`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/backend/Dockerfile#L26)). Without a disk, Render's free tier container filesystem resets on sleep/redeploy and re-seeds cleanly on boot.

---

### Part 2 — Deploy Spring Boot Backend on Render

1. Sign in to **[Render](https://render.com)** and click **New +** → **Web Service**.
2. Connect your GitHub repository (`fardeenakmal/AegisopsV2`) and select branch **`main`**.
3. Configure the build & runtime settings:
   - **Name**: `aegisops-backend`
   - **Language / Runtime**: **Docker**
   - **Region**: Choose nearest region (e.g., `Singapore` for lowest India latency, or `Oregon`)
   - **Root Directory**: `backend` *(or leave empty and set Dockerfile Path to `backend/Dockerfile` with Docker Build Context `backend`)*
   - **Dockerfile Path**: `Dockerfile` *(if Root Directory is `backend`)* or `backend/Dockerfile`
   - **Health Check Path**: `/actuator/health`
4. Under **Environment Variables**, add:

   **If using MySQL (`Choice 1`):**
   | Key | Value |
   | :--- | :--- |
   | `SPRING_PROFILES_ACTIVE` | `mysql` |
   | `SPRING_FLYWAY_ENABLED` | `true` |
   | `SPRING_DATASOURCE_URL` | `jdbc:mysql://<HOST>:<PORT>/emergency_db?useSSL=true&serverTimezone=UTC&characterEncoding=UTF-8` |
   | `SPRING_DATASOURCE_USERNAME` | `<your-mysql-user>` |
   | `SPRING_DATASOURCE_PASSWORD` | `<your-mysql-password>` |
   | `JWT_SECRET` | `<generated-32+-char-random-secret>` |
   | `SERVER_PORT` | `4000` |

   **If using H2 (`Choice 2`):**
   | Key | Value |
   | :--- | :--- |
   | `SPRING_PROFILES_ACTIVE` | `local` |
   | `SPRING_FLYWAY_ENABLED` | `false` |
   | `JWT_SECRET` | `<generated-32+-char-random-secret>` |
   | `SERVER_PORT` | `4000` |

   *(Note: [`application.yml`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/backend/src/main/resources/application.yml#L1-L2) resolves `server.port: ${PORT:${SERVER_PORT:4000}}`, so Render's dynamic `$PORT` injection is handled automatically.)*

5. Click **Create Web Service**. Wait for the multi-stage Maven + Temurin JRE 21 build (`backend/Dockerfile`) to finish (~2–4 minutes).
6. Copy your live Render URL, e.g. `https://aegisops-backend.onrender.com`, and verify it responds:
   ```bash
   curl https://aegisops-backend.onrender.com/actuator/health
   curl https://aegisops-backend.onrender.com/api/system/health
   ```

---

### Part 3 — Deploy React + Vite Frontend on Vercel

[`frontend/vercel.json`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/frontend/vercel.json) is already pre-configured with Vite build settings and SPA fallback rewrites (`/(.*) -> /index.html`).

#### Method 1: Vercel Web Dashboard (Recommended)
1. Sign in to **[Vercel](https://vercel.com)** → **Add New…** → **Project**.
2. Import your GitHub repository (`fardeenakmal/AegisopsV2`).
3. Configure **Project Settings**:
   - **Root Directory**: Click **Edit** and select **`frontend`**.
   - **Framework Preset**: **Vite** (auto-detected from `frontend/vercel.json`).
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
4. Expand **Environment Variables** and add:
   - **Name**: `VITE_API_URL`
   - **Value**: `https://aegisops-backend.onrender.com` *(no trailing slash; see [`frontend/.env.example`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/frontend/.env.example))*
   - **Environments**: Production, Preview
5. Click **Deploy**.
6. Once deployed, open your Vercel domain (e.g., `https://aegisops-v2.vercel.app`).

> **Important:** Vite embeds `VITE_API_URL` into the compiled JavaScript bundle at **build time**. If you ever change `VITE_API_URL` in Vercel Project Settings, go to **Deployments** → **⋮** → **Redeploy** so the new backend URL is baked into `dist/`.

#### Method 2: Vercel CLI Deployment
```bash
cd frontend
npm i -g vercel
vercel login
vercel env add VITE_API_URL production
# Enter: https://aegisops-backend.onrender.com
vercel --prod
```

---

## 4. Option B: Render Blueprint Deployment (`render.yaml`)

The repository includes [`render.yaml`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/render.yaml) defining `aegisops-backend` and `aegisops-frontend`.

1. In Render Dashboard, click **New +** → **Blueprint** and connect `fardeenakmal/AegisopsV2`.
2. **Important compatibility notes before clicking Apply**:
   - **Database**: Render's native Blueprint `databases:` block provisions PostgreSQL by default, whereas [`application-mysql.yml`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/backend/src/main/resources/application-mysql.yml) and `backend/pom.xml` use the MySQL JDBC driver (`com.mysql.cj.jdbc.Driver`). Either link an external MySQL 8+ JDBC URL (`SPRING_DATASOURCE_URL`) or switch the backend service to `SPRING_PROFILES_ACTIVE=local` (`SPRING_FLYWAY_ENABLED=false`).
   - **Frontend Proxy vs Direct URL**: [`frontend/nginx.conf`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/frontend/nginx.conf#L40-L64) proxies `/api/` and `/ws-emergency` to internal Docker DNS `http://backend:4000`. When `aegisops-backend` and `aegisops-frontend` run as separate Render services, pass `VITE_API_URL=https://<your-backend>.onrender.com` as a Docker **build argument** (or deploy `frontend/` as a **Static Site** / on **Vercel** with `VITE_API_URL` set).

---

## 5. Option C: Docker Compose Deployment (VPS / Cloud VM)

For deploying the complete stack (**MySQL 8.4 LTS + Redis 7 + Spring Boot 3.3.4 + Nginx 1.27 Alpine**) on Ubuntu 22.04/24.04, Debian, or Amazon Linux:

### Step 1: Clone and Configure Environment
```bash
git clone https://github.com/fardeenakmal/AegisopsV2.git
cd AegisopsV2
cp .env.example .env
nano .env
```
Update `JWT_SECRET`, `MYSQL_PASSWORD`, and `MYSQL_ROOT_PASSWORD` in `.env` (leave `VITE_API_URL` blank so Nginx proxies `/api/` and `/ws-emergency` via `http://backend:4000`).

### Step 2: Build and Launch Stack
Run the automated helper [`scripts/deploy.sh`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/scripts/deploy.sh):
```bash
./scripts/deploy.sh
```
Or manually with Docker Compose v2:
```bash
docker compose up -d --build
docker compose ps
```

### Step 3: Verify Health & Access
- **Web App (Nginx)**: `http://<server-ip>/`
- **Nginx Healthcheck**: `curl http://localhost/nginx-health` → `healthy`
- **Backend Actuator**: `curl http://localhost:4000/actuator/health` → `{"status":"UP"}`
- **11-API System Health**: `curl http://localhost:4000/api/system/health`

### Database Backup & Restore (Docker Compose)
```bash
# Backup
docker exec -t aegisops-mysql mysqldump -u root -p"$MYSQL_ROOT_PASSWORD" \
  --single-transaction --quick --lock-tables=false emergency_db \
  | gzip > aegisops_backup_$(date +%Y%m%d_%H%M%S).sql.gz

# Restore
gunzip < aegisops_backup_20261203.sql.gz \
  | docker exec -i aegisops-mysql mysql -u root -p"$MYSQL_ROOT_PASSWORD" emergency_db
```

---

## 6. Option D: Kubernetes Cluster Deployment (`k8s/`)

1. **Replace template credentials first** in [`k8s/02-secrets.yaml`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/k8s/02-secrets.yaml) (`MYSQL_ROOT_PASSWORD`, `MYSQL_PASSWORD`, `MYSQL_USER`, `JWT_SECRET`) and review [`k8s/01-configmap.yaml`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/k8s/01-configmap.yaml).
2. Apply manifests in order:
   ```bash
   kubectl apply -f k8s/00-namespace.yaml
   kubectl apply -f k8s/01-configmap.yaml
   kubectl apply -f k8s/02-secrets.yaml
   kubectl apply -f k8s/03-mysql.yaml
   kubectl apply -f k8s/04-redis.yaml
   kubectl -n aegisops get pods -w   # Wait until mysql & redis are Running
   kubectl apply -f k8s/05-backend.yaml
   kubectl apply -f k8s/06-frontend.yaml
   kubectl apply -f k8s/07-ingress.yaml
   ```
3. Verify rollout:
   ```bash
   kubectl -n aegisops rollout status deployment/backend
   kubectl -n aegisops rollout status deployment/frontend
   kubectl -n aegisops get all
   ```

---

## 7. SSL / HTTPS Configuration

### Production Domain (Nginx + Let's Encrypt)
```bash
sudo apt update && sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d aegisops.example.com
sudo certbot renew --dry-run
```
Ensure your Nginx site block preserves WebSocket upgrade headers (`Upgrade $http_upgrade`, `Connection "upgrade"`) for `/ws-emergency` as defined in [`frontend/nginx.conf`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/frontend/nginx.conf#L63-L74).

### Local Development Self-Signed HTTPS (`:8443` / `:3000`)
Generate local certificates with [`scripts/generate-certificates.sh`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/scripts/generate-certificates.sh) and run Spring Boot with `-Dspring-boot.run.profiles=local,ssl` plus `HTTPS=true` for Vite.

---

## 8. Post-Deployment Verification Checklist

1. **Backend Health**:
   - `GET /actuator/health` returns `200 OK` (`{"status":"UP"}`).
   - `GET /api/system/health` returns operational status for the external APIs and JDBC `SELECT 1`.
2. **Guest Mode (`Skip Login`)**:
   - Open the deployed Vercel/Nginx URL → click **Skip Login** → verify India Helplines, Weather/AQI, Live NDMA SACHET alerts, and India Post PIN lookup (`110001`) populate.
3. **Citizen Portal Sign-In**:
   - Sign in as `citizen` / `Password@123` (or register a new account).
   - Submit a test incident with photo/video URL → confirm tracking code `REQ-IND-...` is generated and queryable in the Tracker card (`PENDING` / `REPORTED` → `ONGOING` → `COMPLETED`).
4. **Admin Command Console Sign-In**:
   - Sign in via **Admin Login** tab as `admin` / `Password@123`.
   - Verify **Admin Console**, Submitter Identity block, **Verify Genuine / Mark Fake**, **Analyze AI Forensics**, and lifecycle status buttons (**Pending / Ongoing / Completed**) all persist updates.
5. **Realtime WebSocket**:
   - Confirm the footer connection status reads **Connected** (STOMP over SockJS `/ws-emergency`).

---

## 9. Troubleshooting

| Symptom | Likely Cause | Fix |
| :--- | :--- | :--- |
| Vercel API requests return `404` HTML (`index.html`) | `VITE_API_URL` was missing or changed after build | Set `VITE_API_URL=https://<render-app>.onrender.com` in Vercel Env Vars and **Redeploy**. |
| Deep links / page refresh returns `404` on static host | Missing SPA fallback rewrite | Keep [`frontend/vercel.json`](file:///home/fardeen007/Desktop/AegisOps-Bharat-main/frontend/vercel.json) rewrites (`/(.*) -> /index.html`). |
| Render free instance takes ~40–60s on first request | Free-tier cold start | Wait for Spring Boot + `DataInitializer` startup (~30–60s) or upgrade Render plan / add uptime ping to `/actuator/health`. |
| Backend fails on boot with Flyway/Hibernate schema error | `mysql` profile pointed at H2 or empty/incompatible DB | Verify `SPRING_DATASOURCE_URL` points to MySQL 8+ with `SPRING_FLYWAY_ENABLED=true`, or switch to `SPRING_PROFILES_ACTIVE=local` with `SPRING_FLYWAY_ENABLED=false`. |
| WebSocket shows `DISCONNECTED` on split Vercel+Render deploy | Wrong `VITE_API_URL` protocol or trailing `/api` | Set `VITE_API_URL` to the root `https://...` origin without `/api`; `stompClient.ts` appends `/ws-emergency` automatically. |
