const cron = require('node-cron');
const nodemailer = require('nodemailer');
const SavedAlert = require('../models/SavedAlert');
const Notification = require('../models/Notification');
const { searchPubMed } = require('../services/pubmed');

function createTransporter() {
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) return null;
  return nodemailer.createTransport({
    host: process.env.EMAIL_HOST || 'smtp.ethereal.email',
    port: parseInt(process.env.EMAIL_PORT || '587', 10),
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  });
}

async function runAlertsJob() {
  try {
    const alerts = await SavedAlert.find({ active: true }).populate('user', 'email name');
    const transporter = createTransporter();

    for (const alert of alerts) {
      try {
        const fromDate = alert.lastCheckedAt.toISOString().slice(0, 10);
        const { papers } = await searchPubMed({
          query: alert.topic,
          dateFrom: fromDate,
          sort: 'date',
          limit: 5,
        });

        if (papers.length > 0) {
          await Notification.create({
            user: alert.user._id,
            alert: alert._id,
            title: `New papers for "${alert.topic}"`,
            message: `Found ${papers.length} new PubMed article(s) matching your saved topic.`,
            papers: papers.map((p) => ({
              pmid: p.pmid,
              title: p.title,
              journal: p.journal,
              pubDate: p.year,
              url: p.url,
            })),
          });

          if (alert.emailDigest && transporter && alert.user?.email) {
            const listHtml = papers
              .map((p) => `<li><a href="${p.url}">${p.title}</a> (${p.journal}, ${p.year})</li>`)
              .join('');
            await transporter.sendMail({
              from: process.env.EMAIL_FROM || 'noreply@medresearch.local',
              to: alert.user.email,
              subject: `PubMed Alert: ${alert.topic}`,
              html: `<p>Hi ${alert.user.name},</p><p>New papers were found for <strong>${alert.topic}</strong>:</p><ul>${listHtml}</ul>`,
            });
          }
        }

        alert.lastCheckedAt = new Date();
        alert.lastResultCount = papers.length;
        await alert.save();
      } catch (err) {
        console.error(`Alert job failed for ${alert._id}: ${err.message}`);
      }
    }
  } catch (err) {
    console.error(`Paper alerts cron error: ${err.message}`);
  }
}

function startPaperAlertsCron() {
  // Runs daily at 07:00 server time
  cron.schedule('0 7 * * *', () => {
    console.log('Running daily PubMed saved-topic alerts job...');
    runAlertsJob();
  });
}

module.exports = { startPaperAlertsCron, runAlertsJob };
