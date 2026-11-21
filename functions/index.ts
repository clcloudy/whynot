import { createDatabaseClient, createSiteContext, errorResponse, BackendError } from './_qoder/backend.mjs';
import { application } from './routes.mjs';
import { createImageValidator } from './images.mjs';
import { connectNeon } from './neon.mjs';

const databaseUrl = Deno.env.get('WHYNOT_DATABASE_URL');
const validateImage = createImageValidator(() => Deno.readFile(new URL('./magick.wasm', import.meta.url)));
Deno.serve(async request => {
  let context, connection;
  try {
    context = createSiteContext(request);
    connection = databaseUrl ? connectNeon(databaseUrl) : null;
    const db = connection?.db ?? createDatabaseClient();
    return await application({ db, BackendError, env: Deno.env, validateImage })(context);
  }
  catch (error) {
    if (!(error instanceof BackendError)) {
      const code = error && typeof error === 'object' && 'code' in error ? error.code : null;
      console.error(JSON.stringify({ event: 'function_error', request_id: context?.requestId,
        code: typeof code === 'string' && /^[A-Z0-9_]{1,64}$/.test(code) ? code : 'UNEXPECTED' }));
    }
    const safeError = error instanceof BackendError ? error : new BackendError('STORAGE_UNAVAILABLE', 503);
    return errorResponse(safeError, context?.requestId);
  } finally {
    try { await connection?.close(); }
    catch { console.error(JSON.stringify({ event: 'database_close_error' })); }
  }
});
