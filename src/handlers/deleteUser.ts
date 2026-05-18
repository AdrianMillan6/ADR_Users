import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { dynamo } from '../lib/dynamodb';
import { ok, badRequest, notFound, internalError } from '../lib/response';
import { GetCommand, DeleteCommand } from '@aws-sdk/lib-dynamodb';

export const deleteUser = async (event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> => {
    try {
        const userId = event.pathParameters?.id;
        const callerId = event.requestContext.authorizer?.userId; 

        if (!userId) {
            return notFound("Usuario no encontrado");
        }

        if (callerId !== userId) {
            return badRequest("Solo puedes borrar a tu propio usuario");
        }

        const tableName = process.env.STAGE === 'local' 
            ? 'taller-users-local' 
            : `taller-users-${process.env.STAGE}`;

        const existingUser = await dynamo.send(new GetCommand({
            TableName: tableName,
            Key: { userId: userId }
        }));

        if (!existingUser.Item) {
            return notFound("Usuario no encontrado en base de datos");
        }

        // Borramos
        await dynamo.send(new DeleteCommand({
            TableName: tableName,
            Key: { userId: userId }
        }));

        return ok({
            message: "Usuario borrado exitosamente"
        });

    } catch (error) {
        console.error("Error en deleteUser:", error);
        return internalError();
    }
};