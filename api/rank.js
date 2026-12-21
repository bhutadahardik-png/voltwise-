import { rankHandler } from '../server/rankApi.mjs'

export default function handler(req, res) {
  if (!rankHandler(req, res)) { res.statusCode = 404; res.end() }
}
