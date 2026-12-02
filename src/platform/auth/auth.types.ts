export interface OtpSendResponse {
  challengeId: string;
  expiresIn: number;
  resendAfter: number;
  message: string;
}
