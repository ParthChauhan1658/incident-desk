#!/usr/bin/env bash
# Sends sample alerts to an Incident Desk ingest URL.
# Usage: bash scripts/send-alerts.sh http://localhost:5173/api/ingest/<token>
set -e

URL="$1"
if [ -z "$URL" ]; then
  echo "Usage: bash scripts/send-alerts.sh <ingest-url>"
  exit 1
fi

# send <title> <severity> <source> <message>
send() {
  curl -s -X POST "$URL" -H 'Content-Type: application/json' \
    -d "{\"title\":\"$1\",\"severity\":\"$2\",\"source\":\"$3\",\"message\":\"$4\"}"
  echo
}

echo "1) High CPU usage x3: one incident, severity rises to high"
send "High CPU usage" "medium" "prometheus" "CPU above 80 percent"
send "High CPU usage" "medium" "prometheus" "CPU above 85 percent"
send "High CPU usage" "high" "prometheus" "CPU above 90 percent"

echo "2) Database connection errors x2: one critical incident"
send "Database connection errors" "critical" "app-logs" "Connection pool exhausted"
send "Database connection errors" "critical" "app-logs" "Connection pool exhausted"

echo "3) Two different single alerts: two more incidents"
send "Disk space low" "low" "node-exporter" "Disk usage above 85 percent"
send "Payment gateway timeout" "high" "synthetic-check" "Checkout probe timed out"

echo "Done. Open the Incidents page in the app."