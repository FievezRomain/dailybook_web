import { describe, expect, it } from 'vitest';
import { eventReminderInput, eventReminderOptions, getEventReminderOption, supportsEventReminder } from './event-reminder';

describe('rappels d’événement', () => {
  it.each(eventReminderOptions)('transmet le code $value au backend', ({ value, label }) => {
    expect(getEventReminderOption(label)?.value).toBe(value);
    expect(eventReminderInput(value)).toMatchObject({ notif: 'JourJ', optionnotif: value });
  });

  it('distingue la conservation et la désactivation du rappel', () => {
    expect(eventReminderInput('1h', true)).toEqual({});
    expect(eventReminderInput('none')).toEqual({ notif: null });
  });

  it('affiche le réglage pour les types pris en charge', () => {
    expect(supportsEventReminder('rdv')).toBe(true);
    expect(supportsEventReminder('soins')).toBe(false);
    expect(supportsEventReminder('balade')).toBe(false);
  });
});
