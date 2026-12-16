import { requestEmailChangeSchema } from '@/features/user/schemas/user';
import { backendApiClient } from '@/shared/api/backend-api-client';
import { parseJson, validateMutationRequest } from '@/shared/api/bff-request';
import { bffError, bffSuccess } from '@/shared/api/bff-response';

export async function POST(request: Request) {
  const csrfError = validateMutationRequest(request);
  if (csrfError) return csrfError;
  try {
    const body = await parseJson(request, requestEmailChangeSchema);
    await backendApiClient('api/v1/users/me/email-change', 'POST', body);
    return bffSuccess({ sent: true });
  } catch (error) {
    return bffError(error);
  }
}
