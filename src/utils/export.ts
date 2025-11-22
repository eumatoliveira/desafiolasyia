import { Lead } from '../lib/supabase';
import { formatDateShort, STAGE_LABELS } from './formatters';

export function exportToCSV(leads: Lead[]): void {
  const headers = ['Nome', 'Email', 'Telefone', 'Empresa', 'Status', 'Origem', 'Data de Criação', 'Observações'];

  const rows = leads.map(lead => [
    lead.name,
    lead.email || '',
    lead.phone || '',
    lead.company || '',
    STAGE_LABELS[lead.stage] || lead.stage,
    lead.source,
    formatDateShort(lead.created_at),
    lead.notes.replace(/\n/g, ' '),
  ]);

  const csvContent = [
    headers.join(','),
    ...rows.map(row => row.map(cell => `"${cell}"`).join(','))
  ].join('\n');

  const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);

  link.setAttribute('href', url);
  link.setAttribute('download', `leads_${new Date().toISOString().split('T')[0]}.csv`);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
