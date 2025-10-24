# ESP32-S3 可视化编程平台 (BlockCode)

基于ESP32-S3的Scratch式可视化编程平台，通过Web界面拖拽编程块控制硬件外设。

## 项目概述

本项目旨在创建一个类似Scratch的可视化编程环境，让用户通过拖拽编程块的方式控制ESP32-S3及其外围设备（舵机、LED灯等）。

## 技术架构

### 整体架构图
```
┌─────────────────────┐    USB Serial       ┌──────────────────────┐
│    Web UI (前端)     │ ◄─────────────────► │   ESP32-S3 (后端)    │
│                     │   (Type-C连接)       │                      │
│ - 可视化编程界面     │                      │ - Serial Handler    │
│ - 代码生成器        │                      │ - 指令解析器         │
│ - 串口通信管理       │                      │ - 硬件控制           │
│ - 实时监控          │                      │ - 状态反馈           │
└─────────────────────┘                      └──────────┬───────────┘
            │                                           │
            │ Web Serial API                            │
            │                                           │
┌───────────▼─────────────┐                   ┌─────────▼───────────┐
│      浏览器环境          │                   │    硬件外设         │
│ - Chrome/Edge (支持     │                   │ - 舵机 (PWM)       │
│   Web Serial API)      │                   │ - LED灯 (GPIO)     │
│ - 串口权限管理          │                   │ - 传感器 (ADC/I2C) │
└─────────────────────────┘                   └─────────────────────┘
```

### 技术栈选择

#### 前端 (Web UI)
- **核心框架**: Vue 3 + TypeScript
- **可视化编程**: Blockly (Google开源的可视化编程库，支持Vue集成)
- **UI组件**: Element Plus 或 Ant Design Vue
- **串口通信**: Web Serial API (Chrome/Edge原生支持)
- **状态管理**: Pinia (Vue 3推荐状态管理)
- **构建工具**: Vite

#### 后端 (ESP32-S3)
- **开发框架**: ESP-IDF 或 Arduino Core for ESP32
- **串口通信**: Hardware Serial (USB CDC)
- **数据格式**: JSON协议 + 串口传输
- **文件系统**: SPIFFS 或 LittleFS (可选，用于存储配置)
- **硬件控制**: 
  - PWM (舵机控制)
  - GPIO (LED控制)
  - ADC (传感器读取)
  - I2C/SPI (扩展模块)

#### 通信协议
- **指令格式**: JSON
- **传输方式**: USB Serial (Type-C连接)
- **波特率**: 115200 bps (可配置)
- **数据校验**: CRC或简单校验和

## 核心功能模块

### 1. Web前端模块

