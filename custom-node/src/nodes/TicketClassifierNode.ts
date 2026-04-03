import {
  IExecuteFunctions,
  INodeExecutionData,
  INodeType,
  INodeTypeDescription,
  NodeOperationError,
} from 'n8n-workflow';

// ── Classification Rules ────────────────────────────────────────────────────

interface ClassificationResult {
  category: 'billing' | 'bug' | 'feature_request' | 'general';
  priority: 'high' | 'medium' | 'low';
  reason: string;
  tags: string[];
}

const BILLING_KEYWORDS   = ['invoice', 'payment', 'charge', 'refund', 'subscription', 'billing', 'overcharged', 'receipt', 'plan', 'upgrade', 'downgrade', 'cancel'];
const BUG_KEYWORDS       = ['bug', 'error', 'crash', 'broken', 'not working', 'fail', 'issue', 'glitch', '500', 'exception', 'down', 'outage'];
const FEATURE_KEYWORDS   = ['feature', 'request', 'suggestion', 'improve', 'enhancement', 'add', 'wish', 'would be nice', 'can you add', 'support for'];
const HIGH_KEYWORDS      = ['urgent', 'critical', 'asap', 'immediately', 'cannot', "can't", 'blocked', 'production', 'data loss', 'refund', 'charge', 'overcharged'];
const MEDIUM_KEYWORDS    = ['slow', 'performance', 'sometimes', 'intermittent', 'delay', 'occasionally'];

function classify(subject: string, message: string, _source?: string): ClassificationResult {
  const text = `${subject} ${message}`.toLowerCase();
  const tags: string[] = [];

  // ── Category detection ──────────────────────────────────────────────────
  let category: ClassificationResult['category'] = 'general';
  let categoryReason = 'No specific keywords matched — defaulting to general';

  for (const kw of BILLING_KEYWORDS) {
    if (text.includes(kw)) {
      category = 'billing';
      categoryReason = `Matched billing keyword: "${kw}"`;
      tags.push(kw);
      break;
    }
  }

  if (category === 'general') {
    for (const kw of BUG_KEYWORDS) {
      if (text.includes(kw)) {
        category = 'bug';
        categoryReason = `Matched bug keyword: "${kw}"`;
        tags.push(kw);
        break;
      }
    }
  }

  if (category === 'general') {
    for (const kw of FEATURE_KEYWORDS) {
      if (text.includes(kw)) {
        category = 'feature_request';
        categoryReason = `Matched feature keyword: "${kw}"`;
        tags.push(kw);
        break;
      }
    }
  }

  // ── Priority detection ──────────────────────────────────────────────────
  let priority: ClassificationResult['priority'] = 'low';
  let priorityReason = 'No urgency keywords — defaulting to low';

  for (const kw of HIGH_KEYWORDS) {
    if (text.includes(kw)) {
      priority = 'high';
      priorityReason = `Matched high-priority keyword: "${kw}"`;
      if (!tags.includes(kw)) tags.push(kw);
      break;
    }
  }

  if (priority === 'low') {
    for (const kw of MEDIUM_KEYWORDS) {
      if (text.includes(kw)) {
        priority = 'medium';
        priorityReason = `Matched medium-priority keyword: "${kw}"`;
        if (!tags.includes(kw)) tags.push(kw);
        break;
      }
    }
  }

  // Override: bugs in production are always high
  if (category === 'bug' && text.includes('production')) {
    priority = 'high';
    priorityReason = 'Bug in production environment — escalated to high';
  }

  return {
    category,
    priority,
    reason: `${categoryReason}. ${priorityReason}.`,
    tags: [...new Set(tags)],
  };
}

// ── n8n Node Definition ─────────────────────────────────────────────────────

export class TicketClassifierNode implements INodeType {
  description: INodeTypeDescription = {
    displayName: 'Ticket Classifier',
    name: 'ticketClassifierNode',
    icon: 'fa:tags',
    group: ['transform'],
    version: 1,
    description: 'Classifies a support ticket into a category and priority using keyword-based rules.',
    defaults: {
      name: 'Ticket Classifier',
      color: '#7B5EA7',
    },
    inputs: ['main'],
    outputs: ['main'],
    properties: [
      {
        displayName: 'Subject Field',
        name: 'subjectField',
        type: 'string',
        default: 'subject',
        description: 'The name of the input field containing the ticket subject.',
        required: true,
      },
      {
        displayName: 'Message Field',
        name: 'messageField',
        type: 'string',
        default: 'message',
        description: 'The name of the input field containing the ticket message body.',
        required: true,
      },
      {
        displayName: 'Source Field (Optional)',
        name: 'sourceField',
        type: 'string',
        default: 'source',
        description: 'The name of the input field containing the ticket source (e.g. website, email, chat). Used as supplementary context.',
        required: false,
      },
    ],
  };

  async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
    const items = this.getInputData();
    const returnData: INodeExecutionData[] = [];

    for (let i = 0; i < items.length; i++) {
      const subjectField = this.getNodeParameter('subjectField', i) as string;
      const messageField = this.getNodeParameter('messageField', i) as string;
      const sourceField  = this.getNodeParameter('sourceField', i) as string;

      const itemData = items[i].json;

      // ── Input validation ──────────────────────────────────────────────
      const subject = itemData[subjectField];
      const message = itemData[messageField];

      if (!subject || typeof subject !== 'string' || subject.trim() === '') {
        throw new NodeOperationError(
          this.getNode(),
          `Missing or empty field "${subjectField}" on item ${i}. The subject field is required for classification.`,
          { itemIndex: i },
        );
      }

      if (!message || typeof message !== 'string' || message.trim() === '') {
        throw new NodeOperationError(
          this.getNode(),
          `Missing or empty field "${messageField}" on item ${i}. The message field is required for classification.`,
          { itemIndex: i },
        );
      }

      const source = sourceField && itemData[sourceField]
        ? String(itemData[sourceField])
        : undefined;

      // ── Run classification ────────────────────────────────────────────
      const result = classify(subject.trim(), message.trim(), source);

      returnData.push({
        json: {
          ...itemData,
          ...result,
        },
      });
    }

    return [returnData];
  }
}

// Export classify for unit testing
export { classify };
