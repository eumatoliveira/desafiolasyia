import { Lead, supabase } from '../lib/supabase';
import { STAGE_LABELS, STAGE_COLORS, formatDateShort } from '../utils/formatters';
import { Building2, Mail, Phone } from 'lucide-react';

interface KanbanBoardProps {
  leads: Lead[];
  onLeadClick: (lead: Lead) => void;
  onLeadsChange: () => void;
}

const stages = ['new', 'contacted', 'qualified', 'proposal', 'negotiation', 'won', 'lost'];

export default function KanbanBoard({ leads, onLeadClick, onLeadsChange }: KanbanBoardProps) {
  const handleDragStart = (e: React.DragEvent, lead: Lead) => {
    e.dataTransfer.setData('leadId', lead.id);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = async (e: React.DragEvent, newStage: string) => {
    e.preventDefault();
    const leadId = e.dataTransfer.getData('leadId');

    try {
      const { error } = await supabase
        .from('leads')
        .update({ stage: newStage })
        .eq('id', leadId);

      if (error) throw error;

      const lead = leads.find(l => l.id === leadId);
      if (lead) {
        await supabase.from('interactions').insert({
          lead_id: leadId,
          user_id: lead.user_id,
          type: 'status_change',
          description: `Status alterado de ${STAGE_LABELS[lead.stage]} para ${STAGE_LABELS[newStage]}`,
        });
      }

      onLeadsChange();
    } catch (error) {
      console.error('Error updating lead stage:', error);
    }
  };

  const getLeadsByStage = (stage: string) => {
    return leads.filter(lead => lead.stage === stage);
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-4">
      {stages.map(stage => {
        const stageLeads = getLeadsByStage(stage);
        return (
          <div
            key={stage}
            onDragOver={handleDragOver}
            onDrop={(e) => handleDrop(e, stage)}
            className="bg-gray-100 rounded-lg p-3 min-h-[500px]"
          >
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold text-gray-900 text-sm">
                {STAGE_LABELS[stage]}
              </h3>
              <span className="bg-white text-gray-600 text-xs font-medium px-2 py-1 rounded-full">
                {stageLeads.length}
              </span>
            </div>

            <div className="space-y-2">
              {stageLeads.map(lead => (
                <div
                  key={lead.id}
                  draggable
                  onDragStart={(e) => handleDragStart(e, lead)}
                  onClick={() => onLeadClick(lead)}
                  className={`bg-white p-3 rounded-lg border-l-4 cursor-pointer hover:shadow-md transition ${STAGE_COLORS[lead.stage]}`}
                >
                  <h4 className="font-medium text-gray-900 text-sm mb-2 line-clamp-1">
                    {lead.name}
                  </h4>

                  {lead.company && (
                    <div className="flex items-center gap-1.5 text-xs text-gray-600 mb-1">
                      <Building2 className="w-3 h-3" />
                      <span className="line-clamp-1">{lead.company}</span>
                    </div>
                  )}

                  {lead.email && (
                    <div className="flex items-center gap-1.5 text-xs text-gray-600 mb-1">
                      <Mail className="w-3 h-3" />
                      <span className="line-clamp-1">{lead.email}</span>
                    </div>
                  )}

                  {lead.phone && (
                    <div className="flex items-center gap-1.5 text-xs text-gray-600 mb-1">
                      <Phone className="w-3 h-3" />
                      <span className="line-clamp-1">{lead.phone}</span>
                    </div>
                  )}

                  <div className="mt-2 pt-2 border-t border-gray-100">
                    <p className="text-xs text-gray-500">
                      {formatDateShort(lead.created_at)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
