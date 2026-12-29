import type { ProtocolContext } from "../protocol-context.js";
import type { RadioProtocolStep } from "@springfield/ham-radio-api";
import { applyExtracts } from "@springfield/ham-radio-utils";
import { executeExchange } from "../utils/step-utils.js";
import { isExchangeStep } from "../utils/step-guards.js";
import { stepUsesFraming } from "../utils/framing-context.js";
import { advanceProgress } from "../utils/progress-utils.js";
import { StepExecutor } from "./base.js";

export class ExchangeExecutor implements StepExecutor {
  canExecute(step: RadioProtocolStep): boolean {
    return isExchangeStep(step);
  }

  async execute(step: RadioProtocolStep, context: ProtocolContext): Promise<void> {
    if (!isExchangeStep(step)) {
      throw new Error("ExchangeExecutor received a non-exchange step");
    }

    if (step.description) {
      context.logger.debug(step.description);
    }

  const payload = await executeExchange(
      {
        description: step.description,
        expect: step.expect,
        send: step.send,
        setBaudRate: step.setBaudRate,
        timeout: step.timeout,
        delay: step.delay,
        retry: step.retry,
        failWhen: step.failWhen,
        framed: stepUsesFraming(step, context) ? true : step.framed,
        lengthFromReply: true,
      },
      context,
    );

    if (step.extract) {
      const extracted = applyExtracts(payload, step.extract);
      for (const [name, value] of Object.entries(extracted)) {
        context.variables.set(`var.${name}`, value);
        if (context.sessionInfo) {
          context.sessionInfo.extracts[name] = value;
        }
      }
    }

    advanceProgress(context);
  }
}
