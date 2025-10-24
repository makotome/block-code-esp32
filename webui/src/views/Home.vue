<template>
  <div class="home-container">
    <!-- 顶部工具栏 -->
    <header class="toolbar">
      <div class="toolbar-left">
        <el-button 
          type="primary" 
          :icon="isConnected ? 'Link' : 'Connection'"
          @click="handleConnect"
          :loading="connecting"
        >
          {{ isConnected ? '已连接' : '连接ESP32-S3' }}
        </el-button>
        <el-tag 
          :type="isConnected ? 'success' : 'danger'"
          style="margin-left: 10px;"
        >
          {{ deviceStatus.connected ? '设备在线' : '设备离线' }}
        </el-tag>
      </div>

      <div class="toolbar-center">
        <h1>ESP32-S3 可视化编程平台</h1>
      </div>

      <div class="toolbar-right">
        <el-button 
          type="success" 
          icon="VideoPlay"
          @click="runProgram"
          :disabled="!isConnected || deviceStatus.executing"
        >
          运行
        </el-button>
        <el-button 
          type="warning" 
          icon="VideoPause"
          @click="stopProgram"
          :disabled="!deviceStatus.executing"
        >
          停止
        </el-button>
        <el-button 
          type="info" 
          icon="DocumentCopy"
          @click="saveProgram"
        >
          保存
        </el-button>
        <el-button 
          type="primary" 
          icon="FolderOpened"
          @click="loadProgram"
        >
          加载
        </el-button>
      </div>
    </header>

    <!-- 主要内容区域 -->
    <div class="main-content">
      <!-- 左侧：图标工具箱 -->
      <aside class="toolbox-panel">
        <div class="panel-header">
          <h3>🎮 编程块</h3>
        </div>
        
        <div class="toolbox-content">
          <!-- 控制类图标块 -->
          <div class="block-category">
            <h4>🚗 控制</h4>
            <div class="icon-blocks">
              <div 
                class="icon-block control-block"
                v-for="block in controlBlocks"
                :key="block.id"
                @click="addBlock(block)"
                :title="block.tooltip"
              >
                <div class="icon">{{ block.icon }}</div>
                <div class="label">{{ block.label }}</div>
              </div>
            </div>
          </div>

          <!-- 动作类图标块 -->
          <div class="block-category">
            <h4>🌈 动作</h4>
            <div class="icon-blocks">
              <div 
                class="icon-block action-block"
                v-for="block in actionBlocks"
                :key="block.id"
                @click="addBlock(block)"
                :title="block.tooltip"
              >
                <div class="icon">{{ block.icon }}</div>
                <div class="label">{{ block.label }}</div>
              </div>
            </div>
          </div>

          <!-- 传感器类图标块 -->
          <div class="block-category">
            <h4>🦇 传感器</h4>
            <div class="icon-blocks">
              <div 
                class="icon-block sensor-block"
                v-for="block in sensorBlocks"
                :key="block.id"
                @click="addBlock(block)"
                :title="block.tooltip"
              >
                <div class="icon">{{ block.icon }}</div>
                <div class="label">{{ block.label }}</div>
              </div>
            </div>
          </div>

          <!-- 音乐类图标块 -->
          <div class="block-category">
            <h4>🎵 音乐</h4>
            <div class="icon-blocks">
              <div 
                class="icon-block music-block"
                v-for="block in musicBlocks"
                :key="block.id"
                @click="addBlock(block)"
                :title="block.tooltip"
              >
                <div class="icon">{{ block.icon }}</div>
                <div class="label">{{ block.label }}</div>
              </div>
            </div>
          </div>
        </div>
      </aside>

      <!-- 中间：编程工作区 -->
      <main class="workspace">
        <div class="workspace-header">
          <h3>🖥️ 编程工作区</h3>
          <div class="workspace-tools">
            <el-button size="small" icon="Delete" @click="clearWorkspace">清空</el-button>
            <el-button size="small" icon="ZoomIn" @click="zoomIn">放大</el-button>
            <el-button size="small" icon="ZoomOut" @click="zoomOut">缩小</el-button>
          </div>
        </div>
        
        <div class="programming-area">
          <!-- 程序序列显示区域 -->
          <div class="program-sequence">
            <div class="sequence-header">
              <span>🔢 程序序列</span>
              <el-tag v-if="programBlocks.length > 0" type="info">
                {{ programBlocks.length }} 个块
              </el-tag>
            </div>
            
            <div class="sequence-blocks">
              <TransitionGroup name="block" tag="div" class="blocks-container">
                <div 
                  v-for="(block, index) in programBlocks" 
                  :key="block.id"
                  class="program-block"
                  :class="[`${block.category}-style`, { active: currentExecutingIndex === index }]"
                  @click="editBlock(block, index)"
                >
                  <div class="block-number">{{ index + 1 }}</div>
                  <div class="block-icon">{{ block.icon }}</div>
                  <div class="block-info">
                    <div class="block-title">{{ block.label }}</div>
                    <div class="block-params" v-if="block.params">
                      <span v-for="(value, key) in block.params" :key="key">
                        {{ key }}: {{ value }}
                      </span>
                    </div>
                  </div>
                  <div class="block-actions">
                    <el-button 
                      size="small" 
                      type="danger" 
                      icon="Delete" 
                      circle
                      @click.stop="removeBlock(index)"
                    />
                  </div>
                </div>
              </TransitionGroup>
              
              <div v-if="programBlocks.length === 0" class="empty-sequence">
                <el-empty description="从左侧拖拽编程块到这里开始编程" />
              </div>
            </div>
          </div>
        </div>
      </main>

      <!-- 右侧：状态监控 -->
      <aside class="status-panel">
        <div class="panel-header">
          <h3>📊 状态监控</h3>
        </div>
        
        <div class="status-content">
          <!-- 设备状态 -->
          <el-card class="status-card">
            <template #header>
              <span>设备状态</span>
            </template>
            <div class="status-item">
              <span>连接状态:</span>
              <el-tag :type="isConnected ? 'success' : 'danger'">
                {{ isConnected ? '已连接' : '未连接' }}
              </el-tag>
            </div>
            <div class="status-item">
              <span>执行状态:</span>
              <el-tag :type="deviceStatus.executing ? 'warning' : 'info'">
                {{ deviceStatus.executing ? '运行中' : '待机' }}
              </el-tag>
            </div>
            <div v-if="deviceStatus.executing" class="status-item">
              <span>执行进度:</span>
              <el-progress 
                :percentage="executionProgress" 
                :status="executionProgress === 100 ? 'success' : 'warning'"
              />
            </div>
          </el-card>

          <!-- 传感器数据 -->
          <el-card class="status-card">
            <template #header>
              <span>传感器数据</span>
            </template>
            <div v-for="sensor in sensorData" :key="sensor.id" class="sensor-item">
              <span>{{ sensor.name }}:</span>
              <span class="sensor-value">{{ sensor.value }} {{ sensor.unit }}</span>
            </div>
            <div v-if="sensorData.length === 0" class="no-sensors">
              暂无传感器数据
            </div>
          </el-card>

          <!-- 实时日志 -->
          <el-card class="status-card log-card">
            <template #header>
              <span>实时日志</span>
              <el-button size="small" @click="clearLogs">清空</el-button>
            </template>
            <div class="log-content">
              <div 
                v-for="log in logs" 
                :key="log.id"
                class="log-item"
                :class="log.type"
              >
                <span class="log-time">{{ log.time }}</span>
                <span class="log-message">{{ log.message }}</span>
              </div>
            </div>
          </el-card>
        </div>
      </aside>
    </div>

    <!-- 编辑块对话框 -->
    <el-dialog v-model="editDialogVisible" title="编辑编程块" width="400px">
      <div v-if="editingBlock">
        <h4>{{ editingBlock.label }}</h4>
        <div class="param-editors">
          <div v-for="(value, key) in editingBlock.params" :key="key" class="param-item">
            <label>{{ key }}:</label>
            <el-input-number 
              v-if="typeof value === 'number'"
              v-model="editingBlock.params[key]"
              :min="getParamMin(key)"
              :max="getParamMax(key)"
            />
            <el-input 
              v-else
              v-model="editingBlock.params[key]"
            />
          </div>
        </div>
      </div>
      <template #footer>
        <el-button @click="editDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="saveBlockEdit">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { useESP32Serial } from '@/composables/useESP32Serial'

