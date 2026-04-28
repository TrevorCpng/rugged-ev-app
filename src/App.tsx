/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useMemo, Suspense } from 'react';
import * as THREE from 'three';
import { motion, AnimatePresence } from 'motion/react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, PerspectiveCamera, Float, Grid } from '@react-three/drei';
import { 
  Settings2, 
  Activity, 
  AlertTriangle, 
  CheckCircle2, 
  Info, 
  Weight, 
  RotateCcw, 
  Maximize2,
  TrendingDown,
  Gauge,
  Box,
  ChevronRight
} from 'lucide-react';

// --- 3D Components ---
function ForceArrow({ magnitude, color, position, rotation }: { magnitude: number, color: string, position: [number, number, number], rotation?: [number, number, number] }) {
  const length = Math.max(0.1, magnitude / 250); // 縮放比例：1000N 約為 4 單位
  
  return (
    <group position={position} rotation={rotation}>
      {/* 向量軸線 - 從原點向上延伸 */}
      <mesh position={[0, length / 2, 0]}>
        <cylinderGeometry args={[0.012, 0.012, length, 8]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.5} />
      </mesh>
      {/* 向量尖端 - 位於長度末端 */}
      <mesh position={[0, length, 0]}>
        <coneGeometry args={[0.07, 0.15, 16]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={1.2} />
      </mesh>
    </group>
  );
}

function SimulationScene({ tiltAngle, engagement, stressIndex, vForce, lForce }: { tiltAngle: number, engagement: number, stressIndex: number, vForce: number, lForce: number }) {
  const rad = (tiltAngle * Math.PI) / 180;
  
  // 應力演算法顏色映射
  const getStressColor = (val: number) => {
    if (val < 5) return "#60a5fa";  // 穩定 (藍)
    if (val < 15) return "#34d399"; // 理想 (綠)
    if (val < 25) return "#fbbf24"; // 警戒 (黃)
    return "#ef4444";               // 危險 (紅)
  };

  const stressColor = getStressColor(stressIndex);

  return (
    <>
      <color attach="background" args={["#0c0c0e"]} />
      
      {/* 環境光與聚光燈強化細節 */}
      <ambientLight intensity={1.5} />
      <directionalLight position={[10, 10, 10]} intensity={2} castShadow />
      <pointLight position={[-5, 5, 5]} intensity={1.5} color="#3b82f6" />
      <spotLight position={[0, 10, 0]} intensity={1} angle={0.5} />

      {/* Tilted Group - 側傾旋轉 (繞 X 軸轉動模擬車身側傾) */}
      <group rotation={[-rad, 0, 0]} position={[0, 0.5, 0]}>
        {/* 車身板金 (高對比灰色) */}
        <mesh position={[0, 0, -0.25]} receiveShadow>
          <boxGeometry args={[4.5, 3.5, 0.15]} />
          <meshStandardMaterial color="#3f3f46" metalness={0.4} roughness={0.6} />
        </mesh>

        {/* 金屬滑軌 (深黑色工業感) */}
        <mesh position={[0, 0, -0.05]} castShadow receiveShadow>
          <boxGeometry args={[5, 0.35, 0.25]} />
          <meshStandardMaterial color="#18181b" metalness={1} roughness={0.2} />
        </mesh>

        {/* 聚酯滑塊 (應力感應發光) */}
        <mesh position={[0, 0, 0.15]} castShadow>
          <boxGeometry args={[engagement / 10, 0.45, 0.15]} />
          <meshStandardMaterial 
            color={stressColor} 
            emissive={stressColor}
            emissiveIntensity={stressIndex > 20 ? 1.5 : 0.4}
            metalness={0.7}
            roughness={0.1} 
          />
        </mesh>

        {/* 力學分量向量分析 - 緊貼滑塊中心表面 */}
        <group position={[0, 0, 0.25]}>
          {/* 綠色：下滑剪力 (Shear Force) - 平行於表面向下 (Local -Y) */}
          {/* 大小為 mg*sinθ */}
          <ForceArrow 
            magnitude={lForce} 
            color="#10b981" 
            position={[0, 0, 0]} 
            rotation={[0, 0, Math.PI]} // 指向下方 (-Y)
          />

          {/* 橘色：法向拉力 (Pull-out Force) - 垂直表面向外 (Local +Z) */}
          {/* 大小為 mg*cosθ */}
          <ForceArrow 
            magnitude={vForce} 
            color="#f97316" 
            position={[0, 0, 0]} 
            rotation={[Math.PI / 2, 0, 0]} // 指向外側 (+Z)
          />
        </group>
      </group>

      <Grid
        renderOrder={-1}
        position={[0, -2.5, 0]}
        infiniteGrid
        cellSize={1}
        cellThickness={1}
        sectionSize={5}
        sectionThickness={1.5}
        sectionColor="#2563eb"
        fadeDistance={40}
      />
    </>
  );
}

export default function App() {
  // --- States ---
  const [load, setLoad] = useState(15);
  const [tiltAngle, setTiltAngle] = useState(0);
  const [engagement, setEngagement] = useState(20);

  // --- Calculations ---
  const g = 9.8;
  const calculations = useMemo(() => {
    const rad = (tiltAngle * Math.PI) / 180;
    // 物理分量定義修正：
    // vF -> Normal Force (垂直車身的法向力) 
    // lF -> Tangential/Shear Force (平行車身的下滑力)
    const vF = load * g * Math.cos(rad);
    const lF = load * g * Math.sin(rad);
    const sIndex = lF / engagement;

    const isSafe = lF < 500 && vF < 1200 && sIndex < 25;

    return {
      vF,
      lF,
      verticalForce: lF.toFixed(2), // 介面顯示：下滑剪力
      lateralForce: vF.toFixed(2),  // 介面顯示：側向拉力
      stressIndex: Number(sIndex.toFixed(2)),
      isSafe
    };
  }, [load, tiltAngle, engagement]);

  // --- Components ---
  const ParameterSlider = ({ 
    label, 
    value, 
    min, 
    max, 
    onChange, 
    unit, 
    icon: Icon,
    description 
  }: any) => (
    <div className="space-y-4 p-4 bg-zinc-800/40 rounded-xl border border-zinc-700/30 backdrop-blur-sm group transition-all hover:border-zinc-600/50">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-zinc-300">
          <div className="p-1.5 bg-zinc-700/50 rounded-lg group-hover:bg-blue-500/20 transition-colors">
            <Icon size={16} className="text-blue-400" />
          </div>
          <span className="font-medium text-sm">{label}</span>
        </div>
        <div className="flex items-baseline gap-1">
          <span className="text-xl font-mono font-bold text-blue-400">{value}</span>
          <span className="text-[10px] uppercase font-bold text-zinc-500">{unit}</span>
        </div>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full h-1.5 bg-zinc-700/50 rounded-lg appearance-none cursor-pointer accent-blue-500 hover:accent-blue-400 transition-all"
      />
      <p className="text-[10px] text-zinc-500 italic leading-tight">{description}</p>
    </div>
  );

  const ResultCard = ({ label, value, unit, icon: Icon, colorClass, explanation }: any) => (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="p-5 bg-zinc-900 border border-zinc-800 rounded-2xl shadow-xl hover:shadow-2xl hover:border-zinc-700/50 transition-all"
    >
      <div className="flex items-start justify-between mb-3">
        <div className="p-2 bg-zinc-800 rounded-lg border border-zinc-700/50">
          <Icon size={20} className={colorClass} />
        </div>
        <span className="text-[10px] font-mono font-bold text-zinc-600 tracking-tighter">DATA: {unit}</span>
      </div>
      <div className="space-y-0.5">
        <p className="text-[10px] text-zinc-500 uppercase font-bold tracking-[0.2em]">{label}</p>
        <p className={`text-3xl font-mono font-bold ${colorClass}`}>{value}</p>
      </div>
      <div className="mt-4 pt-3 border-t border-zinc-800/50">
        <p className="text-[11px] text-zinc-500 leading-relaxed font-medium">{explanation}</p>
      </div>
    </motion.div>
  );

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-200 font-sans selection:bg-blue-500/30">
      {/* Header */}
      <header className="border-b border-zinc-800 bg-zinc-900/60 backdrop-blur-xl sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="relative">
              <div className="bg-blue-600 p-2.5 rounded-xl shadow-[0_0_20px_rgba(37,99,235,0.4)]">
                <Box size={24} className="text-white" />
              </div>
              <div className="absolute -bottom-1 -right-1 bg-zinc-900 rounded-full p-0.5">
                <div className="w-3 h-3 bg-green-500 rounded-full animate-pulse border-2 border-zinc-900"></div>
              </div>
            </div>
            <div>
              <h1 className="text-xl font-black italic tracking-tighter text-white uppercase">越野車滑軌受力分析系統</h1>
              <div className="flex items-center gap-2">
                <span className="text-[10px] text-zinc-500 font-mono tracking-widest bg-zinc-800 px-1.5 py-0.5 rounded">STRUCTURE V3.2</span>
                <ChevronRight size={12} className="text-zinc-600" />
                <span className="text-[10px] text-blue-500/80 font-bold uppercase tracking-widest">Live Stress Engine Active</span>
              </div>
            </div>
          </div>
          <div className="hidden lg:flex items-center gap-8 text-[11px] font-mono">
            <div className="flex flex-col items-end">
              <span className="text-zinc-500 uppercase font-bold">System Status</span>
              <span className="text-green-500 font-bold">READY · STABLE</span>
            </div>
            <div className="w-px h-8 bg-zinc-800"></div>
            <div className="flex flex-col items-end text-zinc-400">
               <span className="uppercase font-bold text-zinc-500">Local Timestamp</span>
               <span>{new Date().toLocaleTimeString()}</span>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-6 grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left Section: Parameters */}
        <section className="lg:col-span-4 space-y-6">
          <div className="flex items-center gap-3 mb-2 px-1">
            <div className="w-1 h-6 bg-blue-500 rounded-full"></div>
            <h2 className="text-lg font-bold tracking-tight text-white flex items-center gap-2">
              <Settings2 size={18} className="text-zinc-400" />
              模擬參數面板
            </h2>
          </div>

          <div className="space-y-3">
            <ParameterSlider
              label="外部總負重"
              value={load}
              min={0}
              max={100}
              unit="KG"
              icon={Weight}
              onChange={setLoad}
              description="模擬掛載裝備或攀爬踩踏荷重。"
            />

            <ParameterSlider
              label="車身側傾角度"
              value={tiltAngle}
              min={0}
              max={60}
              unit="DEG"
              icon={RotateCcw}
              onChange={setTiltAngle}
              description="越野攀爬時車身相對地面的傾斜角。"
            />

            <ParameterSlider
              label="滑塊有效長度"
              value={engagement}
              min={5}
              max={40}
              unit="CM"
              icon={Maximize2}
              onChange={setEngagement}
              description="滑塊與金屬滑軌咬合的接觸深度。"
            />
          </div>

          <div className="bg-zinc-900 border border-zinc-800 p-5 rounded-2xl space-y-3 shadow-inner">
            <div className="flex items-center gap-2 text-zinc-300">
              <Info size={16} className="text-blue-500" />
              <span className="text-xs font-black uppercase tracking-widest">物理核心筆記</span>
            </div>
            <p className="text-[11px] text-zinc-500 leading-relaxed">
              當角度增加，法向應力（垂直）會減少，而<span className="text-orange-400">剪切應力（側向）</span>會急劇增加。
              較長的滑塊能將應力透過多個接觸點分散至滑軌，大幅降低單點故障機率。
            </p>
          </div>
        </section>

        {/* Right Section: 3D Visualization & Results */}
        <section className="lg:col-span-8 space-y-8">
          
          {/* Main 3D Viewport */}
          <div className="relative group">
            <div className="absolute top-4 left-4 z-10 flex flex-col gap-2">
               <div className="flex items-center gap-2 bg-zinc-950/80 backdrop-blur border border-zinc-800 px-3 py-1.5 rounded-lg text-[10px] font-mono tracking-widest uppercase text-zinc-400">
                 <Activity size={12} className="text-blue-500" />
                 3D Real-time Visualization
               </div>
               <AnimatePresence mode="wait">
                  <motion.div
                    key={calculations.isSafe ? 'safe' : 'danger'}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    className={`px-3 py-1.5 rounded-lg border text-[10px] font-black uppercase tracking-widest flex items-center gap-2 ${
                      calculations.isSafe 
                        ? 'bg-green-500/10 border-green-500/30 text-green-400' 
                        : 'bg-red-500/10 border-red-500/30 text-red-500 shadow-[0_0_15px_rgba(239,68,68,0.2)]'
                    }`}
                  >
                    <div className={`w-1.5 h-1.5 rounded-full ${calculations.isSafe ? 'bg-green-500' : 'bg-red-500 animate-ping'}`} />
                    {calculations.isSafe ? 'Structural Stable' : 'Limit Exceeded'}
                  </motion.div>
               </AnimatePresence>
            </div>
            
            <div className="h-[450px] w-full bg-zinc-900 rounded-3xl border border-zinc-800 overflow-hidden shadow-[inset_0_0_100px_rgba(0,0,0,0.5)] relative">
              <Suspense fallback={
                <div className="absolute inset-0 flex items-center justify-center text-zinc-600 font-mono text-xs uppercase tracking-widest animate-pulse">
                  Initializing Neural Mesh...
                </div>
              }>
                <Canvas shadows dpr={[1, 2]}>
                  <PerspectiveCamera makeDefault position={[5, 4, 8]} fov={35} />
                  <SimulationScene 
                    tiltAngle={tiltAngle} 
                    engagement={engagement} 
                    stressIndex={calculations.stressIndex} 
                    vForce={calculations.vF}
                    lForce={calculations.lF}
                  />
                  <OrbitControls 
                    enablePan={false} 
                    minDistance={5} 
                    maxDistance={15} 
                    autoRotate={false}
                  />
                </Canvas>
              </Suspense>
              
              {/* UI Overlay on 3D */}
              <div className="absolute bottom-4 right-4 text-[10px] font-mono text-zinc-600 pointer-events-none">
                L: {engagement}cm | A: {tiltAngle}° | S: {calculations.stressIndex.toFixed(2)}N/cm
              </div>
            </div>
          </div>

          {/* Results Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <ResultCard
              label="下滑剪力 (Shear)"
              value={calculations.verticalForce}
              unit="Newton"
              icon={TrendingDown}
              colorClass="text-emerald-400"
              explanation="平行軌道的分力。導致滑塊沿軌道下滑的推力。"
            />
            <ResultCard
              label="法向拉力 (Pull-out)"
              value={calculations.lateralForce}
              unit="Newton"
              icon={RotateCcw}
              colorClass="text-orange-400"
              explanation="垂直車身的重力分量。決定了倒扣結構的負荷。"
            />
            <ResultCard
              label="接觸面應力密度"
              value={calculations.stressIndex.toFixed(2)}
              unit="N/cm"
              icon={Gauge}
              colorClass="text-blue-400"
              explanation="下滑剪力除以長度。數值越高，滑塊支撐點受壓越集中。"
            />
          </div>

          {!calculations.isSafe && (
            <motion.div 
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              className="p-6 bg-red-950/20 border border-red-500/30 rounded-2xl relative overflow-hidden group"
            >
              <div className="relative z-10 flex gap-5">
                <div className="p-3 bg-red-500/20 rounded-xl border border-red-500/30 animate-pulse">
                  <AlertTriangle size={32} className="text-red-500" />
                </div>
                <div className="space-y-3">
                  <h3 className="text-red-400 font-black italic uppercase tracking-tighter text-lg">系統警報：結構風險警告</h3>
                  <div className="space-y-2">
                    <p className="text-sm text-red-300/80 font-medium leading-relaxed">
                      由於當前<span className="font-bold underline">側向拉力過載</span>，目前的滑軌倒扣結構可能產生塑性變形。
                    </p>
                    <ul className="text-[11px] text-red-400/70 space-y-1.5 font-bold uppercase tracking-widest list-none">
                      <li className="flex items-center gap-2"><div className="w-1 h-1 bg-red-500 rounded-full" /> 建議增加咬合長度至 30cm+</li>
                      <li className="flex items-center gap-2"><div className="w-1 h-1 bg-red-500 rounded-full" /> 檢查 1.5 倍安全係數支撐點</li>
                      <li className="flex items-center gap-2"><div className="w-1 h-1 bg-red-500 rounded-full" /> 鎖定銷需採用 Grade 12.9 鋼材</li>
                    </ul>
                  </div>
                </div>
              </div>
              <div className="absolute top-0 right-0 p-16 bg-red-500/5 blur-3xl rounded-full translate-x-1/2 -translate-y-1/2 group-hover:bg-red-500/10 transition-all"></div>
            </motion.div>
          )}

        </section>
      </main>

      <footer className="max-w-7xl mx-auto p-6 border-t border-zinc-900 mt-12 mb-8 flex flex-col md:flex-row items-center justify-between gap-6 text-zinc-600 text-[11px] font-bold uppercase tracking-[0.3em]">
        <div>
          OFF-ROAD STRUCTURE ANALYTICS ENGINE © 2026
        </div>
        <div className="flex items-center gap-6">
          <span className="flex items-center gap-2 text-blue-500/50 hover:text-blue-500 transition-colors cursor-help">
            <Info size={14} /> F = M·G·SIN(θ) / L
          </span>
          <span className="text-zinc-800">|</span>
          <span className="text-zinc-700">Experimental Model</span>
        </div>
      </footer>
    </div>
  );
}

