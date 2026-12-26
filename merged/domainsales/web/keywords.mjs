// Both screens read this saved edition. Only the shard, never the search term,
// is needed for a lookup. Discard failed requests so a retry can succeed.
import { keywordShard } from './model.mjs?v=3';

const shards = new Map();
export async function lookupKeyword(edition, term) {
  const key = term.trim().toLowerCase();
  const shard = keywordShard(key);
  if (!edition.shards.includes(shard)) return;
  if (!shards.has(shard)) {
    const url = new URL('./data/keywords/' + shard + '.json', import.meta.url);
    const pending = fetch(url, {referrerPolicy: 'no-referrer'}).then(response => {
      if (!response.ok) throw Error('Cannot load the saved retail figures. Please try again.');
      return response.json();
    }).catch(error => {
      shards.delete(shard);
      throw error;
    });
    shards.set(shard, pending);
  }
  const records = await shards.get(shard);
  if (Object.hasOwn(records, key)) return records[key];
}
