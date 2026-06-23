import { randomUUID } from 'crypto';

const REQUEST_ID_HEADER = 'X-Request-ID';

export function assignRequestId(req: any, res: any): string {
  const requestId =
    (req.requestId as string | undefined) ||
    (req.headers['x-request-id'] as string | undefined) ||
    randomUUID();

  req.requestId = requestId;
  res.setHeader(REQUEST_ID_HEADER, requestId);

  return requestId;
}
