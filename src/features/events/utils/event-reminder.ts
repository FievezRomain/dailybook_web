export const eventReminderOptions = [
  { value: '30m', label: '30 minutes avant' },
  { value: '1h', label: '1 heure avant' },
  { value: '1d', label: '1 jour avant' },
] as const;

export function supportsEventReminder(eventType?: string) {
  return Boolean(eventType && eventType !== 'soins' && eventType !== 'balade');
}

export function supportsAnnualEventReminder(eventType?: string) {
  return eventType === 'rdv' || eventType === 'soins';
}

export function isAnnualEventReminder(value?: string) {
  return value?.trim().toLowerCase() === 'annee';
}

export function annualEventReminderInput(enabled: boolean, previouslyEnabled = false) {
  return enabled === previouslyEnabled ? {} : {
    rappelnotification: enabled ? 'Annee' : null,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  };
}

export function getEventReminderOption(value?: string) {
  const normalized = value?.trim().toLowerCase();
  return eventReminderOptions.find((option) => option.value === normalized || option.label.toLowerCase() === normalized);
}

export function eventReminderInput(value?: string, unchanged = false) {
  if (unchanged) return {};
  if (value === 'none') return { notif: null };
  const option = getEventReminderOption(value);
  return option ? {
    notif: 'JourJ',
    optionnotif: option.value,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  } : {};
}
