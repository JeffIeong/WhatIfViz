// Expressions are parsed into numeric closures. Project data never becomes JavaScript.
const units = new Map(Object.entries({
  '1': [0,0,0,0], rad: [0,0,0,0], m: [1,0,0,0], kg: [0,1,0,0],
  s: [0,0,1,0], K: [0,0,0,1], Hz: [0,0,-1,0], N: [1,1,-2,0],
  J: [2,1,-2,0], W: [2,1,-3,0], Pa: [-1,1,-2,0]
}))
const dimensionless = units.get('1')
const combine = (a,b,k) => a.map((v,i) => v + k * b[i])
const equal = (a,b) => a.every((v,i) => Math.abs(v - b[i]) < 1e-10)
const functions = new Map(Object.entries({
  sqrt:Math.sqrt, abs:Math.abs, exp:Math.exp, log:Math.log, sin:Math.sin, cos:Math.cos
}))

export class UnitSyntaxError extends Error {}

function dimensions(unit) {
  const invalid = () => { throw new UnitSyntaxError('Unrecognized model unit: ' + unit) }
  if (typeof unit !== 'string' || unit.length > 128) invalid()
  const tokens = unit.replace(/[·⋅]/g, '*').match(/[A-Za-z]+|[+-]?\d+|\S/g) ?? []
  let index = 0
  function factor() {
    const token = tokens[index++]
    let dim
    if (token === '(') {
      dim = product()
      if (tokens[index++] !== ')') invalid()
    } else {
      dim = units.get(token)
      if (!dim) invalid()
    }
    if (tokens[index] === '^') {
      index++
      const exponent = tokens[index++]
      if (!/^[+-]?\d{1,2}$/.test(exponent)) invalid()
      dim = dim.map(value => value * Number(exponent))
    }
    return dim
  }
  function product() {
    let dim = factor()
    while (tokens[index] === '*' || tokens[index] === '/') {
      const sign = tokens[index++] === '/' ? -1 : 1
      dim = combine(dim, factor(), sign)
    }
    return dim
  }
  const dim = product()
  if (index !== tokens.length) invalid()
  return dim
}

function finite(value) {
  if (!Number.isFinite(value)) throw Error('A parameter or result is not a finite real number')
  return value
}

function compile(model) {
  const { variable, constants, formula, output } = model
  if (!formula || formula.length > 512 || constants.length > 24) throw Error('Formula length or constant count exceeds the limit')
  const symbols = new Map([['pi', { dim:dimensionless, eval:() => Math.PI }]])
  for (const item of [variable, ...constants]) {
    const { key, unit } = item
    if (!/^[A-Za-z][A-Za-z0-9_]{0,31}$/.test(key) || symbols.has(key) || functions.has(key)) {
      throw Error('Invalid or duplicate variable name: ' + key)
    }
    const dynamic = item === variable
    if (!dynamic) finite(item.value)
    symbols.set(key, { dim:dimensions(unit), dynamic, eval:dynamic ? x => x : () => item.value })
  }
  const tokens = formula.match(/(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?|[A-Za-z_]\w*|\S/g) || []
  let pos = 0
  function close() {
    if (tokens[pos++] !== ')') throw Error('Missing closing parenthesis in the formula')
  }
  function atom() {
    const token = tokens[pos++]
    if (token === '(') {
      const result = expression(0)
      close()
      return result
    }
    if (token === '-' || token === '+') {
      const arg = expression(3)
      return { ...arg, eval:x => token === '-' ? -arg.eval(x) : arg.eval(x) }
    }
    if (symbols.has(token)) return symbols.get(token)
    if (functions.has(token) && tokens[pos++] === '(') {
      const arg = expression(0)
      close()
      let dim = arg.dim
      if (token === 'sqrt') dim = dim.map(v => v / 2)
      else if (token !== 'abs' && !equal(dim, dimensionless)) throw Error(token + ' requires a dimensionless input')
      return { dim, dynamic:arg.dynamic, eval:x => finite(functions.get(token)(arg.eval(x))) }
    }
    const number = Number(token)
    if (!Number.isFinite(number)) throw Error('Unknown formula token: ' + (token ?? 'end of expression'))
    return { dim:dimensionless, eval:() => number }
  }
  function binary(left, op, right) {
    let dim = left.dim
    if (op === '+' || op === '-') {
      if (!equal(left.dim, right.dim)) throw Error('Addition and subtraction need compatible dimensions')
    } else if (op === '^') {
      if (!equal(right.dim, dimensionless)) throw Error('The exponent must be dimensionless')
      if (!equal(dim, dimensionless)) {
        if (right.dynamic) throw Error('A base with units needs a constant exponent')
        dim = dim.map(v => v * right.eval(0))
      }
    } else dim = combine(dim, right.dim, op === '*' ? 1 : -1)
    const operation = {
      '+':(a,b) => a+b, '-':(a,b) => a-b, '*':(a,b) => a*b,
      '/':(a,b) => a/b, '^':(a,b) => a**b
    }[op]
    return { dim, dynamic:left.dynamic || right.dynamic, eval:x => finite(operation(left.eval(x), right.eval(x))) }
  }
  function expression(min) {
    let left = atom()
    while (pos < tokens.length) {
      const op = tokens[pos]
      const rank = ['+', '-'].includes(op) ? 1 : ['*', '/'].includes(op) ? 2 : op === '^' ? 3 : -1
      if (rank < min) break
      pos++
      left = binary(left, op, expression(op === '^' ? rank : rank + 1))
    }
    return left
  }
  const root = expression(0)
  if (pos !== tokens.length || !root.dynamic) throw Error('The formula must be complete and use the independent variable')
  if (!equal(root.dim, dimensions(output.unit))) throw Error('The formula and output unit have different dimensions')
  return x => finite(root.eval(finite(x)))
}

export function evaluateModel(model, x) {
  return compile(model)(x)
}

export function sampleModel(model) {
  const { min, max, baseline, variant } = model.variable
  const evaluate = compile(model)
  if (!(finite(min) < finite(max)) || !Number.isFinite(max - min)) throw Error('Invalid input range')
  for (const x of [baseline, variant]) {
    if (finite(x) < min || x > max) throw Error('A comparison value falls outside the input range')
  }
  const samples = Array.from({length:121}, (_, i) => {
    const x = i === 120 ? max : min + (max - min) * (i / 120)
    return {x, y:evaluate(x)}
  })
  return { ...model, samples, baseline:evaluate(baseline), variant:evaluate(variant) }
}

export function verifyModel(model) {
  const sampled = sampleModel(model)
  const { tests, variable } = model
  if (!Array.isArray(tests) || new Set(tests.map(t => t.x)).size < 2) throw Error('Provide reference cases for at least two different inputs')
  for (const {x,y} of tests) {
    const actual = evaluateModel(model, x)
    if (x < variable.min || x > variable.max || Math.abs(actual - finite(y)) > 1e-5 * Math.max(Math.abs(y), 1e-12)) {
      throw Error('Reference case failed at input ' + x + ', expected ' + y + ', calculated ' + actual)
    }
  }
  if (variable.baseline === variable.variant) throw Error('Give the two scenarios different inputs')
  return sampled
}