#### 1.1 可视化编程界面 (Vue + Blockly)
```typescript
// Vue组件：BlocklyEditor.vue
<template>
  <div class="blockly-container">
    <div 
      ref="blocklyDiv" 
      class="blockly-workspace"
      style="height: 600px; width: 100%;"
    ></div>
    <xml ref="toolbox" style="display: none">
      <!-- 工具箱定义 -->
      <category name="控制" colour="#5C81A6">
        <block type="delay_block"></block>
        <block type="loop_block"></block>
        <block type="if_else_block"></block>
      </category>
      <category name="动作" colour="#5CA65C">
        <block type="led_on_block"></block>
        <block type="led_off_block"></block>
        <block type="servo_move_block"></block>
      </category>
      <category name="传感器" colour="#A65C81">
        <block type="read_sensor_block"></block>
      </category>
    </xml>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import * as Blockly from 'blockly'
import { useBlocklyStore } from '@/stores/blockly'

// 编程块类型定义
interface Block {
  id: string;
  type: 'control' | 'action' | 'sensor' | 'logic';
  category: string;
  inputs: BlockInput[];
  outputs: BlockOutput[];
}

// 支持的编程块类型
const BLOCK_TYPES = {
  // 控制块
  DELAY: 'delay',
  LOOP: 'loop',
  IF_ELSE: 'if_else',
  
  // 动作块
  LED_ON: 'led_on',
  LED_OFF: 'led_off',
  SERVO_MOVE: 'servo_move',
  
  // 传感器块
  READ_SENSOR: 'read_sensor',
  
  // 逻辑块
  COMPARE: 'compare',
  AND_OR: 'and_or'
} as const

const blocklyDiv = ref<HTMLElement>()
const toolbox = ref<HTMLElement>()
let workspace: Blockly.WorkspaceSvg | null = null

const blocklyStore = useBlocklyStore()

onMounted(() => {
  initBlockly()
  defineCustomBlocks()
})

onUnmounted(() => {
  if (workspace) {
    workspace.dispose()
  }
})

function initBlockly() {
  if (!blocklyDiv.value || !toolbox.value) return
  
  workspace = Blockly.inject(blocklyDiv.value, {
    toolbox: toolbox.value,
    grid: {
      spacing: 20,
      length: 3,
      colour: '#ccc',
      snap: true
    },
    zoom: {
      controls: true,
      wheel: true,
      startScale: 1.0,
      maxScale: 3,
      minScale: 0.3,
      scaleSpeed: 1.2
    },
    trashcan: true,
    theme: Blockly.Themes.Modern
  })
  
  // 监听工作区变化
  workspace.addChangeListener((event) => {
    if (event.type === Blockly.Events.BLOCK_CREATE || 
        event.type === Blockly.Events.BLOCK_DELETE || 
        event.type === Blockly.Events.BLOCK_CHANGE) {
      // 更新生成的代码
      generateCode()
    }
  })
}

function defineCustomBlocks() {
  // 定义延时块
  Blockly.Blocks['delay_block'] = {
    init: function() {
      this.appendDummyInput()
        .appendField("等待")
        .appendField(new Blockly.FieldNumber(1000, 0), "DELAY_TIME")
        .appendField("毫秒");
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour(160);
      this.setTooltip("暂停程序执行指定时间");
    }
  };
  
  // 定义LED开启块
  Blockly.Blocks['led_on_block'] = {
    init: function() {
      this.appendDummyInput()
        .appendField("点亮LED")
        .appendField(new Blockly.FieldNumber(2, 0, 40), "PIN");
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour(120);
      this.setTooltip("点亮指定引脚的LED");
    }
  };
  
  // 定义舵机控制块
  Blockly.Blocks['servo_move_block'] = {
    init: function() {
      this.appendDummyInput()
        .appendField("舵机")
        .appendField(new Blockly.FieldNumber(4, 0, 40), "PIN")
        .appendField("转到")
        .appendField(new Blockly.FieldNumber(90, 0, 180), "ANGLE")
        .appendField("度");
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour(200);
      this.setTooltip("控制舵机转动到指定角度");
    }
  };
}

function generateCode() {
  if (!workspace) return
  
  const blocks = workspace.getTopBlocks()
  const instructions = blocklyStore.generateInstructions(blocks)
  
  // 触发代码更新事件
  blocklyStore.updateInstructions(instructions)
}

// 暴露方法给父组件
defineExpose({
  getWorkspace: () => workspace,
  generateCode
})
</script>

<style scoped>
.blockly-container {
  width: 100%;
  height: 100%;
}

.blockly-workspace {
  border: 1px solid #ddd;
  border-radius: 4px;
}
</style>
```

```typescript
// Pinia Store: stores/blockly.ts
import { defineStore } from 'pinia'
import { ref } from 'vue'

export const useBlocklyStore = defineStore('blockly', () => {
  const instructions = ref<Instruction[]>([])
  const isExecuting = ref(false)
  
  function generateInstructions(blocks: any[]): Instruction[] {
    const result: Instruction[] = []
    
    blocks.forEach(block => {
      const instruction = blockToInstruction(block)
      if (instruction) {
        result.push(instruction)
      }
    })
    
    return result
  }
  
  function blockToInstruction(block: any): Instruction | null {
    switch (block.type) {
      case 'delay_block':
        return {
          type: 'delay',
          params: { ms: block.getFieldValue('DELAY_TIME') }
        }
      
      case 'led_on_block':
        return {
          type: 'led_on',
          params: { pin: block.getFieldValue('PIN') }
        }
      
      case 'servo_move_block':
        return {
          type: 'servo_move',
          params: { 
            pin: block.getFieldValue('PIN'),
            angle: block.getFieldValue('ANGLE')
          }
        }
      
      default:
        return null
    }
  }
  
  function updateInstructions(newInstructions: Instruction[]) {
    instructions.value = newInstructions
  }
  
  return {
    instructions,
    isExecuting,
    generateInstructions,
    updateInstructions
  }
})
```

