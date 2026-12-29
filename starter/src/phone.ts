import * as messaging from './twilio/messaging.js';
import * as voice from './twilio/voice.js';
import * as client from './twilio/client.js';
import * as fake from './practice/fake-phone.js';
import { PRACTICE } from './practice/pace.js';

/**
 * The one place that decides whether a text or a call is real. Everything
 * else imports from here, so `npm run practice` and `npm start` run the same
 * code: practice swaps in a pretend phone, and nothing else changes.
 */
export const sendMessage = PRACTICE ? fake.sendMessage : messaging.sendMessage;
export const listInboundSince = PRACTICE ? fake.listInboundSince : messaging.listInboundSince;
export const fetchMessageStatus = PRACTICE ? fake.fetchMessageStatus : messaging.fetchMessageStatus;
export const placeEscalationCall = PRACTICE ? fake.placeEscalationCall : voice.placeEscalationCall;
export const PRESENTER_NUMBER = PRACTICE ? () => fake.FAKE_NUMBER : client.PRESENTER_NUMBER;
