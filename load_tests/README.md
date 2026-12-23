# 3D Fashion — Load & Performance Test Suite (Node.js)

Multi-stage concurrent HTTP/API load test suite that benchmarks:
- Web Frontend (`http://127.0.0.1:8000/`)
- Tailor Portal (`http://127.0.0.1:8000/tailor.html`)
- PHP + SQL API (`/api/status`, `/api/tailors`)
- FASHN VTON Backend (`/api/status`, `/api/data`)

## Stages Tested
- **5 concurrent virtual users** (baseline)
- **15 concurrent virtual users** (normal traffic)
- **30 concurrent virtual users** (peak traffic)
- **50 concurrent virtual users** (stress spike)

## Run
```bash
cd load_tests
npm install
npm test
```

## Excel Report Output
`reports/3D_Fashion_Load_Test_Report.xlsx` — includes RPS, Min, Avg, p50, p95, p99, Max latency, Error Rate %, Throughput (KB/s), and Pass/Fail SLA status.