// 串口连接
const { 
  isConnected, 
  deviceStatus, 
  requestPort, 
  connect, 
  disconnect,
  sendProgram 
} = useESP32Serial()

const connecting = ref(false)

// 编程块数据
const programBlocks = ref<any[]>([])
const currentExecutingIndex = ref(-1)
const editDialogVisible = ref(false)
const editingBlock = ref<any>(null)
const editingIndex = ref(-1)

// 状态数据
const sensorData = ref<any[]>([])
const logs = ref<any[]>([])

// 控制类编程块
const controlBlocks = ref([
  {
    id: 'delay',
    icon: '⏰',
    label: '等待',
    category: 'control',
    tooltip: '暂停程序执行',
    params: { ms: 1000 }
  },
  {
    id: 'loop',
    icon: '🔄',
    label: '循环',
    category: 'control',
    tooltip: '重复执行',
    params: { times: 3 }
  },
  {
    id: 'if',
    icon: '🤔',
    label: '如果',
    category: 'control',
    tooltip: '条件判断',
    params: { condition: 'sensor > 50' }
  }
])

// 动作类编程块
const actionBlocks = ref([
  {
    id: 'led_on',
    icon: '💡',
    label: 'LED开',
    category: 'action',
    tooltip: '点亮LED灯',
    params: { pin: 2 }
  },
  {
    id: 'led_off',
    icon: '💤',
    label: 'LED关',
    category: 'action',
    tooltip: '关闭LED灯',
    params: { pin: 2 }
  },
  {
    id: 'servo_move',
    icon: '🔧',
    label: '舵机',
    category: 'action',
    tooltip: '控制舵机转动',
    params: { pin: 4, angle: 90 }
  },
  {
    id: 'buzzer',
    icon: '🔊',
    label: '蜂鸣器',
    category: 'action',
    tooltip: '发出声音',
    params: { pin: 5, frequency: 1000, duration: 500 }
  }
])

