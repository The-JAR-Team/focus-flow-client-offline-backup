// The JSON files bundled in public/offline. Each is fetched once per page load.

const cache = new Map();

export const fetchOfflineFile = (name) => {
  if (!cache.has(name)) {
    const request = fetch(`${import.meta.env.BASE_URL}offline/${name}`).then((res) => {
      // Dev servers answer unknown paths with index.html and a 200.
      const isJson = (res.headers.get('content-type') || '').includes('json');
      if (!res.ok || !isJson) throw new Error(`Offline file not found: ${name}`);
      return res.json();
    });
    request.catch(() => cache.delete(name)); // allow a retry
    cache.set(name, request);
  }
  return cache.get(name);
};
