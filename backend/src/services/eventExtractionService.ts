import {
  ExtractedEventDraftDTO,
  EventLinkDTO,
} from '@shared/types';
import {
  ExtractEventTextInput,
  eventoCategoriaEnum,
  grupoDestinatarioEnum,
  eventLinkSchema,
} from '@shared/schemas/eventSchema';
import { AppError } from '../utils/AppError';

/**
 * Serviço responsável por estruturar anotações rápidas (lousa, fala em sala, WhatsApp/Teams)
 * em um rascunho tipado de evento escolar utilizando a API Gemini.
 */
export class EventExtractionService {
  constructor(private readonly apiKey?: string) {}

  /**
   * Extrai campos de evento escolar a partir de texto livre, respeitando a data/hora
   * de referência e fuso horário enviados pelo cliente.
   */
  async extractFromText(input: ExtractEventTextInput): Promise<ExtractedEventDraftDTO> {
    if (!this.apiKey || this.apiKey.trim() === '') {
      throw new AppError(
        'AI_SERVICE_UNAVAILABLE',
        503,
        'Serviço de extração inteligente não configurado no servidor.'
      );
    }

    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${this.apiKey}`;

    const systemPrompt = [
      'Você é o assistente de produtividade do Prumo Escolar.',
      'Sua tarefa é converter anotações rápidas de sala de aula (ditado, lousa, WhatsApp ou Teams) em um objeto JSON estruturado para pré-preencher o formulário de atividades.',
      'Responda ESTRITAMENTE com um objeto JSON válido contendo exatamente estas chaves:',
      '{',
      '  "materia": string | null,',
      '  "categoria": "Prova" | "Trabalho" | "Tarefa" | "Aviso" | null,',
      '  "dataHoraLimite": string | null,',
      '  "dataReferencia": string | null,',
      '  "descricao": string | null,',
      '  "grupoDestinatario": "TODOS" | "TURMA_A" | "TURMA_B",',
      '  "links": [{ "titulo": string, "url": string }]',
      '}',
      'Regras:',
      '- Converta datas relativas (ex: "amanhã", "sexta", "dia 18", "semana que vem") usando referenceNowIso e timeZone fornecidos, retornando dataHoraLimite e dataReferencia em ISO 8601 UTC terminando em Z.',
      '- Se a data de entrega não tiver horário explícito, use 23:59 no fuso local convertido para UTC.',
      '- Se não houver menção clara a data de entrega, retorne dataHoraLimite como null.',
      '- Identifique "Turma A" -> "TURMA_A", "Turma B" -> "TURMA_B", caso contrário "TODOS".',
      '- Extraia no máximo 2 links http/https válidos caso existam no texto; caso contrário, [].',
      '- Não invente informações que não estejam no texto (exceto o horário padrão 23:59 quando houver data sem hora).',
    ].join('\n');

    const payload = {
      systemInstruction: {
        parts: [{ text: systemPrompt }],
      },
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: JSON.stringify({
                referenceNowIso: input.referenceNowIso,
                timeZone: input.timeZone,
                texto: input.texto,
              }),
            },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.1,
        responseMimeType: 'application/json',
      },
    };

    let response: Response;
    try {
      response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(8000),
      });
    } catch {
      throw new AppError(
        'AI_EXTRACTION_FAILED',
        502,
        'Tempo esgotado ou falha de conexão ao estruturar o texto. Preencha manualmente ou tente novamente.'
      );
    }

    if (!response.ok) {
      throw new AppError(
        'AI_EXTRACTION_FAILED',
        502,
        'Não foi possível estruturar o texto automaticamente no momento. Tente novamente ou preencha manualmente.'
      );
    }

    const rawData = (await response.json().catch(() => null)) as {
      candidates?: Array<{
        content?: {
          parts?: Array<{ text?: string }>;
        };
      }>;
    } | null;

    const rawText = rawData?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      throw new AppError(
        'AI_EXTRACTION_FAILED',
        502,
        'A IA retornou uma resposta vazia. Tente novamente ou preencha manualmente.'
      );
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawText);
    } catch {
      throw new AppError(
        'AI_EXTRACTION_FAILED',
        502,
        'Não foi possível interpretar a resposta estruturada. Tente novamente ou preencha manualmente.'
      );
    }

    return this.sanitizeDraft(parsedJson);
  }

  /**
   * Sanitiza e valida defensivamente o JSON retornado pelo modelo para garantir
   * aderência estrita ao contrato `ExtractedEventDraftDTO` (zero `any`).
   */
  private sanitizeDraft(raw: unknown): ExtractedEventDraftDTO {
    const record =
      typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {};

    const materia =
      typeof record.materia === 'string' && record.materia.trim().length >= 2
        ? record.materia.trim().slice(0, 100)
        : null;

    const parsedCategory = eventoCategoriaEnum.safeParse(record.categoria);
    const categoria = parsedCategory.success ? parsedCategory.data : null;

    const dataHoraLimite =
      typeof record.dataHoraLimite === 'string' && !Number.isNaN(Date.parse(record.dataHoraLimite))
        ? new Date(record.dataHoraLimite).toISOString()
        : null;

    let dataReferencia =
      typeof record.dataReferencia === 'string' && !Number.isNaN(Date.parse(record.dataReferencia))
        ? new Date(record.dataReferencia).toISOString()
        : null;

    if (
      dataReferencia &&
      dataHoraLimite &&
      new Date(dataReferencia).getTime() > new Date(dataHoraLimite).getTime()
    ) {
      dataReferencia = null;
    }

    const descricao =
      typeof record.descricao === 'string' && record.descricao.trim().length > 0
        ? record.descricao.trim().slice(0, 1000)
        : null;

    const parsedGroup = grupoDestinatarioEnum.safeParse(record.grupoDestinatario);
    const grupoDestinatario = parsedGroup.success ? parsedGroup.data : 'TODOS';

    const links: EventLinkDTO[] = [];
    if (Array.isArray(record.links)) {
      for (const item of record.links) {
        if (links.length >= 2) break;
        const parsedLink = eventLinkSchema.safeParse(item);
        if (parsedLink.success) {
          links.push(parsedLink.data);
        }
      }
    }

    return {
      materia,
      categoria,
      dataHoraLimite,
      dataReferencia,
      descricao,
      grupoDestinatario,
      links,
    };
  }
}
