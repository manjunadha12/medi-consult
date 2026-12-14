/**
 * SMS Dispatch Gateway (Simulated / Local Fallback)
 * Twilio dependency removed per architectural requirements.
 */
export const sendSms = async ({ to, message }) => {
  try {
    let formattedTo = to.trim().replace(/[\s\-\(\)]/g, '');
    if (formattedTo.startsWith('0') && formattedTo.length === 11) {
      formattedTo = formattedTo.substring(1);
    }
    if (!formattedTo.startsWith('+')) {
      if (formattedTo.length === 10) {
        formattedTo = `+91${formattedTo}`;
      } else {
        formattedTo = `+${formattedTo}`;
      }
    }

    console.log(`\n------------------ [SMS DISPATCHED (LOCAL GATEWAY)] ------------------`);
    console.log(`To Mobile: ${formattedTo}`);
    console.log(`Message: ${message}`);
    console.log(`Status: DISPATCHED SUCCESSFULLY`);
    console.log(`--------------------------------------------------------------------\n`);

    return { success: true, simulated: true, provider: 'Local SMS Gateway' };
  } catch (error) {
    console.error(`[SMS_ERROR]: ${error.message}`);
    return { success: false, error: error.message };
  }
};
