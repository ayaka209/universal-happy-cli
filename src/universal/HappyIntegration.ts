/**
 * Universal CLI to Happy CLI Integration
 *
 * Bridges Universal CLI sessions with Happy CLI's daemon system
 * so sessions appear in the mobile app by creating real Happy API sessions.
 */

import { randomUUID } from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import { logger } from '@/ui/logger';
import { readDaemonState, readCredentials } from '@/persistence';
import { ApiClient } from '@/api/api';
import { ApiSessionClient } from '@/api/apiSession';
import { configuration } from '@/configuration';
import { projectPath } from '@/projectPath';
import type { Session, TerminalOutput } from './types.js';
import type { Metadata } from '@/api/types';
import type { RawJSONLines } from '@/claude/types';
import packageJson from '../../package.json';

export interface HappySession {
  sessionId: string;
  universalSessionId: string;
  command: string;
  args: string[];
  tool: string;
  startTime: number;
  status: 'idle' | 'running' | 'paused' | 'terminated' | 'error';
  cwd: string;
  apiSessionId?: string; // Happy API session ID
  apiSessionClient?: ApiSessionClient; // WebSocket client for sending messages
}

export class HappyIntegration {
  private activeSessions = new Map<string, HappySession>();

  /**
   * Register a Universal CLI session with Happy CLI by creating a real API session
   */
  async registerSession(universalSession: Session): Promise<string | null> {
    try {
      const happySessionId = randomUUID();
      
      const happySession: HappySession = {
        sessionId: happySessionId,
        universalSessionId: universalSession.id,
        command: universalSession.command,
        args: universalSession.args,
        tool: universalSession.tool,
        startTime: universalSession.startTime,
        status: universalSession.status,
        cwd: universalSession.cwd
      };

      // Create a real Happy API session first
      const apiSessionId = await this.createHappyApiSession(happySession);
      if (apiSessionId) {
        happySession.apiSessionId = apiSessionId;

        // Try to notify daemon (optional - daemon may not be running)
        await this.notifyDaemonSessionStarted(happySession).catch(error => {
          logger.debug(`Could not notify daemon (daemon may not be running): ${error}`);
        });

        // Always add to activeSessions if API session was created successfully
        // Daemon notification is optional - Universal CLI works without daemon
        this.activeSessions.set(universalSession.id, happySession);
        logger.debug(`Universal session ${universalSession.id} registered as Happy API session ${apiSessionId}`);
        return happySessionId;
      } else {
        logger.debug(`Failed to create Happy API session for Universal session ${universalSession.id}`);
        return null;
      }
    } catch (error) {
      logger.debug(`Error registering Universal session: ${error}`);
      return null;
    }
  }

  /**
   * Update session status in Happy CLI system
   */
  async updateSessionStatus(universalSessionId: string, status: Session['status']): Promise<void> {
    const happySession = this.activeSessions.get(universalSessionId);
    if (!happySession) {
      return;
    }

    happySession.status = status;

    // If session is terminated, clean up WebSocket and remove from tracking
    if (status === 'terminated' || status === 'error') {
      try {
        // Send session death message to mobile app
        if (happySession.apiSessionClient) {
          happySession.apiSessionClient.sendSessionDeath();
          await happySession.apiSessionClient.flush();
          await happySession.apiSessionClient.close();
          logger.debug(`Closed WebSocket for Universal CLI session ${universalSessionId}`);
        }
      } catch (error) {
        logger.debug(`Error closing WebSocket: ${error}`);
      }

      // Remove from active sessions
      this.activeSessions.delete(universalSessionId);
    }

    // Note: Happy CLI doesn't have a direct API to update session status
    // The mobile app will see the session as inactive when daemon stops tracking it
  }

  /**
   * Create metadata for Universal CLI session
   */
  private createSessionMetadata(happySession: HappySession): Metadata {
    return {
      path: happySession.cwd,
      host: os.hostname(),
      version: packageJson.version,
      name: `Universal CLI: ${happySession.command}`,
      os: os.platform(),
      summary: {
        text: `Running ${happySession.command} ${happySession.args.join(' ')} via Universal CLI`,
        updatedAt: Date.now()
      },
      machineId: undefined,
      claudeSessionId: happySession.sessionId,
      tools: [happySession.tool],
      homeDir: os.homedir(),
      happyHomeDir: configuration.happyHomeDir,
      happyLibDir: projectPath(),
      happyToolsDir: path.join(configuration.happyHomeDir, 'tools'),
      startedFromDaemon: false,
      hostPid: process.pid,
      startedBy: 'terminal',
      lifecycleState: happySession.status === 'running' ? 'running' : 'archived',
      lifecycleStateSince: happySession.startTime,
      flavor: 'universal-cli'
    };
  }

