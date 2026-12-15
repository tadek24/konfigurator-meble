/*
 * Wysyłka zapytania do stolarza. Działa na Vercelu, maila dostarcza resend.com.
 * Ustawienia w panelu Vercela (Settings → Environment Variables):
 *   RESEND_API_KEY   klucz z resend.com
 *   EMAIL_STOLARZA   adres, na który mają przychodzić zapytania
 *   EMAIL_NADAWCA    opcjonalnie, np. "Konfigurator <zapytania@twojadomena.pl>"; domena musi być zweryfikowana w Resend
 */
declare const process: { env: Record<string, string | undefined> }

const json = (status: number, tresc: object) => new Response(JSON.stringify(tresc), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } })
const tekst = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\u0000/g, '').trim().slice(0, max) : '')
const wiersz = (v: unknown, max: number) => tekst(v, max).replace(/[\r\n]+/g, ' ')
const html = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
const base64 = (v: unknown, max: number) => (typeof v === 'string' && v.length <= max && /^[A-Za-z0-9+/]+=*$/.test(v) ? v : '')

export async function POST(req: Request): Promise<Response> {
  const { RESEND_API_KEY: klucz, EMAIL_STOLARZA: doKogo, EMAIL_NADAWCA: nadawca } = process.env
  if (!klucz || !doKogo) return json(503, { blad: 'niegotowe' })

  // formularz przyjmujemy tylko z własnej strony
  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host') ?? ''
  const zrodlo = req.headers.get('origin')
  if (zrodlo) { let h = ''; try { h = new URL(zrodlo).host } catch { /* zły nagłówek */ } if (h !== host) return json(403, { blad: 'zrodlo' }) }

  let d: Record<string, unknown>
  try { d = await req.json() } catch { return json(400, { blad: 'dane' }) }
  if (!d || typeof d !== 'object') return json(400, { blad: 'dane' })
  // pole niewidoczne dla ludzi; wypełniają je tylko boty
  if (tekst(d.strona, 200)) return json(200, { ok: true })

  const imie = wiersz(d.imie, 120), telefon = wiersz(d.telefon, 40), email = wiersz(d.email, 160)
  const uwagi = tekst(d.uwagi, 4000), opis = tekst(d.opis, 8000), mebel = wiersz(d.mebel, 60)
  if (!imie || (!telefon && !email)) return json(400, { blad: 'kontakt' })
  if (email && !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email)) return json(400, { blad: 'email' })
  let link = wiersz(d.link, 30000)
  try { if (new URL(link).host !== host) link = '' } catch { link = '' }

  const zal = [
    { filename: 'projekt.jpg', content: base64(d.obraz, 1_500_000) },
    { filename: 'formatki.csv', content: base64(d.csv, 600_000) },
  ].filter((z) => z.content)

  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${klucz}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      from: nadawca || 'Konfigurator mebli <onboarding@resend.dev>',
      to: [doKogo],
      ...(email ? { reply_to: email } : {}),
      subject: `Zapytanie: ${mebel || 'meble'}, ${imie}`,
      html: `<div style="font:16px/1.5 sans-serif;color:#23282b">
<h2 style="margin:0 0 12px">${html(mebel || 'Meble')}</h2>
<p><b>${html(imie)}</b><br>${telefon ? `Telefon: ${html(telefon)}<br>` : ''}${email ? `E-mail: ${html(email)}` : ''}</p>
${uwagi ? `<p><b>Uwagi</b><br>${html(uwagi).replace(/\n/g, '<br>')}</p>` : ''}
${link ? `<p><a href="${html(link)}">Otwórz projekt w konfiguratorze</a></p>` : ''}
<pre style="font:14px/1.5 sans-serif;white-space:pre-wrap">${html(opis)}</pre></div>`,
      text: [mebel, '', imie, telefon, email, '', uwagi, '', link, '', opis].join('\n'),
      attachments: zal,
    }),
  }).catch(() => null)
  if (!r || !r.ok) {
    console.error('Resend:', r ? `${r.status} ${(await r.text()).slice(0, 500)}` : 'brak połączenia')
    return json(502, { blad: 'wysylka' })
  }
  return json(200, { ok: true })
}
