import React from 'react';
import { Eye, Edit, Trash2, Phone, MessageSquare } from 'lucide-react';
import { Client, Project } from '@/src/types';
import { MoneyDisplay } from '@/src/components/common/MoneyDisplay';

interface ClientTableProps {
  clients: Client[];
  projects: Project[];
  onView: (client: Client) => void;
  onEdit: (client: Client) => void;
  onDelete: (client: Client) => void;
}

export const ClientTable: React.FC<ClientTableProps> = ({
  clients,
  projects,
  onView,
  onEdit,
  onDelete
}) => {
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs">
      <table className="w-full text-left border-collapse text-xs">
        <thead>
          <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-800/50 text-slate-500 dark:text-slate-400 uppercase tracking-wider font-semibold">
            <th className="py-3 px-3.5 min-w-[200px]">Cliente / Empresa</th>
            <th className="py-3 px-3.5">NIT / ID</th>
            <th className="py-3 px-3.5">Contacto</th>
            <th className="py-3 px-3.5">Teléfono / WhatsApp</th>
            <th className="py-3 px-3.5">Ciudad</th>
            <th className="py-3 px-3.5 text-center">Proyectos</th>
            <th className="py-3 px-3.5 text-right">Facturado</th>
            <th className="py-3 px-3.5 text-right">Saldo</th>
            <th className="py-3 px-3.5 text-center min-w-[100px]">Acciones</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
          {clients.map((client) => {
            const clientProjects = projects.filter(p => p.clientId === client.id);
            const totalBilled = clientProjects.reduce((acc, p) => acc + (p.invoiceValue || 0), 0);
            const totalBalance = clientProjects.reduce((acc, p) => acc + (p.balance || 0), 0);

            return (
              <tr
                key={client.id}
                className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
              >
                <td className="py-3 px-3.5">
                  <button
                    onClick={() => onView(client)}
                    className="font-bold text-slate-900 dark:text-white hover:text-blue-600 dark:hover:text-blue-400 text-left line-clamp-1 block transition-colors"
                  >
                    {client.name}
                  </button>
                  {client.email && (
                    <span className="text-[11px] text-slate-400 block truncate">
                      {client.email}
                    </span>
                  )}
                </td>

                <td className="py-3 px-3.5 whitespace-nowrap font-mono text-slate-600 dark:text-slate-400">
                  {client.identification || 'N/A'}
                </td>

                <td className="py-3 px-3.5 text-slate-700 dark:text-slate-300">
                  {client.contactName || 'N/A'}
                </td>

                <td className="py-3 px-3.5 whitespace-nowrap">
                  <div className="flex items-center gap-2">
                    {client.phone && (
                      <span className="flex items-center gap-1 text-slate-600 dark:text-slate-400">
                        <Phone className="w-3 h-3 text-slate-400" />
                        {client.phone}
                      </span>
                    )}
                    {client.whatsapp && (
                      <a
                        href={`https://wa.me/${client.whatsapp.replace(/[^0-9]/g, '')}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-emerald-600 hover:text-emerald-700 p-0.5"
                        title="Abrir WhatsApp"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </td>

                <td className="py-3 px-3.5 whitespace-nowrap text-slate-600 dark:text-slate-400">
                  {client.city || 'Colombia'}
                </td>

                <td className="py-3 px-3.5 text-center whitespace-nowrap">
                  <span className="inline-block px-2 py-0.5 font-mono font-bold text-xs bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-md">
                    {clientProjects.length}
                  </span>
                </td>

                <td className="py-3 px-3.5 text-right whitespace-nowrap">
                  <MoneyDisplay amount={totalBilled} size="sm" />
                </td>

                <td className="py-3 px-3.5 text-right whitespace-nowrap">
                  <MoneyDisplay
                    amount={totalBalance}
                    size="sm"
                    variant={totalBalance > 0 ? 'negative' : 'neutral'}
                  />
                </td>

                <td className="py-3 px-3.5 text-center whitespace-nowrap">
                  <div className="flex items-center justify-center gap-1">
                    <button
                      onClick={() => onView(client)}
                      className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-800 rounded-md transition-colors"
                      title="Ver perfil del cliente"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => onEdit(client)}
                      className="p-1.5 text-slate-500 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-slate-800 rounded-md transition-colors"
                      title="Editar cliente"
                    >
                      <Edit className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => onDelete(client)}
                      className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-slate-800 rounded-md transition-colors"
                      title="Eliminar cliente"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};
