import { authHandler } from '../../server/authApi.mjs'

export default function handler(req, res) {
  if (!authHandler(req, res)) { res.statusCode = 404; res.end() }
}
