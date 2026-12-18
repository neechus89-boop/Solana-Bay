import * as THREE from 'three';
import { MISSIONS_CATALOG, MissionDef, MissionRuntimeState } from './types';
import { WorldManager } from './WorldManager';

export class MissionManager {
  public states: Record<string, MissionRuntimeState> = {};
  public activeMissionId: string | null = null;

  constructor() {
    for (const m of MISSIONS_CATALOG) {
      this.states[m.id] = {
        id: m.id,
        status: 'available',
        currentObjectiveIndex: 0,
        objectiveProgress: 0,
      };
    }
    // Start player with Chapter 1 tracked so there is an immediate objective to follow
    this.startMission('story_01_arrival');
  }

  public getActiveMissionDef(): MissionDef | null {
    if (!this.activeMissionId) return null;
    return MISSIONS_CATALOG.find((m) => m.id === this.activeMissionId) || null;
  }

  public getCurrentObjective() {
    const def = this.getActiveMissionDef();
    if (!def) return null;
    const st = this.states[def.id];
    if (!st || st.status !== 'active') return null;
    return def.objectives[st.currentObjectiveIndex] || null;
  }

  public startMission(id: string): boolean {
    const def = MISSIONS_CATALOG.find((m) => m.id === id);
    if (!def) return false;

    // Pause any previously active mission back to available
    if (this.activeMissionId && this.states[this.activeMissionId]?.status === 'active') {
      this.states[this.activeMissionId].status = 'available';
    }

    this.activeMissionId = id;
    this.states[id] = {
      id,
      status: 'active',
      currentObjectiveIndex: 0,
      objectiveProgress: 0,
      timeRemaining: def.timeLimit,
    };
    return true;
  }

  public abandonActiveMission() {
    if (!this.activeMissionId) return;
    const st = this.states[this.activeMissionId];
    if (st && st.status === 'active') {
      st.status = 'available';
      st.currentObjectiveIndex = 0;
      st.objectiveProgress = 0;
    }
    this.activeMissionId = null;
  }

  public notifyHostileNeutralized(onProgress: (msg: string) => void, onComplete: (def: MissionDef) => void) {
    const def = this.getActiveMissionDef();
    const obj = this.getCurrentObjective();
    if (!def || !obj || obj.type !== 'neutralize') return;

    const st = this.states[def.id];
    st.objectiveProgress += 1;
    const req = obj.requiredCount || 3;
    if (st.objectiveProgress >= req) {
      this.advanceObjective(def, onProgress, onComplete);
    } else {
      onProgress(`Objective Progress: ${st.objectiveProgress}/${req} sentries neutralized`);
    }
  }

  private advanceObjective(
    def: MissionDef,
    onProgress: (msg: string) => void,
    onComplete: (def: MissionDef) => void
  ) {
    const st = this.states[def.id];
    st.currentObjectiveIndex += 1;
    st.objectiveProgress = 0;
    if (st.currentObjectiveIndex >= def.objectives.length) {
      st.status = 'completed';
      this.activeMissionId = null;
      onComplete(def);
    } else {
      const nextObj = def.objectives[st.currentObjectiveIndex];
      onProgress(`Next Objective: ${nextObj.label}`);
    }
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    world: WorldManager,
    onProgress: (msg: string) => void,
    onComplete: (def: MissionDef) => void,
    onFail: (reason: string) => void
  ) {
    const def = this.getActiveMissionDef();
    const obj = this.getCurrentObjective();

    if (!def || !obj) {
      world.setMissionBeacon(null);
      return;
    }

    const st = this.states[def.id];

    // Countdown timer check
    if (st.timeRemaining !== undefined) {
      st.timeRemaining -= dt;
      if (st.timeRemaining <= 0) {
        st.status = 'available';
        st.currentObjectiveIndex = 0;
        this.activeMissionId = null;
        world.setMissionBeacon(null);
        onFail(`Time expired on ${def.title}. You can restart it anytime from Missions (TAB).`);
        return;
      }
    }

    // Update 3D beacon
    world.setMissionBeacon({
      x: obj.targetX,
      y: obj.targetY,
      z: obj.targetZ,
    });

    // Check spatial completion for goto / drive_checkpoint
    if (obj.type === 'goto' || obj.type === 'drive_checkpoint') {
      const dist = Math.hypot(playerPos.x - obj.targetX, playerPos.z - obj.targetZ);
      const groundAtTarget = world.groundHeightAt(obj.targetX, obj.targetZ);
      const refY = obj.targetY > 15 ? obj.targetY : Math.max(obj.targetY, groundAtTarget);
      const dy = Math.abs(playerPos.y - refY);
      const vertTol = obj.type === 'drive_checkpoint' && obj.targetY > 15 ? 28 : 9.5;
      if (dist <= obj.radius && dy < vertTol) {
        this.advanceObjective(def, onProgress, onComplete);
      }
    }
  }
}

