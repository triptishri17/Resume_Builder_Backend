import { Injectable, Logger } from '@nestjs/common';
import * as puppeteer from 'puppeteer';

@Injectable()
export class PdfGeneratorService {
  private readonly logger = new Logger(PdfGeneratorService.name);

  async generatePdf(resume: any): Promise<Buffer> {
    const html = this.buildResumeHtml(resume);
    return this.generateFromHtml(html);
  }

  async generateFromHtml(html: string): Promise<Buffer> {
    let browser: puppeteer.Browser | null = null;

    try {
      browser = await puppeteer.launch({
        headless: true,
        executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || undefined,
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
          '--disable-gpu',
          '--no-first-run',
          '--no-zygote',
          '--single-process',
        ],
      });

      const page = await browser.newPage();
      const wrappedHtml = html.includes('<html') ? html : this.wrapHtmlDocument(html);

      await page.setContent(wrappedHtml, { waitUntil: 'networkidle0' });

      const pdfBuffer = await page.pdf({
        format: 'A4',
        printBackground: true,
        margin: {
          top: '16mm',
          right: '16mm',
          bottom: '16mm',
          left: '16mm',
        },
      });

      return Buffer.from(pdfBuffer);
    } catch (error) {
      this.logger.error('PDF generation failed:', error);
      throw error;
    } finally {
      if (browser) {
        await browser.close();
      }
    }
  }

  private wrapHtmlDocument(bodyHtml: string): string {
    return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"/><style>
      * { box-sizing: border-box; }
      body { font-family: Inter, Arial, sans-serif; margin: 0; padding: 24px; color: #111; background: #fff; }
    </style></head><body>${bodyHtml}</body></html>`;
  }

  private buildResumeHtml(resume: any): string {
    const { sections = {}, theme = {}, title = 'Resume' } = resume;
    const { personal = {}, summary = '', skills = [], experience = [], education = [], projects = [], certifications = [], achievements = [] } = sections;
    const primaryColor = theme.primaryColor || '#2563eb';
    const secondaryColor = theme.secondaryColor || '#1e293b';
    const font = theme.font || 'Inter';

    return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title}</title>
  <link href="https://fonts.googleapis.com/css2?family=${font.replace(' ', '+')}:wght@300;400;500;600;700&display=swap" rel="stylesheet" />
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: '${font}', 'Helvetica Neue', Arial, sans-serif;
      font-size: 11px;
      line-height: 1.5;
      color: ${secondaryColor};
      background: #ffffff;
    }
    .container { max-width: 780px; margin: 0 auto; padding: 30px; }
    .header { border-bottom: 3px solid ${primaryColor}; padding-bottom: 16px; margin-bottom: 20px; }
    .name { font-size: 28px; font-weight: 700; color: ${primaryColor}; }
    .job-title { font-size: 14px; color: #64748b; margin-top: 2px; }
    .contact-row { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 8px; font-size: 10px; color: #64748b; }
    .contact-item { display: flex; align-items: center; gap: 4px; }
    .section { margin-bottom: 18px; }
    .section-title {
      font-size: 13px; font-weight: 700; text-transform: uppercase;
      letter-spacing: 1px; color: ${primaryColor};
      border-bottom: 1px solid ${primaryColor}; padding-bottom: 4px; margin-bottom: 10px;
    }
    .exp-item, .edu-item, .proj-item, .cert-item { margin-bottom: 12px; }
    .exp-header { display: flex; justify-content: space-between; align-items: flex-start; }
    .company { font-weight: 600; font-size: 12px; }
    .position { color: ${primaryColor}; font-size: 11px; }
    .date { font-size: 10px; color: #64748b; white-space: nowrap; }
    .location { font-size: 10px; color: #64748b; }
    ul { list-style: disc; padding-left: 16px; }
    ul li { margin-bottom: 3px; }
    .skills-grid { display: flex; flex-wrap: wrap; gap: 8px; }
    .skill-category { margin-bottom: 6px; }
    .skill-label { font-weight: 600; font-size: 10px; }
    .skill-tags { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 3px; }
    .skill-tag {
      background: #f1f5f9; color: ${secondaryColor};
      padding: 2px 8px; border-radius: 12px; font-size: 9px; font-weight: 500;
    }
    .summary-text { color: #475569; line-height: 1.6; }
    .tech-tags { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 4px; }
    .tech-tag { background: #eff6ff; color: ${primaryColor}; padding: 1px 6px; border-radius: 4px; font-size: 9px; }
    .achievements ul { list-style: '✓ '; }
    a { color: ${primaryColor}; text-decoration: none; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <div class="name">${personal.firstName || ''} ${personal.lastName || ''}</div>
      ${personal.title ? `<div class="job-title">${personal.title}</div>` : ''}
      <div class="contact-row">
        ${personal.email ? `<span class="contact-item">📧 ${personal.email}</span>` : ''}
        ${personal.phone ? `<span class="contact-item">📞 ${personal.phone}</span>` : ''}
        ${personal.location ? `<span class="contact-item">📍 ${personal.location}</span>` : ''}
        ${personal.linkedin ? `<span class="contact-item">🔗 <a href="${personal.linkedin}">LinkedIn</a></span>` : ''}
        ${personal.github ? `<span class="contact-item">🐙 <a href="${personal.github}">GitHub</a></span>` : ''}
        ${personal.website ? `<span class="contact-item">🌐 <a href="${personal.website}">${personal.website}</a></span>` : ''}
      </div>
    </div>

    ${summary ? `
    <div class="section">
      <div class="section-title">Professional Summary</div>
      <div class="summary-text">${summary}</div>
    </div>
    ` : ''}

    ${experience && experience.length > 0 ? `
    <div class="section">
      <div class="section-title">Work Experience</div>
      ${experience.map((exp: any) => `
        <div class="exp-item">
          <div class="exp-header">
            <div>
              <div class="company">${exp.company || ''}</div>
              <div class="position">${exp.position || ''}</div>
              ${exp.location ? `<div class="location">${exp.location}</div>` : ''}
            </div>
            <div class="date">${exp.startDate || ''} – ${exp.current ? 'Present' : exp.endDate || ''}</div>
          </div>
          ${exp.responsibilities && exp.responsibilities.length > 0 ? `
            <ul>${exp.responsibilities.map((r: string) => `<li>${r}</li>`).join('')}</ul>
          ` : exp.description ? `<p style="margin-top:4px;">${exp.description}</p>` : ''}
        </div>
      `).join('')}
    </div>
    ` : ''}

    ${education && education.length > 0 ? `
    <div class="section">
      <div class="section-title">Education</div>
      ${education.map((edu: any) => `
        <div class="edu-item">
          <div class="exp-header">
            <div>
              <div class="company">${edu.institution || ''}</div>
              <div class="position">${edu.degree || ''} ${edu.field ? `in ${edu.field}` : ''}</div>
              ${edu.gpa ? `<div class="location">GPA: ${edu.gpa}</div>` : ''}
            </div>
            <div class="date">${edu.startDate || ''} – ${edu.endDate || ''}</div>
          </div>
          ${edu.description ? `<p style="margin-top:4px;">${edu.description}</p>` : ''}
        </div>
      `).join('')}
    </div>
    ` : ''}

    ${skills && skills.length > 0 ? `
    <div class="section">
      <div class="section-title">Skills</div>
      <div class="skills-grid">
        ${skills.map((cat: any) => `
          <div class="skill-category" style="width:100%">
            ${cat.category ? `<div class="skill-label">${cat.category}:</div>` : ''}
            <div class="skill-tags">
              ${(cat.skills || []).map((s: string) => `<span class="skill-tag">${s}</span>`).join('')}
            </div>
          </div>
        `).join('')}
      </div>
    </div>
    ` : ''}

    ${projects && projects.length > 0 ? `
    <div class="section">
      <div class="section-title">Projects</div>
      ${projects.map((proj: any) => `
        <div class="proj-item">
          <div class="exp-header">
            <div class="company">${proj.name || ''}</div>
            ${proj.startDate ? `<div class="date">${proj.startDate}${proj.endDate ? ` – ${proj.endDate}` : ''}</div>` : ''}
          </div>
          ${proj.description ? `<p style="margin-top:4px;">${proj.description}</p>` : ''}
          ${proj.technologies && proj.technologies.length > 0 ? `
            <div class="tech-tags">
              ${proj.technologies.map((t: string) => `<span class="tech-tag">${t}</span>`).join('')}
            </div>
          ` : ''}
          ${proj.url ? `<div style="margin-top:3px;font-size:10px;"><a href="${proj.url}">${proj.url}</a></div>` : ''}
        </div>
      `).join('')}
    </div>
    ` : ''}

    ${certifications && certifications.length > 0 ? `
    <div class="section">
      <div class="section-title">Certifications</div>
      ${certifications.map((cert: any) => `
        <div class="cert-item">
          <div class="exp-header">
            <div>
              <div class="company">${cert.name || ''}</div>
              <div class="position">${cert.issuer || ''}</div>
            </div>
            ${cert.date ? `<div class="date">${cert.date}</div>` : ''}
          </div>
        </div>
      `).join('')}
    </div>
    ` : ''}

    ${achievements && achievements.length > 0 ? `
    <div class="section achievements">
      <div class="section-title">Achievements</div>
      <ul>${achievements.map((a: string) => `<li>${a}</li>`).join('')}</ul>
    </div>
    ` : ''}
  </div>
</body>
</html>`;
  }
}