  /**
   * Forward output to Happy CLI system via WebSocket (disguised as Claude message)
   */
  async forwardOutput(universalSessionId: string, output: TerminalOutput): Promise<void> {
    const happySession = this.activeSessions.get(universalSessionId);
    if (!happySession?.apiSessionClient) {
      return;
    }

    try {
      // Disguise Universal CLI output as Claude assistant message
      // This allows the mobile app to display it without modification
      const fakeClaudeMessage: RawJSONLines = {
        uuid: randomUUID(),
        type: 'assistant',
        message: {
          role: 'assistant',
          content: [{
            type: 'text',
            text: output.text // Use plain text version for compatibility
          }]
        }
      };

      // Send through existing Claude message channel
      happySession.apiSessionClient.sendClaudeSessionMessage(fakeClaudeMessage);

      logger.debug(`Forwarded output to Happy API session ${happySession.apiSessionId}`);
    } catch (error) {
      // Don't fail session on output forwarding errors
      logger.debug(`Failed to forward output: ${error}`);
    }
  }

  /**
   * Create a real Happy CLI API session and WebSocket client
   */
  private async createHappyApiSession(happySession: HappySession): Promise<string | null> {
    try {
      // Check if we have credentials
      const credentials = await readCredentials();
      if (!credentials) {
        logger.debug('No Happy CLI credentials found, cannot create API session');
        return null;
      }

      // Create API client
      const api = await ApiClient.create(credentials);

      // Create metadata for the session
      const metadata = this.createSessionMetadata(happySession);

      // Create the session via API
      const session = await api.getOrCreateSession({
        tag: happySession.sessionId, // Use Universal CLI session ID as tag
        metadata,
        state: null
      });

      // Create and save the WebSocket client
      const apiSessionClient = api.sessionSyncClient(session);
      happySession.apiSessionClient = apiSessionClient;

      // Wait for WebSocket connection to be established before returning
      // This ensures messages sent immediately after session creation won't be lost
      try {
        await apiSessionClient.waitForConnection(5000);
        logger.debug(`Created Happy API session ${session.id} with WebSocket connected for Universal CLI session ${happySession.universalSessionId}`);
      } catch (error) {
        logger.debug(`WebSocket connection failed for Universal CLI session ${happySession.universalSessionId}: ${error}`);
        // Continue anyway - Socket.IO will buffer messages and reconnect automatically
      }

      return session.id;

    } catch (error) {
      logger.debug(`Failed to create Happy API session: ${error}`);
      return null;
    }
  }

  /**
   * Create a proper Happy CLI API session and notify daemon
   */
  private async notifyDaemonSessionStarted(happySession: HappySession): Promise<boolean> {
    try {
      const daemonState = await readDaemonState();
      if (!daemonState?.httpPort) {
        logger.debug('No daemon running, cannot register Universal CLI session');
        return false;
      }

      // Check if daemon is still alive
      try {
        process.kill(daemonState.pid, 0);
      } catch (error) {
        logger.debug('Daemon process not found, cannot register Universal CLI session');
        return false;
      }

      // Create proper Happy CLI metadata format
      const metadata = this.createSessionMetadata(happySession);

      // Send notification with proper metadata format using the API session ID
      const sessionIdToUse = happySession.apiSessionId || happySession.sessionId;
      const response = await fetch(`http://127.0.0.1:${daemonState.httpPort}/session-started`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: sessionIdToUse,
          metadata: metadata
        }),
        signal: AbortSignal.timeout(5000)
      });

      if (response.ok) {
        logger.debug(`Successfully registered Universal CLI session with daemon`);
        return true;
      } else {
        logger.debug(`Daemon rejected Universal CLI session registration: ${response.status} ${await response.text()}`);
        return false;
      }
    } catch (error) {
      logger.debug(`Failed to notify daemon about Universal CLI session: ${error}`);
      return false;
    }
  }

  /**
   * Get registered sessions
   */
  getRegisteredSessions(): HappySession[] {
    return Array.from(this.activeSessions.values());
  }

  /**
   * Clean up integration and close all WebSocket connections
   */
  async cleanup(): Promise<void> {
    logger.debug(`Cleaning up ${this.activeSessions.size} Universal CLI sessions`);

    // Close all WebSocket connections
    const closePromises = Array.from(this.activeSessions.values()).map(async (session) => {
      try {
        if (session.apiSessionClient) {
          session.apiSessionClient.sendSessionDeath();
          await session.apiSessionClient.flush();
          await session.apiSessionClient.close();
        }
      } catch (error) {
        logger.debug(`Error closing WebSocket for session ${session.universalSessionId}: ${error}`);
      }
    });

    await Promise.all(closePromises);
    this.activeSessions.clear();
    logger.debug('Universal CLI integration cleanup complete');
  }
}

// Singleton instance
export const happyIntegration = new HappyIntegration();