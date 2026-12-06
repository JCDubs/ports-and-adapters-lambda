import type { APIGatewayProxyEventV2 } from 'aws-lambda';
import { CancelOrderUseCase } from '../../application/cancel-order';
import { createAdapters } from './composition';
import { BadRequestError, json, toErrorResponse, type HttpResponse } from './http';

// Composition root: built once per execution environment, outside the handler.
const { orders, events, clock } = createAdapters(process.env);
const cancelOrder = new CancelOrderUseCase(orders, events, clock);

export const handler = async (event: APIGatewayProxyEventV2): Promise<HttpResponse> => {
  try {
    const orderId = event.pathParameters?.orderId;
    if (!orderId) {
      throw new BadRequestError('The path needs an orderId');
    }
    return json(200, await cancelOrder.execute(orderId));
  } catch (error) {
    return toErrorResponse(error);
  }
};
