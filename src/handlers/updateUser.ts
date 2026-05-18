import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { dynamo } from '../lib/dynamodb';
import { ok, badRequest, notFound, internalError } from '../lib/response';
import { GetCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';

export const updateUser = async (event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> => {
    try {
        const userId = event.pathParameters?.id;
        // Obtenemos el ID de quien hace la petición desde el token (el autorizador lo pone aquí)
        const callerId = event.requestContext.authorizer?.userId; 

        if (!userId) {
            return notFound("Usuario no encontrado");
        }

        if (callerId !== userId) {
            return badRequest("Solo puedes actualizar a tu propio usuario");
        }

        const body = event.body ? JSON.parse(event.body) : {};
        const { name } = body;

        if (!name) {
            return badRequest("El nombre es requerido");
        }

        const tableName = process.env.STAGE === 'local' 
            ? 'taller-users-local' 
            : `taller-users-${process.env.STAGE}`;

        // Verificamos que exista
        const existingUser = await dynamo.send(new GetCommand({
            TableName: tableName,
            Key: { userId: userId }
        }));

        if (!existingUser.Item) {
            return notFound("Usuario no encontrado en base de datos");
        }

        const updatedAt = new Date().toISOString();

        // Actualizamos
        await dynamo.send(new UpdateCommand({
            TableName: tableName,
            Key: { userId: userId },
            UpdateExpression: "set #n = :name, updatedAt = :updatedAt",
            ExpressionAttributeNames: {
                "#n": "name"
            },
            ExpressionAttributeValues: {
                ":name": name,
                ":updatedAt": updatedAt
            }
        }));

        return ok({
            message: "Usuario actualizado exitosamente"
        });

    } catch (error) {
        console.error("Error en updateUser:", error);
        return internalError();
    }
};