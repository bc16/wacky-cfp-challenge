import { get, put, list, del } from '@vercel/blob';
import { mkdir, readFile, writeFile, readdir, rm } from 'node:fs/promises';
import path from 'node:path';

const useBlob = Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
const localRoot = process.env.DATA_DIR || path.join(process.cwd(), '.data');

function localPath(pathname) {
  const resolved = path.resolve(localRoot, pathname);
  if (!resolved.startsWith(path.resolve(localRoot))) throw new Error('Invalid storage path');
  return resolved;
}

export async function readJson(pathname) {
  if (!useBlob) {
    try {
      return JSON.parse(await readFile(localPath(pathname), 'utf8'));
    } catch (err) {
      if (err.code === 'ENOENT') return null;
      throw err;
    }
  }
  const result = await get(pathname, { access: 'private', useCache: false });
  if (!result || result.statusCode !== 200 || !result.stream) return null;
  return JSON.parse(await new Response(result.stream).text());
}

export async function writeJson(pathname, value) {
  const body = JSON.stringify(value);
  if (!useBlob) {
    const file = localPath(pathname);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, body, 'utf8');
    return;
  }
  await put(pathname, body, {
    access: 'private',
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: 'application/json',
    cacheControlMaxAge: 0,
  });
}

export async function listJson(prefix) {
  if (!useBlob) {
    const dir = localPath(prefix);
    let names;
    try {
      names = await readdir(dir);
    } catch (err) {
      if (err.code === 'ENOENT') return [];
      throw err;
    }
    const values = [];
    for (const name of names.filter(n => n.endsWith('.json'))) {
      const value = await readJson(path.posix.join(prefix, name));
      if (value) values.push(value);
    }
    return values;
  }

  const values = [];
  let cursor;
  do {
    const page = await list({ prefix, cursor, limit: 1000 });
    for (const blob of page.blobs) {
      const value = await readJson(blob.pathname);
      if (value) values.push(value);
    }
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
  return values;
}

export async function deleteJson(pathname) {
  if (!useBlob) {
    await rm(localPath(pathname), { force: true });
    return;
  }
  await del(pathname);
}