// 传感器类编程块
const sensorBlocks = ref([
  {
    id: 'read_distance',
    icon: '📏',
    label: '距离',
    category: 'sensor',
    tooltip: '读取超声波距离',
    params: { trigPin: 12, echoPin: 13 }
  },
  {
    id: 'read_light',
    icon: '☀️',
    label: '光线',
    category: 'sensor',
    tooltip: '读取光线强度',
    params: { pin: 34 }
  },
  {
    id: 'read_temperature',
    icon: '🌡️',
    label: '温度',
    category: 'sensor',
    tooltip: '读取温度',
    params: { pin: 35 }
  }
])

// 音乐类编程块
const musicBlocks = ref([
  {
    id: 'play_note',
    icon: '🎵',
    label: '音符',
    category: 'music',
    tooltip: '播放音符',
    params: { note: 'C4', duration: 500 }
  },
  {
    id: 'play_melody',
    icon: '🎶',
    label: '旋律',
    category: 'music',
    tooltip: '播放旋律',
    params: { melody: 'happy_birthday' }
  }
])

// 计算属性
const executionProgress = computed(() => {
  if (deviceStatus.totalInstructions === 0) return 0
  return Math.round((deviceStatus.currentInstruction / deviceStatus.totalInstructions) * 100)
})

// 方法
async function handleConnect() {
  connecting.value = true
  
  try {
    if (!('serial' in navigator)) {
      ElMessage.error('此浏览器不支持Web Serial API，请使用Chrome 89+或Edge 89+')
      return
    }
    
    const portSelected = await requestPort()
    if (portSelected) {
      const connected = await connect(115200)
      if (connected) {
        ElMessage.success('ESP32-S3连接成功!')
        addLog('info', 'ESP32-S3连接成功')
      } else {
        ElMessage.error('连接失败，请检查设备')
      }
    }
  } catch (error: any) {
    ElMessage.error('连接失败: ' + error.message)
    addLog('error', '连接失败: ' + error.message)
  } finally {
    connecting.value = false
  }
}

function addBlock(blockTemplate: any) {
  const newBlock = {
    ...blockTemplate,
    id: `${blockTemplate.id}_${Date.now()}`,
    params: { ...blockTemplate.params }
  }
  programBlocks.value.push(newBlock)
  ElMessage.success(`添加了 ${blockTemplate.label} 块`)
  addLog('info', `添加编程块: ${blockTemplate.label}`)
}

function removeBlock(index: number) {
  const block = programBlocks.value[index]
  programBlocks.value.splice(index, 1)
  ElMessage.success(`删除了 ${block.label} 块`)
  addLog('info', `删除编程块: ${block.label}`)
}

function editBlock(block: any, index: number) {
  editingBlock.value = { ...block }
  editingIndex.value = index
  editDialogVisible.value = true
}

function saveBlockEdit() {
  if (editingIndex.value >= 0 && editingBlock.value) {
    programBlocks.value[editingIndex.value] = { ...editingBlock.value }
    ElMessage.success('编程块已更新')
    addLog('info', `编辑编程块: ${editingBlock.value.label}`)
  }
  editDialogVisible.value = false
}