#### 1.2 代码生成器 (Vue Composable)
```typescript
// composables/useCodeGenerator.ts
import { ref, computed } from 'vue'
import type { Instruction } from '@/types'

export function useCodeGenerator() {
  const blocks = ref<any[]>([])
  
  const instructions = computed(() => {
    return generateInstructions(blocks.value)
  })
  
  function generateInstructions(blockList: any[]): Instruction[] {
    const result: Instruction[] = []
    
    // 遍历编程块，生成对应的硬件指令
    blockList.forEach(block => {
      const instruction = convertBlockToInstruction(block)
      if (instruction) {
        result.push(instruction)
      }
    })
    
    return optimizeInstructions(result)
  }
  
  function convertBlockToInstruction(block: any): Instruction | null {
    // 根据块类型转换为指令
    switch (block.type) {
      case 'delay':
        return {
          type: 'delay',
          params: { ms: parseInt(block.params.ms) },
          timestamp: Date.now()
        }
      
      case 'led_on':
        return {
          type: 'led_on',
          params: { pin: parseInt(block.params.pin) },
          timestamp: Date.now()
        }
      
      case 'servo_move':
        return {
          type: 'servo_move',
          params: { 
            pin: parseInt(block.params.pin),
            angle: parseInt(block.params.angle)
          },
          timestamp: Date.now()
        }
      
      default:
        console.warn(`未知块类型: ${block.type}`)
        return null
    }
  }
  
  function optimizeInstructions(instructionList: Instruction[]): Instruction[] {
    // 指令优化逻辑
    // 例如：合并连续的LED操作，优化延时等
    return instructionList
  }
  
  function updateBlocks(newBlocks: any[]) {
    blocks.value = newBlocks
  }
  
  return {
    blocks,
    instructions,
    updateBlocks,
    generateInstructions
  }
}
```

#### 1.3 串口连接管理 (Vue Composable)
```typescript
// composables/useESP32Serial.ts
import { ref, reactive } from 'vue'

interface DeviceStatus {
  connected: boolean
  executing: boolean
  currentInstruction: number
  totalInstructions: number
}

interface SensorData {
  sensorId: number
  value: number
  unit?: string
}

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
    // 请求用户选择串口设备
    try {
      port.value = await navigator.serial.requestPort({
        filters: [
          { usbVendorId: 0x303A }, // Espressif vendor ID
          { usbVendorId: 0x10C4 }  // Silicon Labs (常见的ESP32 USB芯片)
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
      
      // 开始监听数据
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
          
          // 处理完整的JSON消息 (以换行符分隔)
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
    // 处理来自ESP32的消息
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
    // 处理传感器数据
    console.log('传感器数据:', data)
    // 可以emit事件或更新响应式数据
  }
  
  function handleError(error: string) {
    console.error('ESP32错误:', error)
    // 可以显示错误提示
  }
  
  function handleDisconnect() {
    isConnected.value = false
    deviceStatus.connected = false
    // 可以尝试重连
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

// 使用示例组件
// components/DeviceConnection.vue
<template>
  <div class="device-connection">
    <el-card>
      <template #header>
        <span>设备连接</span>
      </template>
      
      <div class="connection-status">
        <el-tag :type="isConnected ? 'success' : 'danger'">
          {{ isConnected ? '已连接' : '未连接' }}
        </el-tag>
      </div>
      
      <div class="connection-actions">
        <el-button 
          v-if="!isConnected"
          type="primary" 
          @click="handleConnect"
          :loading="connecting"
        >
          连接ESP32-S3
        </el-button>
        
        <el-button 
          v-else
          type="danger" 
          @click="handleDisconnect"
        >
          断开连接
        </el-button>
      </div>
      
      <div v-if="isConnected" class="device-info">
        <p>执行状态: {{ deviceStatus.executing ? '运行中' : '待机' }}</p>
        <p v-if="deviceStatus.executing">
          进度: {{ deviceStatus.currentInstruction }}/{{ deviceStatus.totalInstructions }}
        </p>
      </div>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { ElMessage } from 'element-plus'
import { useESP32Serial } from '@/composables/useESP32Serial'

const { 
  isConnected, 
  deviceStatus, 
  requestPort, 
  connect, 
  disconnect 
} = useESP32Serial()

const connecting = ref(false)

async function handleConnect() {
  connecting.value = true
  
  try {
    // 检查浏览器支持
    if (!('serial' in navigator)) {
      ElMessage.error('此浏览器不支持Web Serial API，请使用Chrome 89+或Edge 89+')
      return
    }
    
    const portSelected = await requestPort()
    if (portSelected) {
      const connected = await connect(115200)
      if (connected) {
        ElMessage.success('ESP32-S3连接成功!')
      } else {
        ElMessage.error('连接失败，请检查设备')
      }
    }
  } catch (error: any) {
    ElMessage.error('连接失败: ' + error.message)
  } finally {
    connecting.value = false
  }
}

async function handleDisconnect() {
  await disconnect()
  ElMessage.info('设备已断开连接')
}
</script>
```

