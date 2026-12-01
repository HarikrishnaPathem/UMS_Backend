import "dotenv/config";
import nodemailer from "nodemailer";

async function testEmail(): Promise<void> {
  try {
    const host = process.env.SMTP_HOST;
    const port = Number(process.env.SMTP_PORT || 587);
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASSWORD;
    const from = process.env.SMTP_FROM;
    const recipient = process.env.SMTP_TEST_TO;

    if (!host || !user || !pass || !from || !recipient) {
      throw new Error(
        "Required SMTP environment variables are missing",
      );
    }

    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      requireTLS: port !== 465,

      auth: {
        user,
        pass,
      },

      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
    });

    console.log("Verifying SMTP connection...");

    await transporter.verify();

    console.log("SMTP connection verified successfully");

    const info = await transporter.sendMail({
      from,
      to: recipient,
      subject: "UMS Backend - SMTP Test",

      text: "UMS email service is working successfully.",

      html: `
        <h2>UMS Backend</h2>
        <p>Email service is working successfully.</p>
        <p>This is a development SMTP test email.</p>
      `,
    });

    console.log("Test email submitted successfully");
    console.log("Message ID:", info.messageId);
    console.log("Accepted:", info.accepted);
    console.log("Rejected:", info.rejected);
  } catch (error) {
    console.error("SMTP test failed:", error);
    process.exitCode = 1;
  }
}

void testEmail();
