// 基础类型定义
export interface Block {
  id: string
  type: 'control' | 'action' | 'sensor' | 'logic'
  category: string
  inputs?: BlockInput[]
  outputs?: BlockOutput[]
}

export interface BlockInput {
  name: string
  type: string
  value?: any
}

export interface BlockOutput {
  name: string
  type: string
}

export interface Instruction {
  type: string
  params: Record<string, any>
  timestamp?: number
}

export interface DeviceStatus {
  connected: boolean
  executing: boolean
  currentInstruction: number
  totalInstructions: number
}

export interface SensorData {
  sensorId: number
  value: number
  unit?: string
}

// Web Serial API 类型扩展
declare global {
  interface Navigator {
    serial: Serial
  }
}

interface Serial {
  requestPort(options?: SerialPortRequestOptions): Promise<SerialPort>
  getPorts(): Promise<SerialPort[]>
}

interface SerialPortRequestOptions {
  filters?: SerialPortFilter[]
}

interface SerialPortFilter {
  usbVendorId?: number
  usbProductId?: number
}

interface SerialPort {
  open(options: SerialOptions): Promise<void>
  close(): Promise<void>
  readable: ReadableStream<Uint8Array> | null
  writable: WritableStream<Uint8Array> | null
}

interface SerialOptions {
  baudRate: number
  dataBits?: number
  stopBits?: number
  parity?: 'none' | 'even' | 'odd'
  bufferSize?: number
  flowControl?: 'none' | 'hardware'
}