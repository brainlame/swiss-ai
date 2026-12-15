// Expose diagnostic codes and known validation messages, never SQL details or row contents.
export function writeFailure(
  e: { code?: string; message?: string },
  kind: 'collection' | 'comment',
) {
  const missing = ['42883', '42P01', '42703', 'PGRST202', 'PGRST204'].includes(
    e.code ?? '',
  );
  if (missing)
    return {
      status: 503,
      message: `Database setup is incomplete (${e.code}). Apply the pending SQL migrations, including ${kind === 'collection' ? '20261214020000_starter_save_result.sql' : '20261214010000_repair_comment_writer.sql'}, then retry. Your changes are preserved.`,
    };
  if (kind === 'collection') {
    if (e.code === '40001')
      return {
        status: 409,
        message: 'Collection changed. Reload before saving.',
      };
    if (e.code === '42501')
      return {
        status: 403,
        message: 'Admin access is required. Refresh your session and retry.',
      };
    const allowed = [
      'Choose up to 20 starter issues',
      'Use unique published issues and summaries of at most 400 characters',
    ];
    if (allowed.includes(e.message ?? ''))
      return {
        status: 400,
        message: e.message + '. Your collection is preserved.',
      };
  }
  return {
    status: 400,
    message: `Could not save ${kind === 'collection' ? 'the collection' : 'your comment'} (database code ${/^[A-Z0-9]{5,10}$/.test(e.code ?? '') ? e.code : 'unknown'}). Your changes are preserved. Please retry.`,
  };
}
