const nodemailer = require('nodemailer');
const logger = require('./logger');

// Create a transporter object using the default SMTP transport
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || 'smtp.ethereal.email',
  port: process.env.SMTP_PORT || 587,
  secure: process.env.NODE_ENV === 'production', // true for 465, false for other ports
  auth: {
    user: process.env.SMTP_USERNAME || 'user@example.com',
    pass: process.env.SMTP_PASSWORD || 'password',
  },
});

// Verify connection configuration
transporter.verify(function (error, success) {
  if (error) {
    logger.error('SMTP connection error:', error);
  } else {
    logger.info('SMTP server is ready to take our messages');
  }
});

/**
 * Send an email
 * @param {Object} options - Email options
 * @param {string} options.email - Recipient email address
 * @param {string} options.subject - Email subject
 * @param {string} options.message - Email message (HTML)
 * @returns {Promise<Object>} - Result of sending the email
 */
const sendEmail = async ({ email, subject, message }) => {
  try {
    // Only send emails in production or if explicitly enabled in development
    if (process.env.NODE_ENV !== 'production' && process.env.ENABLE_EMAILS !== 'true') {
      logger.info(`Email not sent (emails disabled in ${process.env.NODE_ENV}):`, {
        to: email,
        subject,
      });
      return { success: true, previewUrl: 'emails-disabled-in-development' };
    }

    // Send mail with defined transport object
    const info = await transporter.sendMail({
      from: `"${process.env.EMAIL_FROM_NAME || 'Food Delivery'}" <${process.env.EMAIL_FROM || 'noreply@fooddelivery.com'}>`,
      to: email,
      subject,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <div style="background-color: #4CAF50; padding: 20px; text-align: center; color: white;">
            <h1>${process.env.APP_NAME || 'Food Delivery'}</h1>
          </div>
          <div style="padding: 20px; border: 1px solid #dddddd;">
            ${message}
            <p style="margin-top: 20px;">
              Best regards,<br>
              The ${process.env.APP_NAME || 'Food Delivery'} Team
            </p>
          </div>
          <div style="background-color: #f5f5f5; padding: 10px; text-align: center; font-size: 12px; color: #777777;">
            &copy; ${new Date().getFullYear()} ${process.env.APP_NAME || 'Food Delivery'}. All rights reserved.
          </div>
        </div>
      `,
    });

    if (process.env.NODE_ENV !== 'production') {
      logger.info('Preview URL: %s', nodemailer.getTestMessageUrl(info));
    }

    return { success: true, messageId: info.messageId, previewUrl: nodemailer.getTestMessageUrl(info) };
  } catch (error) {
    logger.error('Error sending email:', error);
    throw new Error('Failed to send email');
  }
};

/**
 * Send password reset email
 * @param {string} to - Recipient email
 * @param {string} resetUrl - Password reset URL
 * @returns {Promise<Object>} - Result of sending the email
 */
const sendPasswordResetEmail = async (to, resetUrl) => {
  const subject = 'Password Reset Request';
  const message = `
    <h2>Password Reset Request</h2>
    <p>You are receiving this email because you (or someone else) has requested to reset the password for your account.</p>
    <p>Please click the button below to reset your password:</p>
    <div style="text-align: center; margin: 25px 0;">
      <a href="${resetUrl}" style="background-color: #4CAF50; color: white; padding: 10px 20px; text-decoration: none; border-radius: 4px;">
        Reset Password
      </a>
    </div>
    <p>If you did not request this, please ignore this email and your password will remain unchanged.</p>
    <p>This link will expire in 10 minutes.</p>
  `;

  return sendEmail({ email: to, subject, message });
};

/**
 * Send welcome email
 * @param {string} to - Recipient email
 * @param {string} name - Recipient name
 * @returns {Promise<Object>} - Result of sending the email
 */
const sendWelcomeEmail = async (to, name) => {
  const subject = 'Welcome to Our Food Delivery Service!';
  const message = `
    <h2>Welcome, ${name}!</h2>
    <p>Thank you for registering with ${process.env.APP_NAME || 'our food delivery service'}. We're excited to have you on board!</p>
    <p>Start exploring our delicious food options and place your first order today.</p>
    <div style="text-align: center; margin: 25px 0;">
      <a href="${process.env.CLIENT_URL || 'http://localhost:3000'}" style="background-color: #4CAF50; color: white; padding: 10px 20px; text-decoration: none; border-radius: 4px;">
        Start Ordering
      </a>
    </div>
    <p>If you have any questions, feel free to reply to this email.</p>
  `;

  return sendEmail({ email: to, subject, message });
};

module.exports = {
  sendEmail,
  sendPasswordResetEmail,
  sendWelcomeEmail,
  transporter,
};
