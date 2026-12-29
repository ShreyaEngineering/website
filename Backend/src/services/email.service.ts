
import nodemailer from "nodemailer";

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT || 587),
  secure: Number(process.env.SMTP_PORT) === 465,

  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

export const sendPasswordResetEmail = async (
  email: string,
  resetLink: string
) => {
  await transporter.sendMail({
    from: process.env.SMTP_FROM,
    to: email,
    subject: "Reset Your Admin Password",

    html: `
      <div style="font-family: Arial; padding: 20px;">
        <h2>Password Reset Request</h2>

        <p>
          We received a request to reset your
          administrator account password.
        </p>

        <a href="${resetLink}">
          Reset Password
        </a>

        <p>This link expires in 15 minutes.</p>

        <p>
          If you did not request this change,
          you can ignore this email.
        </p>
      </div>
    `,
  });
};
