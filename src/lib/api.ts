export class ApiError extends Error {
  /** `status` is 0 when the server could not be reached. `field` names the box with the problem. */
  constructor(message: string, public status: number, public field?: string) { super(message) }
}

export async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  let response: Response
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError('Could not reach the server. Check your internet and try again.', 0)
  }
  const answer = await response.json().catch(() => null)
  if (!response.ok || !answer) throw new ApiError(answer?.message ?? 'Something went wrong. Please try again.', response.status, answer?.field)
  return answer
}

export const messageOf = (error: unknown) => (error instanceof ApiError ? error.message : 'Something went wrong. Please try again.')
