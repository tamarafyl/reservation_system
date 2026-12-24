const BASE_URL = 'http://localhost:5000'; 
const ENDPOINT = '/api/admin/reservations';        
const TOKEN = '';                         
const CONCURRENCY = 10;                   
const ROUNDS = 10;                       

const headers = TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {};

async function measureOnce() {
  const start = performance.now();
  const res = await fetch(`${BASE_URL}${ENDPOINT}`, { headers });
  await res.text(); 
  const duration = performance.now() - start;
  return { status: res.status, duration };
}

function percentile(sorted, p) {
  const idx = Math.ceil((p / 100) * sorted.length) - 1;
  return sorted[Math.max(0, Math.min(idx, sorted.length - 1))];
}

async function main() {
  
  await measureOnce();

  const results = [];
  for (let i = 0; i < ROUNDS; i++) {
    const batch = await Promise.all(
      Array.from({ length: CONCURRENCY }, () => measureOnce())
    );
    results.push(...batch);
  }

  const times = results.map((r) => r.duration).sort((a, b) => a - b);
  const avg = times.reduce((a, b) => a + b, 0) / times.length;
  const statusCounts = results.reduce((acc, r) => {
    acc[r.status] = (acc[r.status] || 0) + 1;
    return acc;
  }, {});

  const p95 = percentile(times, 95);
  console.log(`Endpoint: ${ENDPOINT} (${times.length} żądań, współbieżność: ${CONCURRENCY})`);
  console.log('Kody HTTP:', statusCounts);
  console.log(`Min: ${times[0].toFixed(1)} ms`);
  console.log(`Mediana (p50): ${percentile(times, 50).toFixed(1)} ms`);
  console.log(`Średnia: ${avg.toFixed(1)} ms`);
  console.log(`95. percentyl (p95): ${p95.toFixed(1)} ms`);
  console.log(`Max: ${times[times.length - 1].toFixed(1)} ms`);
  console.log(`Wynik vs próg 500 ms: ${p95 < 500 ? 'SPEŁNIONE' : 'PRZEKROCZONE'}`);
}

main().catch(console.error);