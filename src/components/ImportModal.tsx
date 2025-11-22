import { useState } from 'react';
import { X, Upload, Download, CheckCircle, XCircle, AlertCircle } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';

interface ImportModalProps {
  onClose: () => void;
  onSuccess: () => void;
}

interface ImportResult {
  success: number;
  failed: number;
  errors: string[];
}

export default function ImportModal({ onClose, onSuccess }: ImportModalProps) {
  const { user } = useAuth();
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      const validTypes = ['text/csv', 'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'];
      if (validTypes.includes(selectedFile.type) || selectedFile.name.endsWith('.csv') || selectedFile.name.endsWith('.xlsx')) {
        setFile(selectedFile);
        setResult(null);
      } else {
        alert('Por favor, selecione um arquivo CSV ou XLSX');
      }
    }
  };

  const parseCSV = (text: string): string[][] => {
    const lines = text.split('\n').filter(line => line.trim());
    return lines.map(line => {
      const values: string[] = [];
      let current = '';
      let inQuotes = false;

      for (let i = 0; i < line.length; i++) {
        const char = line[i];

        if (char === '"') {
          inQuotes = !inQuotes;
        } else if (char === ',' && !inQuotes) {
          values.push(current.trim());
          current = '';
        } else {
          current += char;
        }
      }

      values.push(current.trim());
      return values;
    });
  };

  const handleImport = async () => {
    if (!file) return;

    setLoading(true);
    const errors: string[] = [];
    let successCount = 0;
    let failCount = 0;

    try {
      const text = await file.text();
      const rows = parseCSV(text);

      if (rows.length < 2) {
        throw new Error('Arquivo vazio ou sem dados');
      }

      const headers = rows[0].map(h => h.toLowerCase().trim());
      const nameIndex = headers.findIndex(h => h.includes('nome') || h === 'name');

      if (nameIndex === -1) {
        throw new Error('Coluna "Nome" não encontrada no arquivo');
      }

      const emailIndex = headers.findIndex(h => h.includes('email') || h === 'e-mail');
      const phoneIndex = headers.findIndex(h => h.includes('telefone') || h.includes('phone') || h.includes('celular'));
      const companyIndex = headers.findIndex(h => h.includes('empresa') || h === 'company');
      const sourceIndex = headers.findIndex(h => h.includes('origem') || h === 'source');
      const notesIndex = headers.findIndex(h => h.includes('observa') || h.includes('nota') || h === 'notes');

      for (let i = 1; i < rows.length; i++) {
        const row = rows[i];
        const name = row[nameIndex]?.trim();

        if (!name) {
          errors.push(`Linha ${i + 1}: Nome obrigatório`);
          failCount++;
          continue;
        }

        try {
          const { error } = await supabase.from('leads').insert({
            user_id: user?.id,
            name,
            email: emailIndex !== -1 ? (row[emailIndex]?.trim() || null) : null,
            phone: phoneIndex !== -1 ? (row[phoneIndex]?.trim() || null) : null,
            company: companyIndex !== -1 ? (row[companyIndex]?.trim() || null) : null,
            source: sourceIndex !== -1 ? (row[sourceIndex]?.trim() || 'import') : 'import',
            notes: notesIndex !== -1 ? (row[notesIndex]?.trim() || '') : '',
            stage: 'new',
          });

          if (error) throw error;
          successCount++;
        } catch (error) {
          errors.push(`Linha ${i + 1}: ${name} - Erro ao importar`);
          failCount++;
        }
      }

      await supabase.from('import_logs').insert({
        user_id: user?.id,
        filename: file.name,
        total_rows: rows.length - 1,
        successful_imports: successCount,
        failed_imports: failCount,
      });

      setResult({ success: successCount, failed: failCount, errors });

      if (successCount > 0) {
        onSuccess();
      }
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Erro ao importar arquivo');
    } finally {
      setLoading(false);
    }
  };

  const downloadTemplate = () => {
    const template = 'Nome,Email,Telefone,Empresa,Origem,Observações\nJoão Silva,joao@exemplo.com,(11) 98765-4321,Empresa ABC,website,Cliente em potencial\nMaria Santos,maria@exemplo.com,(11) 91234-5678,Empresa XYZ,referral,Indicação de parceiro';
    const blob = new Blob(['\ufeff' + template], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);

    link.setAttribute('href', url);
    link.setAttribute('download', 'template_leads.csv');
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
          <h2 className="text-xl font-bold text-gray-900">Importar Leads</h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {!result ? (
            <>
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <div className="flex items-start gap-3">
                  <AlertCircle className="w-5 h-5 text-blue-600 mt-0.5" />
                  <div className="flex-1">
                    <h3 className="font-medium text-blue-900 mb-1">Instruções</h3>
                    <ul className="text-sm text-blue-800 space-y-1 list-disc list-inside">
                      <li>O arquivo deve estar em formato CSV ou XLSX</li>
                      <li>A primeira linha deve conter os cabeçalhos</li>
                      <li>A coluna "Nome" é obrigatória</li>
                      <li>Colunas aceitas: Nome, Email, Telefone, Empresa, Origem, Observações</li>
                    </ul>
                  </div>
                </div>
              </div>

              <div>
                <button
                  onClick={downloadTemplate}
                  className="flex items-center gap-2 text-blue-600 hover:text-blue-700 text-sm font-medium mb-4"
                >
                  <Download className="w-4 h-4" />
                  Baixar modelo de exemplo
                </button>

                <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center hover:border-blue-500 transition">
                  <Upload className="w-12 h-12 text-gray-400 mx-auto mb-4" />

                  {file ? (
                    <div className="space-y-2">
                      <p className="text-gray-900 font-medium">{file.name}</p>
                      <p className="text-sm text-gray-500">
                        {(file.size / 1024).toFixed(2)} KB
                      </p>
                      <button
                        onClick={() => setFile(null)}
                        className="text-sm text-red-600 hover:text-red-700"
                      >
                        Remover arquivo
                      </button>
                    </div>
                  ) : (
                    <>
                      <p className="text-gray-600 mb-2">
                        Clique para selecionar ou arraste o arquivo aqui
                      </p>
                      <p className="text-sm text-gray-500">CSV ou XLSX</p>
                    </>
                  )}

                  <input
                    type="file"
                    accept=".csv,.xlsx"
                    onChange={handleFileChange}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  />
                </div>
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  onClick={onClose}
                  className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleImport}
                  disabled={!file || loading}
                  className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading ? 'Importando...' : 'Importar'}
                </button>
              </div>
            </>
          ) : (
            <div className="space-y-4">
              <div className="space-y-3">
                <div className="flex items-center gap-3 p-4 bg-green-50 border border-green-200 rounded-lg">
                  <CheckCircle className="w-6 h-6 text-green-600" />
                  <div>
                    <p className="font-medium text-green-900">
                      {result.success} leads importados com sucesso
                    </p>
                  </div>
                </div>

                {result.failed > 0 && (
                  <div className="flex items-center gap-3 p-4 bg-red-50 border border-red-200 rounded-lg">
                    <XCircle className="w-6 h-6 text-red-600" />
                    <div className="flex-1">
                      <p className="font-medium text-red-900 mb-2">
                        {result.failed} falhas na importação
                      </p>
                      {result.errors.length > 0 && (
                        <div className="max-h-40 overflow-y-auto">
                          <ul className="text-sm text-red-800 space-y-1">
                            {result.errors.slice(0, 10).map((error, idx) => (
                              <li key={idx}>• {error}</li>
                            ))}
                            {result.errors.length > 10 && (
                              <li className="font-medium">
                                ... e mais {result.errors.length - 10} erros
                              </li>
                            )}
                          </ul>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <button
                onClick={onClose}
                className="w-full px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
              >
                Concluir
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