### 2. ESP32-S3后端模块

#### 2.1 串口通信管理
```cpp
// serial_manager.h
#include <Arduino.h>
#include <ArduinoJson.h>

class SerialManager {
private:
    HardwareSerial& serial;
    String inputBuffer;
    static const size_t BUFFER_SIZE = 1024;
    
public:
    SerialManager(HardwareSerial& ser) : serial(ser) {}
    
    void init(uint32_t baudRate = 115200) {
        serial.begin(baudRate);
        serial.setTimeout(100);
        inputBuffer.reserve(BUFFER_SIZE);
    }
    
    void handleIncoming() {
        while (serial.available()) {
            char c = serial.read();
            
            if (c == '\n') {
                // 处理完整的命令
                processCommand(inputBuffer);
                inputBuffer = "";
            } else if (c != '\r') {
                inputBuffer += c;
                
                // 防止缓冲区溢出
                if (inputBuffer.length() >= BUFFER_SIZE) {
                    inputBuffer = "";
                    sendError("命令过长");
                }
            }
        }
    }
    
    void sendMessage(const String& type, const JsonObject& data) {
        DynamicJsonDocument doc(512);
        doc["type"] = type;
        doc["data"] = data;
        doc["timestamp"] = millis();
        
        String output;
        serializeJson(doc, output);
        serial.println(output);
    }
    
    void sendStatus(const String& status, const String& message = "") {
        DynamicJsonDocument doc(256);
        JsonObject data = doc.createNestedObject("data");
        data["status"] = status;
        if (!message.isEmpty()) {
            data["message"] = message;
        }
        sendMessage("status", data.as<JsonObject>());
    }
    
    void sendSensorData(int sensorId, float value) {
        DynamicJsonDocument doc(256);
        JsonObject data = doc.createNestedObject("data");
        data["sensor_id"] = sensorId;
        data["value"] = value;
        sendMessage("sensor_data", data.as<JsonObject>());
    }
    
    void sendError(const String& error) {
        DynamicJsonDocument doc(256);
        JsonObject data = doc.createNestedObject("data");
        data["error"] = error;
        sendMessage("error", data.as<JsonObject>());
    }
    
private:
    void processCommand(const String& command) {
        DynamicJsonDocument doc(1024);
        DeserializationError error = deserializeJson(doc, command);
        
        if (error) {
            sendError("JSON解析失败: " + String(error.c_str()));
            return;
        }
        
        String type = doc["type"];
        JsonObject data = doc["data"];
        
        if (type == "program") {
            handleProgramCommand(data);
        } else if (type == "ping") {
            sendStatus("pong");
        } else if (type == "get_status") {
            handleStatusRequest();
        } else {
            sendError("未知命令类型: " + type);
        }
    }
    
    void handleProgramCommand(JsonObject& data);
    void handleStatusRequest();
};
```

#### 2.2 指令解析器
```cpp
// instruction_parser.h
class InstructionParser {
public:
    struct Instruction {
        String type;
        JsonObject params;
        uint32_t delay_ms;
    };
    
    std::vector<Instruction> parseProgram(const String& jsonProgram);
    bool executeInstruction(const Instruction& inst);
};
```

#### 2.3 硬件控制模块
```cpp
// hardware_controller.h
class HardwareController {
private:
    std::map<int, int> servoPins;
    std::map<int, int> ledPins;
    
public:
    void initServos();
    void initLEDs();
    
    bool setServoAngle(int servoId, int angle);
    bool setLEDState(int ledId, bool state);
    int readSensor(int sensorId);
};
```

## 实现路径

### 阶段一：基础架构搭建 (1-2周)

1. **ESP32-S3开发环境搭建**
   - ESP-IDF或Arduino IDE环境配置
   - USB Serial通信测试
   - 基础硬件控制功能

2. **前端开发环境搭建**
   - Vue 3 + TypeScript项目初始化
   - Web Serial API集成和测试
   - Blockly集成到Vue组件
   - Element Plus UI框架搭建
   
   ```bash
   # 创建Vue项目
   npm create vue@latest blockcode-frontend
   cd blockcode-frontend
   
   # 安装依赖
   npm install
   npm install blockly
   npm install element-plus
   npm install @element-plus/icons-vue
   
   # 安装开发依赖
   npm install -D @types/node
   ```

