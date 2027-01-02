import { backendApiClient } from '@/shared/api/backend-api-client';
import { parseJson, validateMutationRequest } from '@/shared/api/bff-request';
import { bffError, bffSuccess } from '@/shared/api/bff-response';
import {
  eventChangesSchema, eventIdSchema, eventSchema, patchEventSchema, recurrenceScopeSchema, updateEventSchema,
} from '@/features/events/schemas/event';

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    const id = eventIdSchema.parse((await context.params).id);
    return bffSuccess(eventSchema.parse(await backendApiClient(`api/v1/events/${id}`)));
  } catch (error) {
    return bffError(error);
  }
}

export async function PUT(request: Request, context: RouteContext) {
  const csrfError = validateMutationRequest(request);
  if (csrfError) return csrfError;
  try {
    const id = eventIdSchema.parse((await context.params).id);
    const body = await parseJson(request, updateEventSchema);
    const preserveReminder = body.notif === undefined;
    return bffSuccess(eventChangesSchema.parse(await backendApiClient(
      `api/v1/events/${id}?response=changes`, 'PUT', { ...body, id, preserve_reminder: preserveReminder },
    )));
  } catch (error) {
    return bffError(error);
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  const csrfError = validateMutationRequest(request);
  if (csrfError) return csrfError;
  try {
    const id = eventIdSchema.parse((await context.params).id);
    const body = await parseJson(request, patchEventSchema);
    return bffSuccess(eventChangesSchema.parse(await backendApiClient(
      `api/v1/events/${id}?response=changes`, 'PATCH', { ...body, id },
    )));
  } catch (error) {
    return bffError(error);
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  const csrfError = validateMutationRequest(request);
  if (csrfError) return csrfError;
  try {
    const id = eventIdSchema.parse((await context.params).id);
    const scope = recurrenceScopeSchema.parse(new URL(request.url).searchParams.get('scope') ?? 'occurrence');
    const result = await backendApiClient(`api/v1/events/${id}?scope=${scope}&response=changes`, 'DELETE');
    return bffSuccess(eventChangesSchema.parse(result));
  } catch (error) {
    return bffError(error);
  }
}
