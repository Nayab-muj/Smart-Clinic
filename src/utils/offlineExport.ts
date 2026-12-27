import { Database, Doctor } from '../types/clinic';
import { getDoctorPortrait, PEXELS_LICENSE_SUMMARY } from '../data/seedData';
import { getDoctorInitials } from '../components/DoctorAvatar';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildInlineSvgAvatar(doctor: Doctor, primary: string, accent: string): string {
  const initials = escapeHtml(getDoctorInitials(doctor.name) || 'DR');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" width="84" height="84" role="img" aria-label="${escapeHtml(doctor.name)} professional avatar">
    <defs>
      <linearGradient id="g-${escapeHtml(doctor.id)}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${escapeHtml(primary)}" />
        <stop offset="100%" stop-color="${escapeHtml(accent)}" />
      </linearGradient>
    </defs>
    <rect width="96" height="96" rx="16" fill="url(#g-${escapeHtml(doctor.id)})" />
    <path d="M41 18h14v23h23v14H55v23H41V55H18V41h23V18Z" fill="#ffffff" fill-opacity="0.09" />
    <text x="48" y="56" text-anchor="middle" fill="#ffffff" font-family="system-ui,-apple-system,sans-serif" font-size="30" font-weight="700">${initials}</text>
  </svg>`;
}

export function buildOfflineDirectoryHtml(db: Database): string {
  const primary = db.settings.primaryColor || '#102B46';
  const accent = db.settings.accentColor || '#0D9B91';
  const bg = db.settings.backgroundColor || '#F5F8FB';
  const siteName = escapeHtml(db.settings.name || 'Smart Clinic');

  const activeClinics = db.clinics.filter((c) => c.active !== false);
  const activeDoctors = db.doctors.filter(
    (d) => d.active !== false && activeClinics.some((c) => c.id === d.clinicId)
  );

  const clinicBlocks = activeClinics
    .map((clinic) => {
      const clinicDocs = activeDoctors.filter((d) => d.clinicId === clinic.id);
      const docCards = clinicDocs
        .map((doc) => {
          const portrait = getDoctorPortrait(doc);
          const embeddedDataUri =
            portrait?.url && portrait.url.startsWith('data:image/') ? portrait.url : null;

          const avatarHtml = embeddedDataUri
            ? `<img src="${embeddedDataUri}" alt="${
                portrait?.isStock
                  ? `Illustrative demo portrait for ${escapeHtml(doc.name)}`
                  : `${escapeHtml(doc.name)} portrait`
              }" class="doc-photo" />`
            : `<div class="doc-avatar">${buildInlineSvgAvatar(doc, primary, accent)}</div>`;

          const captionHtml = portrait?.isStock
            ? `<div class="caption">Illustrative demo portrait${
                portrait.photoId ? ` · Pexels #${escapeHtml(portrait.photoId)}` : ''
              }</div>`
            : portrait && !portrait.isStock
              ? `<div class="caption">Custom uploaded doctor portrait</div>`
              : `<div class="caption">Polished professional avatar</div>`;

          return `<article class="doc-card">
            <div class="doc-head">
              ${avatarHtml}
              <div class="doc-meta">
                <h3>${escapeHtml(doc.name)}</h3>
                <div class="spec">${escapeHtml(doc.specialty)}</div>
                <div class="qual">${escapeHtml(doc.qualification)}</div>
                <div class="exp">${escapeHtml(doc.experience)} · Fee ${escapeHtml(doc.fee)}</div>
              </div>
            </div>
            ${captionHtml}
            <div class="doc-details">
              <div><strong>Available:</strong> ${escapeHtml(doc.days)} · ${escapeHtml(doc.hours)}</div>
              <div><strong>Languages:</strong> ${escapeHtml(doc.languages)}</div>
              <div><strong>Reg:</strong> ${escapeHtml(doc.reg)}</div>
              ${
                portrait?.imageUrl
                  ? `<div class="src"><strong>Stock Source:</strong> ${escapeHtml(portrait.imageUrl)}</div>`
                  : ''
              }
            </div>
          </article>`;
        })
        .join('\n');

      return `<section class="clinic-section">
        <div class="clinic-header">
          <div>
            <h2>${escapeHtml(clinic.name)}</h2>
            <p>${escapeHtml(clinic.type === 'Large Hospital' ? 'Large Clinic' : 'Small Clinic')} · ${escapeHtml(clinic.address)} · ${escapeHtml(clinic.timings)}</p>
          </div>
          <div class="clinic-badge">${escapeHtml(clinic.status)} · ${clinicDocs.length} doctor${clinicDocs.length === 1 ? '' : 's'}</div>
        </div>
        <div class="grid">${docCards}</div>
      </section>`;
    })
    .join('\n');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${siteName} — Offline Directory Snapshot</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; background: ${escapeHtml(bg)}; color: #193247; line-height: 1.5; }
    header { background: ${escapeHtml(primary)}; color: #fff; padding: 28px 24px; }
    .wrap { max-width: 1120px; margin: 0 auto; }
    h1 { margin: 0; font-size: 26px; }
    .sub { margin-top: 6px; font-size: 14px; opacity: 0.9; }
    .notice { background: #fff; border: 1px solid #dce5ee; border-left: 4px solid ${escapeHtml(accent)}; border-radius: 12px; padding: 14px 18px; margin: 20px auto; font-size: 13px; color: #3d5162; }
    .clinic-section { margin: 28px auto; }
    .clinic-header { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 14px; }
    .clinic-header h2 { margin: 0; color: ${escapeHtml(primary)}; font-size: 20px; }
    .clinic-header p { margin: 2px 0 0; font-size: 13px; color: #516678; }
    .clinic-badge { font-size: 12px; font-weight: 600; color: ${escapeHtml(primary)}; background: #fff; border: 1px solid #dce5ee; border-radius: 8px; padding: 6px 10px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(290px, 1fr)); gap: 16px; }
    .doc-card { background: #fff; border: 1px solid #dce5ee; border-radius: 14px; padding: 16px; display: flex; flex-direction: column; gap: 10px; }
    .doc-head { display: flex; gap: 14px; align-items: flex-start; }
    .doc-photo, .doc-avatar { width: 84px; height: 84px; border-radius: 14px; object-fit: cover; object-position: top; flex-shrink: 0; border: 1px solid #dce5ee; overflow: hidden; }
    .doc-meta h3 { margin: 0; font-size: 16px; color: ${escapeHtml(primary)}; }
    .spec { color: ${escapeHtml(accent)}; font-size: 13px; font-weight: 600; margin-top: 2px; }
    .qual, .exp { font-size: 12px; color: #516678; margin-top: 3px; }
    .caption { font-size: 11px; color: #6e8294; border-bottom: 1px solid #e9eff5; padding-bottom: 8px; }
    .doc-details { font-size: 12px; color: #193247; display: grid; gap: 4px; }
    .src { font-size: 11px; color: #6e8294; word-break: break-all; margin-top: 4px; }
    footer { text-align: center; padding: 24px 16px; font-size: 12px; color: #6e8294; border-top: 1px solid #dce5ee; margin-top: 36px; background: #fff; }
  </style>
</head>
<body>
  <header>
    <div class="wrap">
      <h1>${siteName} — Offline Clinic &amp; Doctor Directory</h1>
      <div class="sub">Exported ${escapeHtml(new Date().toLocaleString())} · All active doctor images are directly embedded for offline viewing.</div>
    </div>
  </header>
  <main class="wrap" style="padding: 8px 20px 24px;">
    <div class="notice">
      <strong>Illustrative Demo Portraits &amp; Licensing (${escapeHtml(PEXELS_LICENSE_SUMMARY.name)}):</strong>
      ${escapeHtml(PEXELS_LICENSE_SUMMARY.terms)} All clinics, doctors, fees, and registrations listed in this directory are fictional demonstration records.
    </div>
    ${clinicBlocks}
  </main>
  <footer>
    ${siteName} offline directory export · Embedded data URIs require no internet connection.
  </footer>
</body>
</html>`;
}

export function downloadOfflineDirectoryHtml(db: Database): void {
  const html = buildOfflineDirectoryHtml(db);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const slug = (db.settings.name || 'smart-clinic')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  link.href = url;
  link.download = `${slug || 'smart-clinic'}-offline-directory.html`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
