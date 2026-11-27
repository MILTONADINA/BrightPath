#!/bin/bash

# BrightPath Monitoring Stack Deployment Script
# This script deploys Grafana, Loki, Promtail, and Prometheus

set -e  # Exit on error

echo "🚀 BrightPath Monitoring Stack Deployment"
echo "=========================================="

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Check if Docker is installed
if ! command -v docker &> /dev/null; then
    echo -e "${RED}❌ Docker is not installed. Please install Docker first.${NC}"
    exit 1
fi

if ! command -v docker-compose &> /dev/null; then
    echo -e "${RED}❌ Docker Compose is not installed. Please install Docker Compose first.${NC}"
    exit 1
fi

echo -e "${GREEN}✅ Docker and Docker Compose are installed${NC}"

# .env holds GRAFANA_ADMIN_PASSWORD and SMTP_PASSWORD: owner-only (SEC-F23). An existing file readable or
# writable by group or others is refused rather than silently used.
if [ -e .env ]; then
    env_mode="$( (stat -c '%a' .env 2>/dev/null) || stat -f '%Lp' .env)"
    case "$env_mode" in
        600|400) ;;
        *) echo -e "${RED}❌ .env has mode ${env_mode}; it holds credentials. Run: chmod 600 .env${NC}"; exit 1 ;;
    esac
fi

# Create .env file if it doesn't exist
if [ ! -f .env ]; then
    echo -e "${YELLOW}📝 Creating .env file...${NC}"
    command -v openssl >/dev/null 2>&1 || { echo -e "${RED}❌ openssl is needed to generate the Grafana password.${NC}"; exit 1; }
    grafana_pw="$(openssl rand -hex 24)"
    [ "${#grafana_pw}" -eq 48 ] || { echo -e "${RED}❌ could not generate a Grafana password.${NC}"; exit 1; }
    (umask 077 && cat > .env) << EOF
# Grafana Admin Credentials
GRAFANA_ADMIN_PASSWORD=${grafana_pw}

# SMTP Settings (for email alerts)
SMTP_HOST=smtp.gmail.com:587
SMTP_USER=alerts@brightpath.education
SMTP_PASSWORD=your_smtp_password_here

# Slack Webhook (optional)
SLACK_WEBHOOK_URL=https://hooks.slack.com/services/YOUR/WEBHOOK/URL
EOF
    chmod 600 .env
    echo -e "${YELLOW}⚠️  Please update .env with your actual SMTP and Slack credentials (file is mode 600)${NC}"
    read -p "Press enter to continue after updating .env..."
fi

# Create necessary directories
echo -e "${YELLOW}📁 Creating directories...${NC}"
mkdir -p grafana-dashboards
mkdir -p data/{grafana,loki,prometheus}

# Create Grafana datasources provisioning
echo -e "${YELLOW}📝 Creating Grafana datasources config...${NC}"
cat > grafana-datasources.yaml << 'EOF'
apiVersion: 1

datasources:
  - name: Loki
    type: loki
    access: proxy
    url: http://loki:3100
    isDefault: true
    jsonData:
      maxLines: 1000

  - name: Prometheus
    type: prometheus
    access: proxy
    url: http://prometheus:9090
    isDefault: false
    jsonData:
      timeInterval: "30s"
EOF

# Create basic Prometheus config if it doesn't exist
if [ ! -f prometheus.yaml ]; then
    echo -e "${YELLOW}📝 Creating Prometheus config...${NC}"
    cat > prometheus.yaml << 'EOF'
global:
  scrape_interval: 15s
  evaluation_interval: 15s

alerting:
  alertmanagers:
    - static_configs:
        - targets: []

rule_files:
  - "alert-rules.yaml"

scrape_configs:
  - job_name: 'prometheus'
    static_configs:
      - targets: ['localhost:9090']

  - job_name: 'node-exporter'
    static_configs:
      - targets: ['node-exporter:9100']

  - job_name: 'brightpath-app'
    static_configs:
      - targets: ['app.brightpath.education:443']
    metrics_path: '/api/metrics'
    scheme: https
EOF
fi

# Pull Docker images
echo -e "${YELLOW}📥 Pulling Docker images...${NC}"
docker-compose pull

# Start services
echo -e "${YELLOW}🚀 Starting monitoring stack...${NC}"
docker-compose up -d

# Wait for services to be ready
echo -e "${YELLOW}⏳ Waiting for services to start...${NC}"
sleep 10

# Check if services are running
echo -e "${YELLOW}🔍 Checking service status...${NC}"
docker-compose ps

# Test Grafana
if curl -sf http://localhost:3000/api/health > /dev/null; then
    echo -e "${GREEN}✅ Grafana is running at http://localhost:3000${NC}"
    echo -e "${GREEN}   Default login: admin / (check .env for password)${NC}"
else
    echo -e "${RED}❌ Grafana health check failed${NC}"
fi

# Test Loki
if curl -sf http://localhost:3100/ready > /dev/null; then
    echo -e "${GREEN}✅ Loki is running at http://localhost:3100${NC}"
else
    echo -e "${RED}❌ Loki health check failed${NC}"
fi

# Test Prometheus
if curl -sf http://localhost:9090/-/healthy > /dev/null; then
    echo -e "${GREEN}✅ Prometheus is running at http://localhost:9090${NC}"
else
    echo -e "${RED}❌ Prometheus health check failed${NC}"
fi

echo ""
echo -e "${GREEN}=========================================="
echo -e "✅ Monitoring Stack Deployed Successfully!"
echo -e "==========================================${NC}"
echo ""
echo "📊 Access Points:"
echo "   Grafana:    http://localhost:3000"
echo "   Prometheus: http://localhost:9090"
echo "   Loki:       http://localhost:3100"
echo ""
echo "📝 Next Steps:"
echo "   1. Login to Grafana (admin / see .env)"
echo "   2. Import dashboards from grafana-dashboards/"
echo "   3. Configure alert notification channels"
echo "   4. Set up UptimeRobot external monitoring"
echo ""
echo "📚 Documentation:"
echo "   Grafana Docs: https://grafana.com/docs/grafana/latest/"
echo "   Loki Docs:    https://grafana.com/docs/loki/latest/"
echo ""
echo "🛑 To stop: docker-compose down"
echo "📊 View logs: docker-compose logs -f"
echo ""
