const fetch = global.fetch || require('node-fetch');
const db = require('../src/db');

async function importList() {
  console.log('Fetching Steam app list...');
  const res = await fetch('https://api.steampowered.com/ISteamApps/GetAppList/v2/');
  if (!res.ok) throw new Error('Failed to fetch app list');
  const data = await res.json();
  const apps = (data && data.applist && data.applist.apps) || [];
  console.log(`Fetched ${apps.length} apps`);

  const chunkSize = 500;
  for (let i = 0; i < apps.length; i += chunkSize) {
    const chunk = apps.slice(i, i + chunkSize);
    const toUpsert = chunk.map((a) => ({ appid: a.appid, name: a.name }));
    console.log(`Upserting ${i + 1}..${i + chunk.length}`);
    await db.upsertApps(toUpsert);
  }

  console.log('Import complete');
  process.exit(0);
}

importList().catch((err) => {
  console.error(err);
  process.exit(1);
});
