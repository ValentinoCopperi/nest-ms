import { ArgumentsHost, Catch, ExceptionFilter, HttpException } from "@nestjs/common";
import { Response } from "express";
import * as fs from "fs";
import * as path from "path";


@Catch(HttpException)
export class HttpCustomExceptionFilter implements ExceptionFilter {

    catch(exception: HttpException, host: ArgumentsHost) {

        const ctx = host.switchToHttp();
        const response = ctx.getResponse<Response>();

        const raw = exception.getResponse();
        const statusCode = exception.getStatus();
        const message = typeof raw === "string" ? raw : (raw as { message?: string | string[] }).message ?? "Unknown error";
        const error = typeof raw === "object" && raw !== null && "error" in raw
            ? (raw as { error: string }).error
            : "Error";

        response.status(statusCode).json({
            statusCode,
            message: Array.isArray(message) ? message : message,
            error,
        });


        const logsDir = path.join(process.cwd(), "logs", "http-errors");
        const logFile = path.join(logsDir, "logs.txt");

        const logLine = `[${new Date().toISOString()}] STATUS: ${statusCode} | ERROR: ${error} | MESSAGE: ${Array.isArray(message) ? message.join(", ") : message}\n`;

        fs.mkdir(logsDir, { recursive: true }, (mkdirErr) => {
            if (mkdirErr) {
                console.error("Failed to create logs directory:", mkdirErr);
                return;
            }
            
            fs.appendFile(logFile, logLine, { encoding: "utf8" }, (writeErr) => {
                if (writeErr) {
                    console.error("Failed to write log:", writeErr);
                }
            });
        });
    }
}