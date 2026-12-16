#!/bin/bash
# terraform fills in the passwords, keys, repo values. Progress is logged to /var/log/cyberdrop-setup.log
set -euo pipefail
exec > /var/log/cyberdrop-setup.log 2>&1

# 1 GB of swap (fixed a bug where it aborted build)
fallocate -l 1G /swapfile
chmod 600 /swapfile
mkswap /swapfile
swapon /swapfile

# ubuntu packages mirrors mid update
for i in 1 2 3; do apt-get update -y && break || sleep 20; done
apt-get install -y git curl ca-certificates postgresql
curl -fsSL https://deb.nodesource.com/setup_26.x | bash - || echo "NodeSource set-up failed; using Ubuntu's Node.js"
apt-get install -y nodejs
npm install -g pm2

# database and user for the app
sudo -u postgres psql -c "CREATE USER cyberdrop WITH PASSWORD '${db_password}';"
sudo -u postgres psql -c "CREATE DATABASE cyberdrop OWNER cyberdrop;"

# get exact commit that triggered deploy
git clone ${repo_url} /opt/cyberdrop
cd /opt/cyberdrop
git checkout ${commit_sha}

# Backend settings
cat > /opt/cyberdrop/backend/.env <<'ENVFILE'
NODE_ENV=production
PORT=80
DATABASE_URL=postgres://cyberdrop:${db_password}@localhost:5432/cyberdrop
JWT_SECRET=${jwt_secret}
ENCRYPTION_KEY=${encryption_key}
NVD_API_KEY=${nvd_api_key}
ENVFILE
chmod 600 /opt/cyberdrop/backend/.env

# dependencies
cd /opt/cyberdrop/backend
npm ci --omit=dev

# Create tables and load demo data (once in repo)
if [ -f db/schema.sql ]; then
  PGPASSWORD='${db_password}' psql -h localhost -U cyberdrop -d cyberdrop -f db/schema.sql
fi
if [ -f db/seed.js ]; then
  node db/seed.js
fi

# Build the React front-end (once in repo)
if [ -f /opt/cyberdrop/frontend/package.json ]; then
  cd /opt/cyberdrop/frontend
  npm ci
  npm run build
fi

# Start the app on port 80
cd /opt/cyberdrop/backend
pm2 start src/server.js --name cyberdrop
pm2 save
pm2 startup systemd -u root --hp /root

echo "CyberDrop set-up complete"
