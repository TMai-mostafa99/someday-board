import { useEffect, useMemo, useRef } from 'react'
import { Group, Image as Picture, Rect, Text } from 'react-konva'
import { outline, useImage } from './images.js'

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const lift = (e) => !calm() && e.target.to({ scaleX: 1.05, scaleY: 1.05, duration: 0.12 })
const settle = (e) => e.target.to({ scaleX: 1, scaleY: 1, duration: calm() ? 0 : 0.14 })
const shadow = { shadowColor: '#4b1528', shadowOpacity: 0.24, shadowBlur: 14, shadowOffsetY: 6 }
const cursor = (value) => (e) => { e.target.getStage().container().style.cursor = value }

function Stamp({ x, y, fresh }) {
  const ref = useRef(null)
  useEffect(() => {
    if (!fresh || calm()) return
    const n = ref.current
    n.scale({ x: 2.6, y: 2.6 })
    n.opacity(0)
    n.to({ scaleX: 1, scaleY: 1, opacity: 1, duration: 0.24 })
  }, [fresh])
  return (
    <Group ref={ref} x={x} y={y} rotation={-9} listening={false}>
      <Rect x={-74} y={-21} width={148} height={42} cornerRadius={7} fill="#fac775" stroke="#854f0b" strokeWidth={3.5} />
      <Text x={-74} y={-21} width={148} height={42} align="center" verticalAlign="middle" text="Achieved" fontFamily="Young Serif" fontSize={25} fill="#412402" />
    </Group>
  )
}

export function ImageItem({ item, fresh, onSelect, onOpen, onChange }) {
  const { w, h, border: b, color } = item
  const img = useImage(item.src)
  const edge = useMemo(
    () => (img && item.shape === 'sticker' && b > 0 ? outline(img, w, h, color, b) : null),
    [img, item.shape, w, h, color, b],
  )
  if (!img) return null
  const frame = { x: -w / 2 - b, y: -h / 2 - b, width: w + b * 2, height: h + b * 2 }
  const framed = item.shape === 'photo' && b > 0
  return (
    <Group
      id={item.id} x={item.x} y={item.y} rotation={item.rotation} draggable
      onMouseDown={onSelect} onTouchStart={onSelect} onDblClick={onOpen} onDblTap={onOpen}
      onMouseEnter={cursor('grab')} onMouseLeave={cursor('')}
      onDragStart={lift}
      onDragEnd={(e) => { settle(e); onChange({ x: e.target.x(), y: e.target.y() }) }}
      onTransformEnd={(e) => {
        const n = e.currentTarget
        const k = n.scaleX()
        n.scale({ x: 1, y: 1 })
        onChange({ x: n.x(), y: n.y(), rotation: n.rotation(), w: w * k, h: h * k })
      }}
    >
      {framed && <Rect {...frame} fill={color} cornerRadius={3} {...shadow} />}
      {edge && <Picture {...frame} image={edge} {...shadow} />}
      <Picture image={img} x={-w / 2} y={-h / 2} width={w} height={h} {...(b > 0 ? {} : shadow)} />
      {item.done && <Stamp x={w / 2 - 34} y={h / 2 - 4} fresh={fresh} />}
    </Group>
  )
}

export function TextItem({ item, hidden, onSelect, onEdit, onChange }) {
  return (
    <Text
      id={item.id} x={item.x} y={item.y} rotation={item.rotation} draggable visible={!hidden}
      text={item.text} fill={item.color} fontSize={item.size} fontFamily="Young Serif" lineHeight={1.2}
      onMouseDown={onSelect} onTouchStart={onSelect} onDblClick={onEdit} onDblTap={onEdit}
      onMouseEnter={cursor('grab')} onMouseLeave={cursor('')}
      onDragEnd={(e) => onChange({ x: e.target.x(), y: e.target.y() })}
      onTransformEnd={(e) => {
        const n = e.target
        const size = Math.max(12, item.size * n.scaleX())
        n.scale({ x: 1, y: 1 })
        onChange({ x: n.x(), y: n.y(), rotation: n.rotation(), size })
      }}
    />
  )
}
