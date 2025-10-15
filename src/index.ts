import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { ListToolsRequestSchema, CallToolRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';

const SERVER_NAME = 'calculator-mcp-server';
const SERVER_VERSION = '1.0.0';

const twoNumberInput = z.object({ a: z.number(), b: z.number() });

type TwoNumberInput = z.infer<typeof twoNumberInput>;

type ToolSpec = {
  description: string;
  inputSchema: typeof twoNumberJsonSchema;
  validate: typeof twoNumberInput;
  execute: (a: number, b: number) => number;
  format: (input: TwoNumberInput, result: number) => string;
};

const twoNumberJsonSchema = {
  type: 'object',
  properties: {
    a: { type: 'number', description: 'First number' },
    b: { type: 'number', description: 'Second number' },
  },
  required: ['a', 'b'],
} as const;

const add = (a: number, b: number): number => a + b;
const subtract = (a: number, b: number): number => a - b;
const multiply = (a: number, b: number): number => a * b;
const divide = (a: number, b: number): number => {
  if (b === 0) throw new Error('Division by zero error!');
  return a / b;
};

const tools: Record<string, ToolSpec> = {
  add: {
    description: 'Adds two numbers',
    inputSchema: twoNumberJsonSchema,
    validate: twoNumberInput,
    execute: add,
    format: (input, result) => `${input.a} + ${input.b} = ${result}`,
  },
  subtract: {
    description: 'Subtracts two numbers',
    inputSchema: twoNumberJsonSchema,
    validate: twoNumberInput,
    execute: subtract,
    format: (input, result) => `${input.a} - ${input.b} = ${result}`,
  },
  multiply: {
    description: 'Multiplies two numbers',
    inputSchema: twoNumberJsonSchema,
    validate: twoNumberInput,
    execute: multiply,
    format: (input, result) => `${input.a} * ${input.b} = ${result}`,
  },
  divide: {
    description: 'Divides two numbers',
    inputSchema: twoNumberJsonSchema,
    validate: twoNumberInput,
    execute: divide,
    format: (input, result) => `${input.a} / ${input.b} = ${result}`,
  },
};

function okJson(text: string) {
  return { content: [{ type: 'text', text }] };
}

function fail(message: string) {
  throw new Error(message);
}

function listToolsResponse() {
  return {
    tools: Object.entries(tools).map(([name, spec]) => ({
      name,
      description: spec.description,
      inputSchema: spec.inputSchema,
    })),
  };
}

function callToolResponse(request: any) {
  const { name, arguments: args } = request.params;
  if (!name) fail('Tool name is required');

  const spec = tools[name];
  if (!spec) fail(`Unknown tool: ${name}`);

  const { a, b } = spec.validate.parse(args);

  const result = spec.execute(a, b);

  return okJson(spec.format({ a, b }, result));
}

async function startServer() {
  try {
    const server = new Server({ name: SERVER_NAME, version: SERVER_VERSION }, { capabilities: { tools: {} } });

    server.setRequestHandler(ListToolsRequestSchema, () => listToolsResponse());
    server.setRequestHandler(CallToolRequestSchema, (request) => callToolResponse(request));

    await server.connect(new StdioServerTransport());
    console.log('Calculator MCP server is running...');
  } catch (error) {
    console.error('Server error:', error);
    process.exit(1);
  }
}

startServer();
