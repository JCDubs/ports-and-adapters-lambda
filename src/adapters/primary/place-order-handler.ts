import type { APIGatewayProxyEventV2 } from 'aws-lambda';
import { PlaceOrderUseCase } from '../../application/place-order';
import { createAdapters } from './composition';
import { json, readJsonBody, toErrorResponse, type HttpResponse } from './http';
import { toPlaceOrderCommand } from './place-order-request';

// Composition root: built once per execution environment, outside the handler.
const { orders, events, clock, ids } = createAdapters(process.env);
const placeOrder = new PlaceOrderUseCase(orders, events, clock, ids);

export const handler = async (event: APIGatewayProxyEventV2): Promise<HttpResponse> => {
  try {
    const order = await placeOrder.execute(toPlaceOrderCommand(readJsonBody(event)));
    return json(201, order);
  } catch (error) {
    return toErrorResponse(error);
  }
};
