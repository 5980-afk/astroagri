// Vercel Function: returns the visitor's country from Vercel's edge geo header.
// Used by the app to pick a language when the setting is "auto".
export function GET(request) {
  const country = request.headers.get('x-vercel-ip-country') || null
  return Response.json({ country }, { headers: { 'cache-control': 'no-store' } })
}
