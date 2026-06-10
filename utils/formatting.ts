export const formatCurrency = (num: string | number, prefix = 'UGX ') => {
  const n = Number(num) || 0;
  return `${prefix}${n.toLocaleString()}`;
};

export const formatDate = (date: Date) =>
  date.toLocaleDateString('en-UG', { day: 'numeric', month: 'short', year: 'numeric' });

export const formatTime = (date: Date) =>
  date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

export const formatDateTime = (date: Date) =>
  `${formatDate(date)}, ${formatTime(date)}`;