async function runProgram() {
  if (programBlocks.value.length === 0) {
    ElMessage.warning('请先添加编程块')
    return
  }
  
  try {
    const instructions = programBlocks.value.map(block => ({
      type: block.id,
      params: block.params
    }))
    
    await sendProgram(instructions)
    ElMessage.success('程序开始执行')
    addLog('info', `开始执行程序，共 ${instructions.length} 个指令`)
  } catch (error: any) {
    ElMessage.error('程序执行失败: ' + error.message)
    addLog('error', '程序执行失败: ' + error.message)
  }
}

function stopProgram() {
  // 发送停止指令
  ElMessage.info('程序已停止')
  addLog('info', '程序执行已停止')
}

function clearWorkspace() {
  programBlocks.value = []
  ElMessage.success('工作区已清空')
  addLog('info', '清空工作区')
}

function zoomIn() {
  // 放大功能
  ElMessage.info('放大')
}

function zoomOut() {
  // 缩小功能
  ElMessage.info('缩小')
}

function saveProgram() {
  // 保存程序
  const programData = JSON.stringify(programBlocks.value, null, 2)
  const blob = new Blob([programData], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `esp32_program_${Date.now()}.json`
  a.click()
  URL.revokeObjectURL(url)
  ElMessage.success('程序已保存')
  addLog('info', '程序已保存到文件')
}

function loadProgram() {
  // 加载程序
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = '.json'
  input.onchange = (e: any) => {
    const file = e.target.files[0]
    if (file) {
      const reader = new FileReader()
      reader.onload = (e: any) => {
        try {
          const data = JSON.parse(e.target.result)
          programBlocks.value = data
          ElMessage.success('程序已加载')
          addLog('info', '程序已从文件加载')
        } catch (error) {
          ElMessage.error('文件格式错误')
          addLog('error', '程序文件格式错误')
        }
      }
      reader.readAsText(file)
    }
  }
  input.click()
}

function addLog(type: string, message: string) {
  logs.value.unshift({
    id: Date.now(),
    type,
    time: new Date().toLocaleTimeString(),
    message
  })
  
  // 限制日志数量
  if (logs.value.length > 100) {
    logs.value = logs.value.slice(0, 100)
  }
}

function clearLogs() {
  logs.value = []
  ElMessage.success('日志已清空')
}

function getParamMin(key: string): number {
  const mins: Record<string, number> = {
    pin: 0,
    angle: 0,
    ms: 0,
    times: 1,
    frequency: 100
  }
  return mins[key] || 0
}

function getParamMax(key: string): number {
  const maxs: Record<string, number> = {
    pin: 40,
    angle: 180,
    ms: 10000,
    times: 100,
    frequency: 5000
  }
  return maxs[key] || 1000
}

onMounted(() => {
  addLog('info', 'ESP32-S3 可视化编程平台已启动')
})
</script>

<style scoped>
.home-container {
  height: 100vh;
  display: flex;
  flex-direction: column;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
}

/* 顶部工具栏 */
.toolbar {
  height: 60px;
  background: white;
  border-bottom: 1px solid #e0e6ed;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 20px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.toolbar-left, .toolbar-right {
  display: flex;
  align-items: center;
  gap: 10px;
}

.toolbar-center h1 {
  color: #2c3e50;
  font-size: 18px;
  margin: 0;
}

/* 主要内容区域 */
.main-content {
  flex: 1;
  display: flex;
  overflow: hidden;
}

/* 左侧工具箱 */
.toolbox-panel {
  width: 280px;
  background: white;
  border-right: 1px solid #e0e6ed;
  display: flex;
  flex-direction: column;
}

.panel-header {
  padding: 15px;
  background: #f8f9fa;
  border-bottom: 1px solid #e0e6ed;
}

.panel-header h3 {
  margin: 0;
  color: #2c3e50;
  font-size: 16px;
}

.toolbox-content {
  flex: 1;
  overflow-y: auto;
  padding: 10px;
}

.block-category {
  margin-bottom: 20px;
}

.block-category h4 {
  color: #34495e;
  margin: 0 0 10px 0;
  font-size: 14px;
  padding: 5px 10px;
  background: #ecf0f1;
  border-radius: 4px;
}

.icon-blocks {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
}

.icon-block {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 12px 8px;
  border: 2px solid transparent;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.3s ease;
  background: #f8f9fa;
}

.icon-block:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
}

