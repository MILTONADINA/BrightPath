#!/bin/bash

# Run all load tests
# Usage: ./scripts/run-load-tests.sh [environment]

ENVIRONMENT=${1:-staging}

echo "Running load tests against $ENVIRONMENT environment..."

# Set environment variables
if [ "$ENVIRONMENT" = "production" ]; then
  export API_URL="https://api.brightpath.school"
elif [ "$ENVIRONMENT" = "staging" ]; then
  export API_URL="https://staging.brightpath.school"
else
  export API_URL="http://localhost:5173"
fi

# Generate API token (implement your auth logic)
export API_TOKEN="your-test-token"

echo "Running enrollment load test..."
k6 run tests/load/enrollment.js --out json=results/enrollment-results.json

echo "Running attendance load test..."
k6 run tests/load/attendance.js --out json=results/attendance-results.json

echo "Running payment load test..."
k6 run tests/load/payment.js --out json=results/payment-results.json

echo "Load tests complete! Results saved to results/ directory"

# Generate HTML report (optional)
if command -v k6-reporter &> /dev/null; then
  k6-reporter results/*.json
fi
