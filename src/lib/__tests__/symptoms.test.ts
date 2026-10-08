import { getSymptom, severityColor, severityLabel, SYMPTOMS } from '@/lib/symptoms';

describe('the symptom catalogue', () => {
  it('has a unique key and a five-point scale for every entry', () => {
    const keys = SYMPTOMS.map((symptom) => symptom.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const symptom of SYMPTOMS) {
      expect(symptom.scale).toHaveLength(5);
    }
  });

  it('marks the symptoms that need prompt attention', () => {
    expect(getSymptom('chest_pain').urgent).toBe(true);
    expect(getSymptom('breathlessness').urgent).toBe(true);
    expect(getSymptom('headache').urgent).toBeUndefined();
  });
});

describe('severity wording', () => {
  it('reads naturally for each kind of scale', () => {
    expect(severityLabel('headache', 1)).toBe('Very mild');
    expect(severityLabel('headache', 5)).toBe('Very severe');
    expect(severityLabel('mood', 5)).toBe('Very good');
    expect(severityLabel('sleep', 1)).toBe('Very poor');
  });

  it('clamps values from outside the scale', () => {
    expect(severityLabel('headache', 0)).toBe('Very mild');
    expect(severityLabel('headache', 9)).toBe('Very severe');
  });

  it('degrades gracefully for an unknown symptom', () => {
    expect(getSymptom('made-up').label).toBe('made-up');
    expect(severityLabel('made-up', 3)).toBe('Moderate');
  });
});

describe('severity colour', () => {
  it('escalates with severity', () => {
    expect(severityColor('headache', 1)).toBe('normal');
    expect(severityColor('headache', 2)).toBe('borderline');
    expect(severityColor('headache', 5)).toBe('critical');
  });

  it('inverts where a high score is a good thing', () => {
    expect(severityColor('mood', 5)).toBe('normal');
    expect(severityColor('mood', 1)).toBe('critical');
    expect(severityColor('sleep', 5)).toBe('normal');
  });
});
