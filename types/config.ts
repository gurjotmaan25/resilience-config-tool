export interface PromptConfig {
  prompt_id: string;
  retry_count?: number;
  structured_output?: boolean;
}

export interface ResponseFormat {
  type?: 'json_schema';
  strict?: boolean;
  schema: Record<string, unknown>;
}

export interface ResilienceConfig {
  primary: PromptConfig;
  fallbacks: PromptConfig[];
  check_refusal: boolean;
  response_format?: ResponseFormat;
}

export interface ConfigMetadata {
  name: string;
  hasResponseFormat: boolean;
  lastModified?: Date;
  size?: number;
}

export interface FieldDiff {
  path: string;
  devValue: unknown;
  prodValue: unknown;
}

export interface ValidationError {
  field: string;
  message: string;
}
