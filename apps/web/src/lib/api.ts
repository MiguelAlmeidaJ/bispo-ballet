export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function parseApi<T>(response: Response): Promise<T> {
  if (response.ok) return response.json() as Promise<T>;
  const body = await response.json().catch(() => ({}));
  const message = Array.isArray(body.message)
    ? 'Confira os campos informados.'
    : body.message;
  throw new ApiError(
    response.status,
    message ?? 'Não foi possível concluir a operação.',
  );
}

export async function send<T>(
  path: string,
  method: string,
  data?: unknown,
): Promise<T> {
  const multipart = data instanceof FormData;
  const response = await fetch('/api/' + path, {
    method,
    headers:
      data && !multipart ? { 'Content-Type': 'application/json' } : undefined,
    body: data ? (multipart ? data : JSON.stringify(data)) : undefined,
  });
  return parseApi<T>(response);
}
