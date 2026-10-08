/**
 * Plain-language explanations. Deliberately descriptive and non-prescriptive:
 * these explain what a measure is and how to take it well, and always point back
 * to the user's own clinician for targets and treatment.
 */

import type { IconName } from '@/lib/icons';

export type Article = {
  key: string;
  title: string;
  summary: string;
  icon: IconName;
  sections: { heading: string; body: string[] }[];
};

export const ARTICLES: Article[] = [
  {
    key: 'ranges',
    title: 'What “in range” means here',
    summary: 'Where the colours come from, and why they are only a starting point.',
    icon: 'info',
    sections: [
      {
        heading: 'General guidance, not your target',
        body: [
          'HealthLog colours each reading against widely published reference ranges — the ACC/AHA blood pressure categories, and ADA glucose targets, for example.',
          'Those ranges describe the general adult population. Your own targets may be deliberately different: someone with long-standing diabetes, advanced kidney disease, or a particular heart condition is often given looser or tighter numbers on purpose.',
          'If your doctor has given you personal targets, treat theirs as the real ones and use the colours here only as a rough sort.',
        ],
      },
      {
        heading: 'One reading is not a trend',
        body: [
          'Every measure moves through the day. Blood pressure is higher after coffee or a rush to the clinic; sugar swings around meals; weight moves with fluid.',
          'A single high number is information, not a verdict. What matters is the pattern over days and weeks — which is exactly what the charts are for.',
        ],
      },
      {
        heading: 'When not to wait',
        body: [
          'Some readings need attention now rather than at your next appointment: blood pressure at or above 180/120, blood sugar below 70 mg/dL (3.9 mmol/L) or above 300 mg/dL (16.7 mmol/L), oxygen saturation at or below 90%, or a temperature above 39.5 °C (103 °F).',
          'Chest pain, sudden breathlessness, confusion, weakness on one side or fainting are emergencies regardless of what any number says. Contact emergency services.',
        ],
      },
    ],
  },
  {
    key: 'measuring',
    title: 'Getting a reading you can trust',
    summary: 'Small habits that remove most of the noise from home measurements.',
    icon: 'clipboard',
    sections: [
      {
        heading: 'Same conditions, every time',
        body: [
          'Consistency beats precision. The same time of day, the same device, the same arm or finger, the same posture — that is what makes two readings comparable.',
          'Write down anything unusual in the note field. "After stairs" or "slept badly" explains an outlier months later, when you will not remember.',
        ],
      },
      {
        heading: 'Blood pressure specifically',
        body: [
          'Empty your bladder, then sit for five minutes with your back supported, feet flat and legs uncrossed.',
          'Rest your arm on a table so the cuff sits at heart height. Do not talk during the measurement.',
          'Take two readings a minute apart and log both. Clinics average them, and so should you.',
        ],
      },
      {
        heading: 'Check your device',
        body: [
          'Home monitors drift. Take yours to an appointment once a year and compare it against the clinic machine.',
          'Cuffs matter: too small reads high, too large reads low. Ask which size fits your arm.',
        ],
      },
    ],
  },
  {
    key: 'visit',
    title: 'Making the appointment count',
    summary: 'How to use your log in the few minutes you actually get.',
    icon: 'document',
    sections: [
      {
        heading: 'Lead with the pattern',
        body: [
          'Clinicians work fast. "My morning readings have been 145 to 155 for three weeks, evenings are fine" is far more useful than handing over sixty numbers.',
          'The report puts the averages and out-of-range readings first for exactly this reason. Print it or share the PDF ahead of time if your clinic allows it.',
        ],
      },
      {
        heading: 'Write the questions down first',
        body: [
          'People forget their main question the moment the consultation starts. Appointment prep keeps a checklist, and those questions appear on the report.',
          'Ask what number should prompt you to call, and when to come back. Both are easy to leave without.',
        ],
      },
      {
        heading: 'Bring the context',
        body: [
          'Mention missed doses honestly — an adherence figure of 70% changes the advice you get, and hiding it leads to the wrong prescription.',
          'Symptoms logged with dates are much stronger than "I have been tired lately".',
        ],
      },
    ],
  },
  {
    key: 'privacy',
    title: 'Where your data lives',
    summary: 'What HealthLog stores, and what it never does.',
    icon: 'shield',
    sections: [
      {
        heading: 'On your device, by default',
        body: [
          'Every reading, symptom, medication and reminder is stored in a database on this device. There is no account, no sign-in and no server for HealthLog to send it to.',
          'That also means you are the backup. Use Settings → Backup to keep a copy, and keep the device backup (iCloud or Google) switched on.',
        ],
      },
      {
        heading: 'Sharing is always your move',
        body: [
          'Reports, CSV exports and backups only leave the device when you choose a destination in the share sheet.',
          'Once a PDF is in someone else’s inbox it is out of your hands, so think about where it is going — especially with insurers or employers.',
        ],
      },
      {
        heading: 'Locking it down',
        body: [
          'Turn on the app lock in Settings to require your fingerprint, face or device passcode before any data is shown.',
          'Delete everything at any time from Settings. It removes the data from this device; copies you have already shared are not affected.',
        ],
      },
    ],
  },
];

export function getArticle(key: string): Article | null {
  return ARTICLES.find((article) => article.key === key) ?? null;
}
