/**
 * Provider-neutral chat protocol shared by the plugin and the proxy.
 * The plugin keeps the conversation and sends the full history on every
 * request; the proxy is stateless.
 */

export interface ToolCall {
  /** Provider-issued id; must be echoed back in the matching tool message. */
  id: string;
  name: string;
  arguments: Record<string, unknown>;
}

export interface UserMessage {
  role: 'user';
  content: string;
}

export interface AssistantMessage {
  role: 'assistant';
  content: string;
  tool_calls?: ToolCall[];
}

export interface ToolMessage {
  role: 'tool';
  tool_call_id: string;
  name: string;
  /** JSON-encoded tool result. */
  content: string;
}

export type ChatMessage = UserMessage | AssistantMessage | ToolMessage;

export interface ToolDefinition {
  name: string;
  description: string;
  /** JSON Schema of the arguments object. */
  parameters: Record<string, unknown>;
}

export interface CompletionRequest {
  system: string;
  messages: ChatMessage[];
  tools: ToolDefinition[];
  /** 'none' forces a plain text answer (used when the iteration limit is reached). */
  toolChoice: 'auto' | 'none';
}

export interface CompletionResult {
  content: string;
  tool_calls: ToolCall[];
  /** The model stopped because the output token limit was reached (e.g. long "thinking" of reasoning models). */
  truncated?: boolean;
}

export interface LLMProvider {
  readonly name: string;
  readonly model: string;
  complete(request: CompletionRequest): Promise<CompletionResult>;
}

/** A frame of a teacher's template: a large table cell or text box that holds the content of a sheet. */
export interface DocumentFrame {
  /** 1, 2, … in document order. */
  number: number;
  width_mm?: number | null;
  height_mm?: number | null;
  /** Negative: the content is higher than the frame. */
  free_mm?: number | null;
  empty?: boolean;
  total_elements?: number;
  /** What is in it; the index counts inside of the frame. */
  elements?: DocumentElement[];
  /** This program cannot write into it (Word). */
  unavailable?: boolean;
}

export interface DocumentElement {
  index: number;
  type?: string;
  text?: string;
  style?: string;
  is_heading?: boolean;
  heading_level?: number | null;
  has_image?: boolean;
  abc?: string | null;
  /** Number of the staff in document order ("Notenzeile 1" = first staff). */
  staff_number?: number;
  /** The staff image in this element is currently selected. */
  selected?: boolean;
  /** Paragraph is a list item (numbered or bullet). */
  list_item?: boolean;
  /** A section of the document ends here (Word). */
  section_break?: boolean;
  /** Deleted with "Track changes" on: the user can still bring it back (Word). */
  deleted?: boolean;
  /** Table size. */
  rows?: number;
  cols?: number;
  /** Task header inserted by the assistant (task block). */
  task?: { number?: string; title?: string; points?: number | null; level?: number | null };
  /** Source of a generated graphic or puzzle (alt text of the image). */
  graphic?: { type?: string; [key: string]: unknown };
  /** Block type of a table inserted by the assistant (e.g. "box:rule", "true_false"). */
  block?: string;
  /** The frames in this table or paragraph; `text` is then what stands beside them. */
  frames?: DocumentFrame[];
}

/** Document information sent by the plugin with every request. */
export interface DocumentContext {
  elements?: DocumentElement[];
  cursor_index?: number | null;
  /** The cursor is in a frame, at this element of it. */
  cursor_frame?: { frame: number; index?: number | null } | null;
  total_elements?: number;
  truncated?: boolean;
  /** Design stored in the document (custom properties). */
  worksheet?: { theme?: string | null; lang?: string | null };
  /** The document has the design of the teacher's own sheets: what it consists of (packages/shared/worksheet-own-design.js). */
  design?: string;
  /** The user's house style from the plugin settings. */
  preferences?: { theme?: string; school?: string; has_logo?: boolean };
}

export class ProviderError extends Error {
  /** status: HTTP status for our client; upstreamStatus: the provider's own HTTP status, if any. */
  constructor(message: string, readonly status?: number, readonly upstreamStatus?: number) {
    super(message);
    this.name = 'ProviderError';
  }
}