.icon-block.control-block {
  border-color: #3498db;
  background: linear-gradient(135deg, #e3f2fd 0%, #bbdefb 100%);
}

.icon-block.action-block {
  border-color: #2ecc71;
  background: linear-gradient(135deg, #e8f5e8 0%, #c8e6c9 100%);
}

.icon-block.sensor-block {
  border-color: #e74c3c;
  background: linear-gradient(135deg, #ffebee 0%, #ffcdd2 100%);
}

.icon-block.music-block {
  border-color: #9b59b6;
  background: linear-gradient(135deg, #f3e5f5 0%, #e1bee7 100%);
}

.icon-block .icon {
  font-size: 24px;
  margin-bottom: 4px;
}

.icon-block .label {
  font-size: 12px;
  color: #2c3e50;
  text-align: center;
  font-weight: 500;
}

/* 中间工作区 */
.workspace {
  flex: 1;
  background: white;
  display: flex;
  flex-direction: column;
  margin: 10px;
  border-radius: 8px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.workspace-header {
  padding: 15px 20px;
  background: #f8f9fa;
  border-bottom: 1px solid #e0e6ed;
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-radius: 8px 8px 0 0;
}

.workspace-header h3 {
  margin: 0;
  color: #2c3e50;
  font-size: 16px;
}

.workspace-tools {
  display: flex;
  gap: 8px;
}

.programming-area {
  flex: 1;
  padding: 20px;
  overflow-y: auto;
}

.program-sequence {
  height: 100%;
}

.sequence-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 15px;
  font-size: 14px;
  font-weight: 500;
  color: #2c3e50;
}

.sequence-blocks {
  height: calc(100% - 40px);
}

.blocks-container {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.program-block {
  display: flex;
  align-items: center;
  padding: 15px;
  border: 2px solid #e0e6ed;
  border-radius: 8px;
  background: white;
  cursor: pointer;
  transition: all 0.3s ease;
}

.program-block:hover {
  border-color: #3498db;
  box-shadow: 0 2px 8px rgba(52, 152, 219, 0.2);
}

.program-block.active {
  border-color: #f39c12;
  background: #fff3cd;
  box-shadow: 0 2px 8px rgba(243, 156, 18, 0.3);
}

.program-block.control-style {
  border-left: 4px solid #3498db;
}

.program-block.action-style {
  border-left: 4px solid #2ecc71;
}

.program-block.sensor-style {
  border-left: 4px solid #e74c3c;
}

.program-block.music-style {
  border-left: 4px solid #9b59b6;
}

.block-number {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: #ecf0f1;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: bold;
  color: #2c3e50;
  margin-right: 15px;
}

.block-icon {
  font-size: 24px;
  margin-right: 15px;
}

.block-info {
  flex: 1;
}

.block-title {
  font-weight: 500;
  color: #2c3e50;
  margin-bottom: 4px;
}

.block-params {
  font-size: 12px;
  color: #7f8c8d;
}

.block-params span {
  margin-right: 10px;
}

.block-actions {
  margin-left: 10px;
}

.empty-sequence {
  height: 300px;
  display: flex;
  align-items: center;
  justify-content: center;
}

/* 右侧状态面板 */
.status-panel {
  width: 300px;
  background: white;
  border-left: 1px solid #e0e6ed;
  display: flex;
  flex-direction: column;
}

.status-content {
  flex: 1;
  padding: 10px;
  overflow-y: auto;
}

.status-card {
  margin-bottom: 15px;
}

.status-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
  font-size: 14px;
}

.sensor-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
  font-size: 14px;
}

.sensor-value {
  font-weight: bold;
  color: #2ecc71;
}

.no-sensors {
  text-align: center;
  color: #95a5a6;
  font-size: 14px;
}

.log-card {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.log-content {
  max-height: 200px;
  overflow-y: auto;
}

.log-item {
  display: flex;
  align-items: flex-start;
  margin-bottom: 8px;
  font-size: 12px;
  padding: 6px;
  border-radius: 4px;
}

.log-item.info {
  background: #e3f2fd;
  color: #1565c0;
}

.log-item.error {
  background: #ffebee;
  color: #c62828;
}

.log-item.warning {
  background: #fff3e0;
  color: #ef6c00;
}

.log-time {
  margin-right: 8px;
  font-weight: bold;
  min-width: 60px;
}

.log-message {
  flex: 1;
}

/* 编辑对话框 */
.param-editors {
  margin-top: 15px;
}

.param-item {
  display: flex;
  align-items: center;
  margin-bottom: 15px;
}

.param-item label {
  width: 80px;
  margin-right: 10px;
  font-weight: 500;
}

/* 动画效果 */
.block-enter-active,
.block-leave-active {
  transition: all 0.3s ease;
}

.block-enter-from {
  opacity: 0;
  transform: translateX(-30px);
}

.block-leave-to {
  opacity: 0;
  transform: translateX(30px);
}
</style>