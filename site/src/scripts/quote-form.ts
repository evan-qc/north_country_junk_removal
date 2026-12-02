/**
 * Quote form behavior: validation, Turnstile (loaded on first interaction), and
 * submission straight to the Zapier Catch Hook. The Zap verifies the Turnstile
 * token with the secret key before sending any email, so the public hook URL alone
 * can't be used to deliver fake leads.
 */

declare global {
  interface Window {
    turnstile?: {
      render: (el: HTMLElement, opts: Record<string, unknown>) => string;
      getResponse: (id: string) => string | undefined;
      reset: (id: string) => void;
    };
    __ncjrTurnstile?: Promise<void>;
  }
}

const TURNSTILE_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
const BUSINESS = 'North Country Junk Removal';
const TZ = 'America/New_York';

function loadTurnstile(): Promise<void> {
  if (window.__ncjrTurnstile) return window.__ncjrTurnstile;
  window.__ncjrTurnstile = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = TURNSTILE_SRC;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error('turnstile-load'));
    document.head.appendChild(s);
  });
  return window.__ncjrTurnstile;
}

/** US number -> E.164 (+1XXXXXXXXXX), or null if invalid. */
export function toE164(raw: string): string | null {
  let d = raw.replace(/\D/g, '');
  if (d.length === 11 && d.startsWith('1')) d = d.slice(1);
  if (d.length !== 10) return null;
  if (!/^[2-9]\d{2}[2-9]\d{6}$/.test(d)) return null;
  return `+1${d}`;
}

export function formatPhone(e164: string): string {
  const d = e164.slice(2);
  return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
}

function etParts(date: Date) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: TZ,
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).formatToParts(date);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  const ymd = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' })
    .format(date)
    .replace(/-/g, '');
  return {
    ymd,
    display: `${get('weekday')} ${get('month')} ${get('day')}, ${get('year')}, ${get('hour')}:${get('minute')} ${get('dayPeriod')} ET`,
  };
}

/** L-YYYYMMDD-XXXX with 4 random base32 characters (date in Eastern time). */
export function makeLeadId(date = new Date()): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const bytes = crypto.getRandomValues(new Uint8Array(4));
  const code = Array.from(bytes, (b) => alphabet[b % 32]).join('');
  return `L-${etParts(date).ymd}-${code}`;
}

/** "Jane Doe" -> "Jane D." */
export function shortName(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length < 2) return parts[0] ?? '';
  return `${parts[0]} ${parts[parts.length - 1]!.charAt(0).toUpperCase()}.`;
}