3. **串口通信协议设计**
   - 定义JSON指令格式
   - 实现双向通信
   - 错误处理和重连机制

4. **浏览器兼容性处理**
   ```typescript
   // 检查Web Serial API支持
   function checkSerialSupport(): boolean {
     if (!('serial' in navigator)) {
       alert('此浏览器不支持Web Serial API，请使用Chrome 89+或Edge 89+');
       return false;
     }
     return true;
   }
   ```

### 阶段二：核心功能开发 (2-3周)

1. **硬件控制模块**
   ```cpp
   // 舵机控制示例
   void setupServo(int pin) {
       ledcSetup(SERVO_CHANNEL, SERVO_FREQ, SERVO_RESOLUTION);
       ledcAttachPin(pin, SERVO_CHANNEL);
   }
   
   void moveServo(int angle) {
       int duty = map(angle, 0, 180, SERVO_MIN_DUTY, SERVO_MAX_DUTY);
       ledcWrite(SERVO_CHANNEL, duty);
   }
   ```

2. **可视化编程界面**
   ```typescript
   // Blockly工作区配置
   const toolbox = {
     "kind": "categoryToolbox",
     "contents": [
       {
         "kind": "category",
         "name": "控制",
         "colour": "#5C81A6",
         "contents": [
           {
             "kind": "block",
             "type": "delay_block"
           }
         ]
       }
     ]
   };
   ```

3. **指令传输与执行**
   ```json
   // 指令格式示例 (发送到ESP32)
   {
     "type": "program",
     "data": [
       {
         "type": "led_on",
         "params": {"pin": 2}
       },
       {
         "type": "delay",
         "params": {"ms": 1000}
       },
       {
         "type": "servo_move",
         "params": {"pin": 4, "angle": 90}
       }
     ],
     "timestamp": 1642831200000
   }
   
   // 状态反馈示例 (从ESP32接收)
   {
     "type": "status",
     "data": {
       "status": "executing",
       "current_instruction": 1,
       "total_instructions": 3
     },
     "timestamp": 1642831201000
   }
   
   // 传感器数据示例
   {
     "type": "sensor_data",
     "data": {
       "sensor_id": 1,
       "value": 25.6,
       "unit": "°C"
     },
     "timestamp": 1642831202000
   }
   ```

4. **USB连接状态管理**
   ```typescript
   // 连接状态监控
   class ConnectionManager {
     private connection: ESP32SerialConnection;
     private isConnected = false;
     private reconnectTimer?: NodeJS.Timeout;
     
     async autoConnect(): Promise<void> {
       // 尝试连接到之前授权的设备
       const ports = await navigator.serial.getPorts();
       for (const port of ports) {
         try {
           await this.connectToPort(port);
           break;
         } catch (error) {
           console.log('端口连接失败，尝试下一个');
         }
       }
     }
     
     onDisconnect(): void {
       this.isConnected = false;
       this.startReconnectTimer();
     }
     
     private startReconnectTimer(): void {
       this.reconnectTimer = setTimeout(() => {
         this.autoConnect();
       }, 3000);
     }
   }
   ```

### 阶段三：功能完善 (1-2周)

1. **高级编程块**
   - 循环控制
   - 条件判断
   - 传感器读取

2. **实时监控**
   - 设备状态显示
   - 传感器数据可视化
   - 程序执行进度

3. **用户体验优化**
   - 程序保存/加载
   - 错误提示
   - 设备自动发现

### 阶段四：扩展功能 (1周)

1. **多设备支持**
2. **程序分享功能**
3. **模拟器模式**
4. **移动端适配**

## 硬件清单

### 必需硬件
- ESP32-S3开发板 (带WiFi)
- 舵机 (SG90等)
- LED灯
- 面包板和跳线
- 电源模块

### 可选扩展
- 超声波传感器 (HC-SR04)
- 温湿度传感器 (DHT22)
- 蜂鸣器
- 按钮开关
- 显示屏 (OLED)

## 开发工具

- **ESP32开发**: VS Code + PlatformIO 或 Arduino IDE
- **前端开发**: VS Code + Node.js
- **串口调试**: Arduino IDE串口监视器 或 VS Code串口扩展
- **浏览器要求**: Chrome 89+ 或 Edge 89+ (支持Web Serial API)
- **版本控制**: Git

