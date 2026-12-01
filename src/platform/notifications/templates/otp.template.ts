export function generateOtpTemplate(
  otp: string,
): string {
  if (!/^\d{6}$/.test(otp)) {
    throw new Error("Invalid OTP format");
  }

  return `
    <!DOCTYPE html>
    <html lang="en">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport"
              content="width=device-width, initial-scale=1.0" />
        <title>UMS Login Verification</title>
      </head>

      <body style="
        margin: 0;
        padding: 24px;
        background: #f4f5f7;
        font-family: Arial, sans-serif;
      ">
        <div style="
          max-width: 520px;
          margin: auto;
          background: #ffffff;
          border-radius: 12px;
          overflow: hidden;
          border: 1px solid #e5e7eb;
        ">

          <div style="
            background: #a92427;
            padding: 28px;
            text-align: center;
            color: #ffffff;
          ">
            <h1 style="margin: 0;">UMS</h1>

            <p style="margin: 8px 0 0; font-size: 13px;">
              University Management System
            </p>
          </div>

          <div style="padding: 32px;">

            <h2 style="color: #111827;">
              Verify your email address
            </h2>

            <p style="
              color: #4b5563;
              line-height: 1.6;
              font-size: 14px;
            ">
              Use the following One-Time Password to
              securely sign in to your UMS account.
            </p>

            <div style="
              background: #f9fafb;
              border: 1px solid #e5e7eb;
              border-radius: 8px;
              padding: 24px;
              margin: 24px 0;
              text-align: center;
            ">
              <div style="
                font-size: 12px;
                color: #6b7280;
                margin-bottom: 12px;
              ">
                YOUR VERIFICATION CODE
              </div>

              <div style="
                font-size: 36px;
                font-weight: bold;
                letter-spacing: 8px;
                color: #a92427;
              ">
                ${otp}
              </div>
            </div>

            <p style="font-size: 14px; color: #4b5563;">
              This code will expire in
              <strong>5 minutes.</strong>
            </p>

            <div style="
              padding: 16px;
              background: #fff7ed;
              border-radius: 8px;
              color: #92400e;
              font-size: 12px;
              line-height: 1.6;
            ">
              For your security, do not share this
              verification code with anyone.
              If you did not request this code,
              you can ignore this email.
            </div>

            <p style="
              margin-top: 24px;
              font-size: 14px;
              color: #4b5563;
            ">
              Regards,<br />
              <strong>UMS Support Team</strong>
            </p>

          </div>

          <div style="
            padding: 20px;
            background: #f9fafb;
            text-align: center;
            font-size: 11px;
            color: #6b7280;
          ">
            Development Environment<br />
            University Management System<br /><br />
            This is an automated email.
            Please do not reply.
          </div>

        </div>
      </body>
    </html>
  `;
}