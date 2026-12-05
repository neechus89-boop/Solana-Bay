import * as THREE from 'three';
import { VehicleManager } from './VehicleManager';
import { WorldManager } from './WorldManager';

/**
 * Police system disabled per user request — Solana Bay is now police-free,
 * ruled by the player and their loyal gangster crew.
 */
export class PoliceAI {
  public wantedLevel = 0;
  public heat = 0;
  public searching = false;
  public evadeTimer = 0;

  public reportIncident(_severity: number, _onDispatchMessage?: (msg: string) => void) {
    this.wantedLevel = 0;
    this.heat = 0;
    this.searching = false;
    this.evadeTimer = 0;
  }

  public reportMilitaryBreach(_onDispatchMessage?: (msg: string) => void) {
    this.wantedLevel = 0;
    this.heat = 0;
    this.searching = false;
    this.evadeTimer = 0;
  }

  public clearWanted(_vehicleManager: VehicleManager) {
    this.wantedLevel = 0;
    this.heat = 0;
    this.searching = false;
    this.evadeTimer = 0;
  }

  public update(
    _dt: number,
    _playerPos: THREE.Vector3,
    _insideInterior: boolean,
    _vehicleManager: VehicleManager,
    _world: WorldManager,
    _onPlayerDamaged: (amount: number) => void,
    _onEscaped: () => void
  ) {
    this.wantedLevel = 0;
    this.heat = 0;
    this.searching = false;
  }
}