## USB连接配置

### ESP32-S3端配置
```cpp
// main.cpp
#include "SerialManager.h"
#include "HardwareController.h"
#include "InstructionParser.h"

SerialManager serialManager(Serial);
HardwareController hardware;
InstructionParser parser;

void setup() {
    // 初始化串口通信 (USB CDC)
    serialManager.init(115200);
    
    // 初始化硬件
    hardware.initServos();
    hardware.initLEDs();
    
    serialManager.sendStatus("ready", "ESP32-S3已准备就绪");
}

void loop() {
    // 处理串口输入
    serialManager.handleIncoming();
    
    // 处理其他任务
    hardware.update();
    
    delay(10);
}
```

### Web端连接示例
```typescript
// 连接按钮事件处理
async function handleConnect() {
  if (!checkSerialSupport()) return;
  
  const connection = new ESP32SerialConnection();
  
  try {
    const portSelected = await connection.requestPort();
    if (portSelected) {
      const connected = await connection.connect(115200);
      if (connected) {
        setConnectionStatus('已连接');
        
        // 发送ping测试
        await connection.sendCommand({
          type: 'ping',
          data: {},
          timestamp: Date.now()
        });
      }
    }
  } catch (error) {
    setConnectionStatus('连接失败: ' + error.message);
  }
}
```

## 部署方案

### 开发模式
1. **USB直连开发**: ESP32-S3通过Type-C线连接到开发电脑
2. **本地Web服务**: 使用Vite开发服务器运行前端
3. **实时调试**: 串口监视器 + 浏览器开发者工具

### 生产模式
1. **独立Web应用**: 打包前端为静态文件
2. **本地部署**: 用户在本地运行Web应用
3. **USB即插即用**: 支持热插拔ESP32-S3设备

### 部署步骤
```bash
# 1. 编译并上传ESP32固件
pio run --target upload

# 2. 构建Web应用
npm run build

# 3. 部署到Web服务器或本地文件
npm run preview  # 本地预览
```

## 安全考虑

- **串口权限**: 用户需要手动授权串口访问
- **指令验证**: 验证指令格式和参数范围
- **频率限制**: 防止指令发送过于频繁
- **设备识别**: 验证连接的是ESP32-S3设备
- **数据校验**: JSON格式验证和错误处理

## USB连接优势

1. **稳定性**: 有线连接比WiFi更稳定
2. **低延迟**: 直接串口通信延迟极低
3. **简单配置**: 无需网络配置
4. **供电便利**: USB可同时提供数据和电源
5. **安全性**: 本地连接，无网络安全风险

## 注意事项

1. **浏览器兼容性**: 仅支持Chrome 89+和Edge 89+
2. **USB驱动**: 部分系统可能需要安装ESP32驱动
3. **设备授权**: 用户需要手动选择和授权串口设备
4. **同时连接**: 串口监视器和Web应用不能同时连接
5. **断线重连**: 需要实现自动重连机制

## 后续扩展方向

1. **AI集成**: 添加语音控制
2. **云平台**: 程序云端存储
3. **社区功能**: 作品分享平台
4. **教育版本**: 配套教学材料

## 项目结构

```
blockcode/
├── README.md           # 项目总览
├── webui/             # Vue 3 Web界面
│   ├── src/
│   │   ├── views/
│   │   │   └── Home.vue    # 主界面(图标式编程)
│   │   ├── composables/
│   │   │   └── useESP32Serial.ts  # 串口通信
│   │   └── ...
│   ├── package.json
│   ├── start.sh       # 启动脚本(macOS/Linux)
│   ├── start.bat      # 启动脚本(Windows)
│   └── README.md
└── esp32/             # ESP32-S3固件代码(待实现)
    ├── src/
    └── platformio.ini
```

### Web界面启动

进入webui目录并启动开发服务器：

```bash
cd webui

# 方式1: 使用启动脚本 (推荐)
# macOS/Linux:
./start.sh
# Windows:
start.bat

# 方式2: 手动启动
npm install
npm run dev
```

启动后访问: http://localhost:3000

**浏览器要求**: Chrome 89+ 或 Edge 89+ (支持Web Serial API)

### ESP32-S3固件

详细的实现步骤和代码示例将在各个阶段的具体文档中提供。

## 贡献指南

欢迎提交Issue和Pull Request来改进这个项目。

## 许可证

MIT License