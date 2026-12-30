import type { NextFunction, Request, Response } from 'express'
import { ZodError } from 'zod'

export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message) }
}

// Express knows an error handler by its four arguments.
export function sendError(error: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (error instanceof HttpError) return res.status(error.status).json({ message: error.message })
  if (error instanceof ZodError) {
    const { path, message } = error.issues[0]
    return res.status(400).json({ message: path[0] === 'email' || path[0] === 'password' ? message : 'Some details are not right.', field: path[0] })
  }
  const { code, type } = error as { code?: number; type?: string }
  if (code === 11000) return res.status(409).json({ message: 'This was already saved.' })
  if (type?.startsWith('entity.')) return res.status(400).json({ message: 'This request is not right.' })
  console.error(error)
  res.status(500).json({ message: 'Something went wrong. Please try again.' })
}
