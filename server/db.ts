import mongoose, { Schema, type InferSchemaType } from 'mongoose'

const userSchema = new Schema({
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true }, // a bcrypt hash, never the password itself
  business: { type: Schema.Types.Mixed, default: null },
}, { timestamps: true })

// MongoDB deletes a document by itself once its `expires` time has passed.
const expires = { type: Date, required: true, expires: 0 }

const sessionSchema = new Schema({
  _id: String, // a hash of the cookie, so a leaked database cannot be used to log in
  user: { type: Schema.Types.ObjectId, required: true, index: true },
  expires,
})

const attemptSchema = new Schema({ _id: String, count: { type: Number, default: 0 }, expires })

const invoiceSchema = new Schema({
  user: { type: Schema.Types.ObjectId, required: true },
  id: { type: String, required: true },
  year: { type: String, required: true },
  key: { type: String, required: true }, // the invoice number in small letters
  data: { type: Schema.Types.Mixed, required: true }, // checked in schemas.ts before it is saved
})
invoiceSchema.index({ user: 1, id: 1 }, { unique: true })
// GST rules: a number is used only once in a financial year, even from two devices at the same moment.
invoiceSchema.index({ user: 1, year: 1, key: 1 }, { unique: true })

export const User = mongoose.model('User', userSchema)
export const Session = mongoose.model('Session', sessionSchema)
export const Attempt = mongoose.model('Attempt', attemptSchema)
export const Invoice = mongoose.model('Invoice', invoiceSchema)
export type UserDoc = mongoose.HydratedDocument<InferSchemaType<typeof userSchema>>

let connection: Promise<unknown> | undefined

/** Opens one connection and uses it again, because a serverless function can serve many requests. */
export function connect() {
  // The password can be a setting of its own. The link then has <password> in its place.
  const uri = process.env.MONGO_URI?.replace('<password>', encodeURIComponent(process.env.MONGO_PASSWORD?.trim() ?? ''))
  if (!uri) return Promise.reject(new Error('MONGO_URI is not set'))
  connection ??= mongoose
    .connect(uri, { dbName: 'raseed', serverSelectionTimeoutMS: 8000, maxPoolSize: 5 })
    .then(() => Promise.all([User.init(), Session.init(), Attempt.init(), Invoice.init()]))
    .catch((error) => {
      connection = undefined
      throw error
    })
  return connection
}
