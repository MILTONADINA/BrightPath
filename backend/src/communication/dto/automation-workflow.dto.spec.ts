import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import {
  CreateAutomationWorkflowDto,
  UpdateAutomationWorkflowDto,
  ToggleAutomationWorkflowDto,
  WorkflowTriggerType,
} from './automation-workflow.dto';

describe('CreateAutomationWorkflowDto', () => {
  it('passes with a full valid payload', async () => {
    const dto = plainToInstance(CreateAutomationWorkflowDto, {
      name: 'Welcome flow',
      description: 'On enrollment',
      trigger_type: WorkflowTriggerType.EVENT,
      trigger_config: { event: 'enrollment' },
      actions: [{ type: 'email', config: {} }],
      is_enabled: true,
    });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('passes with only the required fields', async () => {
    const dto = plainToInstance(CreateAutomationWorkflowDto, {
      name: 'Minimal',
      trigger_type: WorkflowTriggerType.MANUAL,
    });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('fails without a name', async () => {
    const dto = plainToInstance(CreateAutomationWorkflowDto, {
      trigger_type: WorkflowTriggerType.EVENT,
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'name')).toBeDefined();
  });

  it('rejects a name longer than 200 chars', async () => {
    const dto = plainToInstance(CreateAutomationWorkflowDto, {
      name: 'x'.repeat(201),
      trigger_type: WorkflowTriggerType.EVENT,
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'name')).toBeDefined();
  });

  it('rejects an unknown trigger_type', async () => {
    const dto = plainToInstance(CreateAutomationWorkflowDto, {
      name: 'X',
      trigger_type: 'webhook',
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'trigger_type')).toBeDefined();
  });

  it('rejects a non-object trigger_config and non-array actions', async () => {
    const dto = plainToInstance(CreateAutomationWorkflowDto, {
      name: 'X',
      trigger_type: WorkflowTriggerType.EVENT,
      trigger_config: 'nope',
      actions: 'nope',
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'trigger_config')).toBeDefined();
    expect(errors.find((e) => e.property === 'actions')).toBeDefined();
  });

  it('plain instantiation does not throw', () => {
    expect(() => new CreateAutomationWorkflowDto()).not.toThrow();
  });
});

describe('UpdateAutomationWorkflowDto', () => {
  it('accepts an empty update', async () => {
    const dto = plainToInstance(UpdateAutomationWorkflowDto, {});
    expect(await validate(dto)).toHaveLength(0);
  });

  it('accepts every optional field with valid values', async () => {
    const dto = plainToInstance(UpdateAutomationWorkflowDto, {
      name: 'Renamed',
      description: 'New desc',
      trigger_type: WorkflowTriggerType.SCHEDULE,
      trigger_config: { cron: '0 0 * * *' },
      actions: [{ type: 'sms', config: {} }],
      is_enabled: false,
    });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects a too-long description', async () => {
    const dto = plainToInstance(UpdateAutomationWorkflowDto, {
      description: 'x'.repeat(2001),
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'description')).toBeDefined();
  });

  it('rejects an invalid trigger_type', async () => {
    const dto = plainToInstance(UpdateAutomationWorkflowDto, {
      trigger_type: 'invalid',
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'trigger_type')).toBeDefined();
  });

  it('rejects a non-boolean is_enabled', async () => {
    const dto = plainToInstance(UpdateAutomationWorkflowDto, {
      is_enabled: 'yes',
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'is_enabled')).toBeDefined();
  });

  it('plain instantiation does not throw', () => {
    expect(() => new UpdateAutomationWorkflowDto()).not.toThrow();
  });
});

describe('ToggleAutomationWorkflowDto', () => {
  it('passes with a boolean enabled flag', async () => {
    const dto = plainToInstance(ToggleAutomationWorkflowDto, { enabled: true });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('fails when enabled is missing or non-boolean', async () => {
    const missing = plainToInstance(ToggleAutomationWorkflowDto, {});
    expect((await validate(missing)).length).toBeGreaterThan(0);

    const wrong = plainToInstance(ToggleAutomationWorkflowDto, {
      enabled: 'true',
    });
    const errors = await validate(wrong);
    expect(errors.find((e) => e.property === 'enabled')).toBeDefined();
  });

  it('plain instantiation does not throw', () => {
    expect(() => new ToggleAutomationWorkflowDto()).not.toThrow();
  });
});
