import { describe, expect, it } from 'vitest';
import { actionError, actionOk } from '@/lib/action-result';

describe('action-result', () => {
  it('actionOk wraps data in an ok:true result', () => {
    expect(actionOk({ id: '1' })).toEqual({ ok: true, data: { id: '1' } });
  });

  it('actionError wraps a typed code + message in an ok:false result (RBAC-9: never a silent no-op)', () => {
    expect(actionError('forbidden', 'nope')).toEqual({
      ok: false,
      error: { code: 'forbidden', message: 'nope' },
    });
  });
});
