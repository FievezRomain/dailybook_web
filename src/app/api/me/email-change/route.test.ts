import { beforeEach, describe, expect, it, vi } from 'vitest';

const backendApiClient = vi.hoisted(() => vi.fn());
vi.mock('@/shared/api/backend-api-client', () => ({ backendApiClient }));

import { POST as confirm } from './confirm/route';
import { POST as request } from './route';

function post(path: string, body: unknown, csrf = true) {
  const headers: Record<string, string> = {
    'content-type': 'application/json',
    origin: 'http://localhost',
    cookie: 'vasco-csrf=token',
  };
  if (csrf) headers['x-csrf-token'] = 'token';
  return new Request(`http://localhost/api/me/email-change${path}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
}

describe('changement d’adresse via le backend', () => {
  beforeEach(() => vi.resetAllMocks());

  it('demande le code sur une adresse normalisée, puis confirme séparément', async () => {
    backendApiClient.mockResolvedValue({});
    const sent = await request(post('', { newEmail: ' Alice@Example.com ' }));
    const code = 'A'.repeat(24);
    const confirmed = await confirm(post('/confirm', { code }));

    expect(sent.status).toBe(200);
    expect(confirmed.status).toBe(200);
    expect(backendApiClient.mock.calls).toEqual([
      ['api/v1/users/me/email-change', 'POST', { newEmail: 'alice@example.com' }],
      ['api/v1/users/me/email-change/confirm', 'POST', { code }],
    ]);
  });

  it('ne transmet ni un code invalide ni une requête sans jeton CSRF', async () => {
    expect((await confirm(post('/confirm', { code: 'short' }))).status).toBe(422);
    expect((await request(post('', { newEmail: 'alice@example.com' }, false))).status).toBe(403);
    expect(backendApiClient).not.toHaveBeenCalled();
  });
});
