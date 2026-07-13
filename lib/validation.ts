import { ResilienceConfig, PromptConfig, ValidationError } from '@/types/config';
import Ajv from 'ajv';

const ajv = new Ajv({ strict: false }); // strict: false allows additional JSON Schema features

export function validateConfig(config: ResilienceConfig): ValidationError[] {
  const errors: ValidationError[] = [];

  // Check top-level required fields
  if (!config.primary) {
    errors.push({ field: 'Primary Config', message: 'Required. Add a primary prompt configuration.' });
  }

  if (!Array.isArray(config.fallbacks)) {
    errors.push({ field: 'Fallbacks', message: 'Must be a list of fallback prompts.' });
  } else if (config.fallbacks.length === 0) {
    errors.push({ field: 'Fallbacks', message: 'At least one fallback prompt is required.' });
  }

  if (typeof config.check_refusal !== 'boolean') {
    errors.push({ field: 'Check Refusal', message: 'Must be true or false.' });
  }

  // Validate primary config
  if (config.primary) {
    const primaryErrors = validatePromptConfig(config.primary, 'primary');
    errors.push(...primaryErrors);
  }

  // Validate each fallback
  if (Array.isArray(config.fallbacks)) {
    config.fallbacks.forEach((fallback, index) => {
      const fallbackErrors = validatePromptConfig(fallback, `fallbacks[${index}]`);
      errors.push(...fallbackErrors);
    });
  }

  // Check if any prompt has structured_output enabled
  const hasStructuredOutput =
    config.primary?.structured_output === true ||
    config.fallbacks?.some(f => f.structured_output === true);

  // Validate response_format
  if (hasStructuredOutput && !config.response_format) {
    errors.push({
      field: 'Response Format',
      message: 'Required when Structured Output is enabled. Add a response_format with schema.'
    });
  }

  if (config.response_format) {
    if (!config.response_format.schema || typeof config.response_format.schema !== 'object') {
      errors.push({ field: 'Response Format Schema', message: 'Required. Must be a valid JSON schema object.' });
    } else if (Object.keys(config.response_format.schema).length === 0) {
      errors.push({ field: 'Response Format Schema', message: 'Schema cannot be empty.' });
    } else {
      // Validate schema using AJV - handles anyOf, allOf, $ref, and all JSON Schema keywords
      try {
        const isValid = ajv.validateSchema(config.response_format.schema);
        if (!isValid && ajv.errors) {
          // Convert AJV errors to our error format
          ajv.errors.forEach(error => {
            const path = error.schemaPath || error.instancePath || '';
            const message = error.message || 'Invalid schema';
            errors.push({
              field: `Response Format Schema${path ? ` (${path})` : ''}`,
              message: `${message}${error.params ? ': ' + JSON.stringify(error.params) : ''}`
            });
          });
        }
      } catch (e) {
        errors.push({
          field: 'Response Format Schema',
          message: 'Invalid JSON Schema structure'
        });
      }
    }
  }

  return errors;
}

function validatePromptConfig(config: PromptConfig, prefix: string): ValidationError[] {
  const errors: ValidationError[] = [];

  // Make field names user-friendly
  const fieldName = prefix === 'primary' ? 'Primary' : prefix.replace('fallbacks[', 'Fallback ').replace(']', '');

  if (!config.prompt_id || typeof config.prompt_id !== 'string') {
    errors.push({ field: `${fieldName} Prompt ID`, message: 'Required. Select a valid prompt.' });
  } else if (!config.prompt_id.startsWith('pp-')) {
    errors.push({ field: `${fieldName} Prompt ID`, message: 'Must start with "pp-"' });
  }

  if (config.retry_count !== undefined) {
    if (typeof config.retry_count !== 'number' || !Number.isInteger(config.retry_count)) {
      errors.push({ field: `${fieldName} Retry Count`, message: 'Must be a whole number.' });
    } else if (config.retry_count < 0) {
      errors.push({ field: `${fieldName} Retry Count`, message: 'Cannot be negative.' });
    }
  }

  if (config.structured_output !== undefined && typeof config.structured_output !== 'boolean') {
    errors.push({ field: `${fieldName} Structured Output`, message: 'Must be true or false.' });
  }

  return errors;
}