function uuid(): string {
  return crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

type Errors = Partial<Record<string, string>>;

function validate(f: HTMLFormElement): { errors: Errors; phone: string | null } {
  const v = (n: string) => ((f.elements.namedItem(n) as HTMLInputElement | null)?.value ?? '').trim();
  const errors: Errors = {};
  const name = v('name');
  if (!name) errors.name = 'Please enter your name.';
  else if (name.length > 80) errors.name = 'Please keep your name under 80 characters.';
  const phone = toE164(v('phone'));
  if (!v('phone')) errors.phone = 'Please enter your mobile number so we can text your quote.';
  else if (!phone) errors.phone = 'Please enter a 10-digit US number, like (315) 555-0123.';
  if (!v('town')) errors.town = 'Please tell us your town.';
  const items = v('items');
  if (items.length < 10) errors.items = 'Please tell us a bit more about what needs to go (at least 10 characters).';
  else if (items.length > 2000) errors.items = 'Please keep this under 2,000 characters.';
  if (!v('jobType')) errors.jobType = 'Please choose a job type.';
  if (!v('timing')) errors.timing = 'Please choose when you need it done.';
  if (!v('access')) errors.access = 'Please choose an option for stairs or access.';
  return { errors, phone };
}

function showErrors(f: HTMLFormElement, errors: Errors) {
  const summary = f.querySelector<HTMLElement>('[data-summary]')!;
  const keys = Object.keys(errors);
  for (const el of f.querySelectorAll<HTMLElement>('[data-err]')) {
    const key = el.dataset.err!;
    el.textContent = errors[key] ?? '';
    const field = f.elements.namedItem(key) as HTMLElement | null;
    if (errors[key]) field?.setAttribute('aria-invalid', 'true');
    else field?.removeAttribute('aria-invalid');
  }
  if (keys.length) {
    summary.hidden = false;
    summary.textContent =
      keys.length === 1 ? 'Please fix 1 field below.' : `Please fix ${keys.length} fields below.`;
    (f.elements.namedItem(keys[0]!) as HTMLElement | null)?.focus();
  } else {
    summary.hidden = true;
    summary.textContent = '';
  }
}

function initForm(f: HTMLFormElement) {
  const root = f.parentElement!;
  const hook = f.dataset.hook!;
  const sitekey = f.dataset.sitekey!;
  const token = f.dataset.token ?? '';
  const towns: string[] = JSON.parse(f.dataset.towns ?? '[]');
  const phoneE164 = f.dataset.phoneE164!;
  const submit = f.querySelector<HTMLButtonElement>('[data-submit]')!;
  const box = f.querySelector<HTMLElement>('[data-turnstile]')!;
  const done = root.querySelector<HTMLElement>('[data-done]')!;
  const fail = root.querySelector<HTMLElement>('[data-fail]')!;
  const idempotencyKey = uuid();

  let widgetId: string | null = null;
  let pendingToken: ((t: string) => void) | null = null;
  let pendingFail: ((e: Error) => void) | null = null;

  async function ensureWidget() {
    if (widgetId !== null) return;
    await loadTurnstile();
    if (widgetId !== null || !window.turnstile) return;
    widgetId = window.turnstile.render(box, {
      sitekey,
      action: 'quote',
      appearance: 'interaction-only',
      callback: (t: string) => {
        pendingToken?.(t);
        pendingToken = pendingFail = null;
      },
      'error-callback': () => {
        pendingFail?.(new Error('turnstile-error'));
        pendingToken = pendingFail = null;
      },
    });
  }

  async function getToken(timeoutMs = 15000): Promise<string> {
    await ensureWidget();
    const now = widgetId !== null ? window.turnstile?.getResponse(widgetId) : '';
    if (now) return now;
    return new Promise((resolve, reject) => {
      pendingToken = resolve;
      pendingFail = reject;
      setTimeout(() => reject(new Error('turnstile-timeout')), timeoutMs);
    });
  }

  // Load the challenge only once someone starts filling in the form.
  const warm = () => {
    ensureWidget().catch(() => {});
    f.removeEventListener('focusin', warm);
    f.removeEventListener('pointerdown', warm);
  };
  f.addEventListener('focusin', warm);
  f.addEventListener('pointerdown', warm);

  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    fail.hidden = true;
    const { errors, phone } = validate(f);
    showErrors(f, errors);
    if (Object.keys(errors).length || !phone) return;

    submit.disabled = true;
    const label = submit.textContent;
    submit.textContent = 'Sending…';

    const showDone = (leadId: string) => {
      f.hidden = true;
      done.querySelector('[data-lead-id]')!.textContent = leadId;
      done
        .querySelector<HTMLAnchorElement>('[data-photo-link]')!
        .setAttribute('href', `sms:${phoneE164}?&body=${encodeURIComponent(`Photos for quote ${leadId}`)}`);
      done.hidden = false;
      done.focus();
    };

    // Honeypot: real people never see this field. Pretend success and send nothing.
    if (((f.elements.namedItem('website') as HTMLInputElement).value ?? '').trim()) {
      showDone(makeLeadId());
      return;
    }

    try {
      const turnstileToken = await getToken();
      const v = (n: string) => ((f.elements.namedItem(n) as HTMLInputElement).value ?? '').trim();
      const now = new Date();
      const leadId = makeLeadId(now);
      const town = v('town');
      const outOfArea = !towns.some((t) => t.toLowerCase() === town.toLowerCase());
      const name = v('name');
      const consent = (f.elements.namedItem('smsConsent') as HTMLInputElement).checked;

      // Every field is non-empty: a blank value reaches Zapier as "None".
      const body = new URLSearchParams({
        emailSubject: `[${BUSINESS}] New quote request ${leadId}: ${shortName(name)}, ${town}`,
        leadId,
        submittedAt: etParts(now).display,
        submittedAtUtc: now.toISOString(),
        name,
        phone,
        phoneDisplay: formatPhone(phone),
        town,
        outOfArea: outOfArea ? 'yes (outside usual area)' : 'no',
        items: v('items'),
        jobType: v('jobType'),
        timing: v('timing'),
        access: v('access'),
        smsConsent: consent ? 'yes' : 'no',
        photos: 'Customer may text photos to the business number with this reference.',
        sourcePage: v('sourcePage'),
        idempotencyKey,
        turnstileToken,
        secret: token || '-',
      });

      // A form-encoded POST is a "simple" request (no preflight); Zapier hooks allow any origin.
      const res = await fetch(hook, { method: 'POST', body });
      const json = (await res.json().catch(() => ({}))) as { status?: string };
      if (!res.ok || json.status !== 'success') throw new Error(`hook-${res.status}`);

      showDone(leadId);
    } catch {
      fail.hidden = false;
      submit.disabled = false;
      submit.textContent = label;
      // Turnstile tokens are single-use: get a fresh one for the retry.
      if (widgetId !== null) window.turnstile?.reset(widgetId);
    }
  });
}

export function initQuoteForms() {
  document.querySelectorAll<HTMLFormElement>('form[data-quote-form]').forEach(initForm);
}
