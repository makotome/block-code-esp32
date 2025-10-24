import { ref, reactive } from 'vue'
import type { DeviceStatus, SensorData } from '@/types'

export function useESP32Serial() {
  const port = ref<SerialPort | null>(null)
  const isConnected = ref(false)
  const deviceStatus = reactive<DeviceStatus>({
    connected: false,
    executing: false,
    currentInstruction: 0,
    totalInstructions: 0
  })
  
  let reader: ReadableStreamDefaultReader | null = null
  let writer: WritableStreamDefaultWriter | null = null
  
  async function requestPort(): Promise<boolean> {
    try {
      port.value = await navigator.serial.requestPort({
        filters: [
          { usbVendorId: 0x303A }, // Espressif vendor ID
          { usbVendorId: 0x10C4 }  // Silicon Labs
        ]
      })
      return true
    } catch (error) {
      console.error('用户取消选择或不支持Web Serial API')
      return false
    }
  }
  
  async function connect(baudRate: number = 115200): Promise<boolean> {
    if (!port.value) return false
    
    try {
      await port.value.open({ baudRate })
      reader = port.value.readable?.getReader() || null
      writer = port.value.writable?.getWriter() || null
      
      isConnected.value = true
      deviceStatus.connected = true
      
      startReading()
      return true
    } catch (error) {
      console.error('串口连接失败:', error)
      return false
    }
  }
  
  async function sendProgram(instructions: any[]): Promise<void> {
    if (!writer) throw new Error('串口未连接')
    
    const command = {
      type: 'program',
      data: instructions,
      timestamp: Date.now()
    }
    
    const jsonString = JSON.stringify(command) + '\n'
    const encoder = new TextEncoder()
    await writer.write(encoder.encode(jsonString))
  }
  
  async function sendCommand(command: any): Promise<void> {
    if (!writer) throw new Error('串口未连接')
    
    const jsonString = JSON.stringify(command) + '\n'
    const encoder = new TextEncoder()
    await writer.write(encoder.encode(jsonString))
  }
  
  function startReading() {
    if (!reader) return
    
    const decoder = new TextDecoder()
    let buffer = ''
    
    const readLoop = async () => {
      try {
        while (true) {
          const { value, done } = await reader!.read()
          if (done) break
          
          buffer += decoder.decode(value)
          
          const lines = buffer.split('\n')
          buffer = lines.pop() || ''
          
          for (const line of lines) {
            if (line.trim()) {
              try {
                const message = JSON.parse(line)
                handleMessage(message)
              } catch (error) {
                console.error('解析消息失败:', line)
              }
            }
          }
        }
      } catch (error) {
        console.error('读取串口数据失败:', error)
        handleDisconnect()
      }
    }
    
    readLoop()
  }
  
  function handleMessage(message: any) {
    switch (message.type) {
      case 'status':
        updateDeviceStatus(message.data)
        break
      case 'sensor_data':
        handleSensorData(message.data)
        break
      case 'error':
        handleError(message.data)
        break
    }
  }
  
  function updateDeviceStatus(data: any) {
    Object.assign(deviceStatus, data)
  }
  
  function handleSensorData(data: SensorData) {
    console.log('传感器数据:', data)
  }
  
  function handleError(error: string) {
    console.error('ESP32错误:', error)
  }
  
  function handleDisconnect() {
    isConnected.value = false
    deviceStatus.connected = false
  }
  
  async function disconnect() {
    try {
      await reader?.cancel()
      await writer?.close()
      await port.value?.close()
    } catch (error) {
      console.error('断开连接失败:', error)
    } finally {
      reader = null
      writer = null
      port.value = null
      isConnected.value = false
      deviceStatus.connected = false
    }
  }
  
  return {
    isConnected,
    deviceStatus,
    requestPort,
    connect,
    disconnect,
    sendProgram,
    sendCommand
  }
}