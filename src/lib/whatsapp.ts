import type { LanguageCode, ReminderType } from '@/types/database';

export function formatIndianWhatsAppPhone(phone: string): string {
  let digits = phone.replace(/\D/g, '');
  while (digits.startsWith('0') && digits.length > 10) {
    digits = digits.slice(1);
  }
  if (digits.length === 10) {
    return `91${digits}`;
  }
  if (!digits.startsWith('91') && digits.length > 0 && digits.length < 12) {
    return `91${digits}`;
  }
  return digits;
}

export function buildWhatsAppDeepLink(phone: string, message: string): string {
  const formatted = formatIndianWhatsAppPhone(phone);
  return `https://wa.me/${formatted}?text=${encodeURIComponent(message)}`;
}

export interface ReminderTemplateParams {
  type: ReminderType;
  language?: LanguageCode;
  garageName: string;
  customerName: string;
  regNumber?: string | null;
  dueDate?: string | null;
  partName?: string | null;
  garagePhone?: string | null;
}

export function buildReminderMessage({
  type,
  language = 'en',
  garageName,
  customerName,
  regNumber,
  dueDate,
  partName,
  garagePhone,
}: ReminderTemplateParams): string {
  const veh = regNumber ? regNumber : 'your vehicle';
  const dateStr = dueDate ? dueDate : 'soon';
  const contact = garagePhone ? ` Call us at ${garagePhone}.` : '';

  if (language === 'hi') {
    switch (type) {
      case 'service_due':
        return `नमस्ते ${customerName} जी, ${garageName} की ओर से रिमाइंडर: आपकी गाड़ी (${veh}) की अगली सर्विस ${dateStr} को ड्यू है। समय पर सर्विस के लिए आज ही अपॉइंटमेंट बुक करें!${contact}`;
      case 'insurance_expiry':
        return `नमस्ते ${customerName} जी, ${garageName} से अलर्ट: आपकी गाड़ी (${veh}) का इंश्योरेंस ${dateStr} को समाप्त हो रहा है। कृपया समय पर रिन्यू करवाएं।${contact}`;
      case 'puc_expiry':
        return `नमस्ते ${customerName} जी, ${garageName} से अलर्ट: आपकी गाड़ी (${veh}) का PUC सर्टिफिकेट ${dateStr} को समाप्त हो रहा है। चालान से बचने के लिए आज ही अपडेट करवाएं।${contact}`;
      case 'warranty_expiry':
        return `नमस्ते ${customerName} जी, ${garageName} से सूचना: आपकी गाड़ी (${veh}) के ${partName ?? 'स्पेयर पार्ट'} की वारंटी ${dateStr} को समाप्त हो रही है। किसी भी जांच के लिए वर्कशॉप आएं।${contact}`;
      case 'lost_customer':
        return `नमस्ते ${customerName} जी, ${garageName} से आपको याद कर रहे हैं! आपकी गाड़ी (${veh}) को हमारे पास आए काफ़ी समय हो गया है। फ्री चेक-अप के लिए इस हफ़्ते पधारें!${contact}`;
      case 'post_service_feedback':
        return `नमस्ते ${customerName} जी, ${garageName} में आने के लिए धन्यवाद! आपकी गाड़ी (${veh}) की सर्विस कैसी रही? कृपया अपना फीडबैक साझा करें।`;
    }
  }

  if (language === 'kn') {
    switch (type) {
      case 'service_due':
        return `ನಮಸ್ಕಾರ ${customerName}, ${garageName} ನಿಂದ ಜ್ಞಾಪನೆ: ನಿಮ್ಮ ವಾಹನ (${veh}) ಸರ್ವಿಸ್ ${dateStr} ರಂದು ಬಾಕಿ ಇದೆ. ಸುಗಮ ಸವಾರಿಗಾಗಿ ಇಂದೇ ಸರ್ವಿಸ್ ಬುಕ್ ಮಾಡಿ!${contact}`;
      case 'insurance_expiry':
        return `ನಮಸ್ಕಾರ ${customerName}, ${garageName} ನಿಂದ ಎಚ್ಚರಿಕೆ: ನಿಮ್ಮ ವಾಹನ (${veh}) ವಿಮೆ ${dateStr} ರಂದು ಮುಕ್ತಾಯಗೊಳ್ಳುತ್ತಿದೆ. ದಯವಿಟ್ಟು ತಕ್ಷಣ ನವೀಕರಿಸಿ.${contact}`;
      case 'puc_expiry':
        return `ನಮಸ್ಕಾರ ${customerName}, ${garageName} ನಿಂದ ಎಚ್ಚರಿಕೆ: ನಿಮ್ಮ ವಾಹನ (${veh}) PUC ಪ್ರಮಾಣಪತ್ರ ${dateStr} ರಂದು ಮುಕ್ತಾಯಗೊಳ್ಳುತ್ತಿದೆ. ದಂಡ ತಪ್ಪಿಸಲು ಇಂದೇ ನವೀಕರಿಸಿ.${contact}`;
      case 'warranty_expiry':
        return `ನಮಸ್ಕಾರ ${customerName}, ${garageName} ನಿಂದ ಮಾಹಿತಿ: ನಿಮ್ಮ ವಾಹನ (${veh}) ನ ${partName ?? 'ಭಾಗ'} ವಾರಂಟಿ ${dateStr} ರಂದು ಮುಕ್ತಾಯಗೊಳ್ಳುತ್ತಿದೆ. ಪರಿಶೀಲನೆಗೆ ಭೇಟಿ ನೀಡಿ.${contact}`;
      case 'lost_customer':
        return `ನಮಸ್ಕಾರ ${customerName}, ${garageName} ನಿಂದ ಶುಭಾಶಯಗಳು! ನಿಮ್ಮ ವಾಹನ (${veh}) ತಪಾಸಣೆಗೆ ಬಂದು ಬಹಳ ದಿನಗಳಾಗಿವೆ. ಉಚಿತ ಚೆಕ್-ಅಪ್‌ಗಾಗಿ ಈ ವಾರ ಭೇಟಿ ನೀಡಿ!${contact}`;
      case 'post_service_feedback':
        return `ನಮಸ್ಕಾರ ${customerName}, ${garageName} ಗೆ ಭೇಟಿ ನೀಡಿದ್ದಕ್ಕಾಗಿ ಧನ್ಯವಾದಗಳು! ನಿಮ್ಮ ವಾಹನ (${veh}) ಸರ್ವಿಸ್ ಹೇಗಿತ್ತು? ನಿಮ್ಮ ಅಭಿಪ್ರಾಯ ತಿಳಿಸಿ.`;
    }
  }

  switch (type) {
    case 'service_due':
      return `Hi ${customerName}, reminder from ${garageName}: Your vehicle (${veh}) is due for periodic service on ${dateStr}. Reply or call to book your slot!${contact}`;
    case 'insurance_expiry':
      return `Hi ${customerName}, alert from ${garageName}: Insurance for ${veh} expires on ${dateStr}. Renew on time to stay protected.${contact}`;
    case 'puc_expiry':
      return `Hi ${customerName}, alert from ${garageName}: PUC certificate for ${veh} expires on ${dateStr}. Get it renewed at ${garageName} to avoid fines.${contact}`;
    case 'warranty_expiry':
      return `Hi ${customerName}, update from ${garageName}: Warranty for ${partName ?? 'your fitted part'} on ${veh} expires on ${dateStr}. Visit us for a quick check if needed.${contact}`;
    case 'lost_customer':
      return `Hi ${customerName}, we miss seeing you at ${garageName}! It has been a while since ${veh} visited us. Drop by this week for a quick check-up!${contact}`;
    case 'post_service_feedback':
      return `Hi ${customerName}, thank you for choosing ${garageName} for ${veh}! How is your vehicle running after service? We would love your feedback.`;
  }
}
