import { calculateLoop } from './physics.js';

const app = document.querySelector('#app');
const colors = { field: '#65c9ff', area: '#69e4bb', force: '#ffc778', torque: '#f5a8e8' };
const defaults = { width: 0.6, height: 0.4, current: 2, field: [0, 0, 0.8], axis: [0, 1, 0], angle: 0 };
const initialCamera = { yaw: 0.68 - Math.PI / 2, pitch: 0.32 };
const screenShear = -Math.cos(initialCamera.yaw) * Math.sin(initialCamera.pitch) / Math.sin(initialCamera.yaw);
const degrees = Math.PI / 180;
const numberFormat = new Intl.NumberFormat('sv-SE', { maximumSignificantDigits: 4 });
const format = value => numberFormat.format(Math.abs(value) < 1e-12 ? 0 : value);
const vectorText = vector => '(' + vector.map(format).join('; ') + ')';
const magnitude = vector => Math.hypot(...vector);
const scale = (vector, factor) => vector.map(value => value * factor);
const add = (a, b) => a.map((value, index) => value + b[index]);

function angleBetween(a, b) {
  const aLength = magnitude(a);
  const bLength = magnitude(b);
  if (aLength === 0 || bLength === 0) return null;
  const cosine = a.reduce((sum, value, index) => sum + (value / aLength) * (b[index] / bLength), 0);
  return Math.acos(Math.max(-1, Math.min(1, cosine)));
}

async function start() {
  const response = await fetch('./content.json?v=force-label-toggle');
  if (!response.ok) throw new Error('content.json');
  const content = await response.json();
  document.title = content.title;

  const { labels, model, controls, sections, messages } = content;
  const numberInput = (name, label, value, min = '') =>
    `<label>${label}<input type="number" name="${name}" value="${value}" step="any" min="${min}" required></label>`;
  const vectorInput = (name, label, values) => `
    <fieldset><legend>${label}</legend><div class="vector-input">
      ${values.map((value, index) => numberInput(name + index, controls.axisComponents[index], value)).join('')}
    </div></fieldset>`;
  const legend = [
    [colors.field, labels.fieldVector],
    [colors.area, labels.areaVector],
    [colors.force, labels.force],
    [colors.torque, labels.torque],
    ['#e6f4f8', labels.currentDirection],
  ];

  app.innerHTML = `
    <header><h1>${content.title}</h1><p>${content.intro}</p></header>
    <div class="workspace">
      <section class="panel scene" aria-label="${labels.scene}">
        <div class="scene-views">
          <canvas class="view-3d" tabindex="0" aria-label="${labels.scene}" aria-describedby="scene-help"></canvas>
          <section class="side-view" aria-labelledby="side-title">
            <h2 id="side-title">${labels.sideView}</h2>
            <canvas class="view-xz" tabindex="0" role="img" aria-label="${labels.sideDiagram}" aria-describedby="scene-help side-values side-relation side-torque"></canvas>
            <p id="side-values"></p>
            <p id="side-relation"></p>
            <p id="side-torque"></p>
          </section>
        </div>
        <div class="scene-footer">
          <ul class="legend">${legend.map(([color, label]) => `<li style="--swatch:${color}">${label}</li>`).join('')}</ul>
          <div class="scene-tools">
            <p id="scene-help">${labels.rotationHelp}</p>
            <label class="force-label-option"><input id="show-force-labels" type="checkbox"> ${controls.showForceLabels}</label>
            <button type="button" class="view-toggle" aria-pressed="false">${controls.cameraMode}</button>
          </div>
          <p>${labels.visualScale}</p>
        </div>
      </section>
      <form class="panel" aria-labelledby="orientation">
        <h2 id="orientation">${sections.orientation}</h2>
        ${vectorInput('axis', controls.rotationAxis, defaults.axis)}
        <div>
          <label class="range-label" for="angle">${controls.rotationAngle}<output id="angle-value" for="angle"></output></label>
          <input id="angle" name="angle" type="range" min="0" max="360" value="${defaults.angle}">
        </div>
        ${vectorInput('field', controls.field, defaults.field)}
        <div class="scalar-input">
          ${numberInput('width', controls.width, defaults.width, '0')}
          ${numberInput('height', controls.height, defaults.height, '0')}
          ${numberInput('current', controls.current, defaults.current, '0')}
        </div>
        <p id="error" class="error" role="status"></p>
        <button type="reset">${controls.reset}</button>
      </form>
    </div>
    <section class="panel results" aria-labelledby="comparison">
      <h2 id="comparison">${sections.comparison}</h2>
      <div class="results-grid">
        <div class="result method">
          <h3>${model.forceMethod.title}</h3>
          <p class="equation">${model.forceMethod.forceEquation} · ${model.forceMethod.forceMagnitude}</p>
          <p class="equation">${model.forceMethod.sideTorqueEquation} · ${model.forceMethod.torqueMagnitude}</p>
          <p class="equation">${model.forceMethod.torqueEquation}</p>
          <p id="force-torque"></p>
          <h4>${model.forceMethod.hingeTitle}</h4>
          <p>${model.forceMethod.hingeExplanation}</p>
          <p class="equation">${model.forceMethod.hingeEquation}</p>
          <p id="hinge-substitution"></p>
        </div>
        <div class="result method">
          <h3>${model.areaMethod.title}</h3>
          <p class="equation">${model.areaMethod.equation}</p>
          <p class="equation">${model.areaMethod.magnitudeEquation}</p>
          <p id="area-substitution"></p>
          <p id="area-torque"></p>
        </div>
      </div>
      <p class="details" id="field-angle"></p>
      <p class="details">${model.forceMethod.angleExplanation}</p>
      <table>
        <caption>${sections.results}</caption>
        <thead><tr><th scope="col">${labels.side}</th><th scope="col">${labels.force}</th><th scope="col">${labels.sideTorqueColumn}</th></tr></thead>
        <tbody>
          ${labels.sides.map((label, index) => `<tr><th scope="row">${label} (${index % 2 === 0 ? 'L' : 'd'})</th>
            <td><p id="force-calc-${index}"></p><p class="component-values" id="force-${index}"></p></td>
            <td><p id="torque-calc-${index}"></p><p class="component-values" id="torque-${index}"></p></td></tr>`).join('')}
        </tbody>
      </table>
      <p class="details" id="net-force"></p>
    </section>
    <details class="panel lesson">
      <summary>${sections.investigations}</summary>
      <p>${model.assumptions}</p><p>${model.orientation}</p>
      <h3>${model.forceMethod.title}</h3>
      <p><strong>${model.forceMethod.forceEquation}</strong> · ${model.forceMethod.forceExplanation}</p>
      <p><strong>${model.forceMethod.torqueEquation}</strong> · ${model.forceMethod.torqueExplanation}</p>
      <h3>${model.areaMethod.title}</h3>
      <p><strong>${model.areaMethod.equation}</strong> · ${model.areaMethod.explanation}</p>
      <p><strong>${model.areaMethod.magnitudeEquation}</strong> · ${model.areaMethod.magnitudeExplanation}</p>
      <p>${model.comparison}</p>
      <ol>${content.investigations.map(question => `<li>${question}</li>`).join('')}</ol>
    </details>`;

  const form = app.querySelector('form');
  const canvas = app.querySelector('.view-3d');
  const sideCanvas = app.querySelector('.view-xz');
  const angleInput = form.elements.namedItem('angle');
  const viewToggle = app.querySelector('.view-toggle');
  const forceLabelToggle = app.querySelector('#show-force-labels');
  const ctx = canvas.getContext('2d');
  const sideCtx = sideCanvas.getContext('2d');
  const setText = (id, value) => { document.getElementById(id).textContent = value; };
  const read = name => form.elements.namedItem(name).valueAsNumber;
  const readVector = name => [read(name + 0), read(name + 1), read(name + 2)];
  const camera = { ...initialCamera };
  let scene;

  function update() {
    const rotationAxis = readVector('axis');
    const field = readVector('field');
    const width = read('width');
    const height = read('height');
    const current = read('current');
    const angle = read('angle');
    setText('angle-value', format(angle) + '°');
    const axisIsZero = rotationAxis.every(value => value === 0);
    const valid = form.checkValidity() && width >= height && height > 0 && !axisIsZero;
    const result = valid
      ? calculateLoop({ width, height, current, field, rotationAxis, rotationAngle: angle * degrees })
      : null;
    scene = result && { result, field, size: width, current };
    setText('error', result ? '' : axisIsZero ? messages.invalidRotationAxis : messages.invalidInput);
    for (const [id, torque] of [['force-torque', result?.torqueFromForces], ['area-torque', result?.torqueFromArea]]) {
      setText(id, torque ? 'τ = ' + vectorText(torque) + ' N·m · |τ| = ' + format(magnitude(torque)) + ' N·m' : '—');
    }
    const fieldAngle = result?.angleToField;
    setText('field-angle', fieldAngle == null
      ? (result ? messages.zeroFieldAngle : '—')
      : labels.angleToField + ' · ' + format(fieldAngle / degrees));
    updateCalculations(result, width, height, current, field);
    updateHingeCalculation(result, width, height, current, field, rotationAxis);
    draw();
    drawSide();
  }

  function updateHingeCalculation(result, length, shortSide, current, field, axis) {
    if (!result) {
      setText('hinge-substitution', '—');
      return;
    }
    if (axis[0] !== 0 || axis[2] !== 0 || field[0] !== 0 || field[1] !== 0) {
      setText('hinge-substitution', model.forceMethod.hingeConditions);
      return;
    }

    // Fria långsidans läge relativt gångjärnet och kraften på den sidan.
    const zLever = result.sides[2].midpoint[2] - result.sides[0].midpoint[2];
    const forceX = result.sides[2].force[0];
    const theta = Math.atan2(Math.abs(result.normal[2]), Math.abs(result.normal[0]));
    const force = current * length * Math.abs(field[2]);
    const lever = shortSide * Math.cos(theta);
    setText('hinge-substitution',
      'F = ' + format(force) + ' N · h = ' + format(shortSide) + ' m × cos(' + format(theta / degrees) + '°) = '
      + format(lever) + ' m · τᵧ = (' + format(zLever) + ' m) × (' + format(forceX) + ' N) = '
      + format(zLever * forceX) + ' N·m');
  }

  function updateCalculations(result, width, height, current, field) {
    const fieldLength = magnitude(field);
    const phi = result?.angleToField;
    const substitution = (factors, angle, value, unit) => {
      if (angle === null) return format(value) + ' ' + unit + ' · ' + labels.undefinedAngle;
      return factors.map(format).join(' × ') + ' × sin(' + format(angle / degrees) + '°) = ' + format(value) + ' ' + unit;
    };
    setText('area-substitution', result
      ? '|τ| = ' + substitution([current, width, height, fieldLength], phi, magnitude(result.torqueFromArea), 'N·m')
      : '—');
    setText('net-force', result ? labels.netForce + ' · ' + vectorText(result.netForce) + ' N' : '—');

    labels.sides.forEach((label, index) => {
      const side = result?.sides[index];
      const subscript = '₁₂₃₄'[index];
      const sideLength = index % 2 === 0 ? width : height;
      const force = side ? magnitude(side.force) : 0;
      const beta = side ? angleBetween(side.lengthVector, field) : null;
      const gamma = side && force > 1e-12 * current * sideLength * fieldLength
        ? angleBetween(side.midpoint, side.force) : null;
      setText('force-calc-' + index, side
        ? '|F' + subscript + '| = ' + substitution([current, sideLength, fieldLength], beta, force, 'N')
        : '—');
      setText('torque-calc-' + index, side
        ? '|τ' + subscript + '| = ' + substitution([magnitude(side.midpoint), force], gamma, magnitude(side.torque), 'N·m')
        : '—');
      setText('force-' + index, side ? vectorText(side.force) + ' N' : '');
      setText('torque-' + index, side ? vectorText(side.torque) + ' N·m' : '');
    });
  }

  function prepareCanvas(target, context) {
    const { width, height } = target.getBoundingClientRect();
    const pixelRatio = window.devicePixelRatio || 1;
    const pixelWidth = Math.round(width * pixelRatio);
    const pixelHeight = Math.round(height * pixelRatio);
    if (target.width !== pixelWidth || target.height !== pixelHeight) {
      target.width = pixelWidth;
      target.height = pixelHeight;
    }
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    context.clearRect(0, 0, width, height);
    return { width, height };
  }

  function drawLabels(ctx, width, height, labels, loopBounds) {
    const gap = 4;
    const fontSize = loopBounds ? 16 : 14;
    const lineHeight = fontSize + 4;
    const placed = [];
    ctx.save();
    ctx.font = '700 ' + fontSize + 'px system-ui';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';

    const ordered = [...labels].sort((a, b) => Boolean(b.outsideLoop) - Boolean(a.outsideLoop));
    for (const { text, x, y, color, outsideLoop, anchor } of ordered) {
      const textWidth = Math.ceil(ctx.measureText(text).width);
      if (width < textWidth + 2 * gap || height < lineHeight + 2 * gap) continue;
      const clampX = value => Math.max(gap, Math.min(width - textWidth - gap, value));
      const clampY = value => Math.max(gap, Math.min(height - lineHeight - gap, value));
      const distance = ([left, top]) => (left - x) ** 2 + (top - y) ** 2;
      const obstacles = outsideLoop ? [...placed, loopBounds] : placed;
      const fits = ([left, top]) => obstacles.every(box =>
        left + textWidth + gap <= box.left || left >= box.right + gap ||
        top + lineHeight + gap <= box.top || top >= box.bottom + gap
      );
      let position = [clampX(x), clampY(y)];
      if (!fits(position)) {
        let nearest = Infinity;
        position = null;
        for (let top = gap; top <= height - lineHeight - gap; top += 8) {
          for (let left = gap; left <= width - textWidth - gap; left += 8) {
            const candidate = [left, top];
            const offset = distance(candidate);
            if (offset >= nearest || !fits(candidate)) continue;
            nearest = offset;
            position = candidate;
          }
        }
      }
      if (!position) continue;

      const [left, top] = position;
      placed.push({ text, color, left, top, right: left + textWidth, bottom: top + lineHeight });
      const [anchorX, anchorY] = anchor ?? [x, y + lineHeight / 2];
      const labelX = Math.max(left, Math.min(left + textWidth, anchorX));
      const labelY = Math.max(top, Math.min(top + lineHeight, anchorY));
      if (Math.hypot(labelX - anchorX, labelY - anchorY) > 16) {
        ctx.strokeStyle = color;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(anchorX, anchorY);
        ctx.lineTo(labelX, labelY);
        ctx.stroke();
      }
    }

    for (const { text, color, left, top, right } of placed) {
      ctx.fillStyle = '#142433';
      ctx.fillRect(left - 1, top - 1, right - left + 2, lineHeight + 2);
      ctx.fillStyle = color;
      ctx.fillText(text, left, top);
    }
    ctx.restore();
  }

  function draw() {
    const { width, height } = prepareCanvas(canvas, ctx);
    if (!scene) return;
    const diagramLabels = [];

    const { result, field, size, current } = scene;
    const cosYaw = Math.cos(camera.yaw);
    const sinYaw = Math.sin(camera.yaw);
    const cosPitch = Math.cos(camera.pitch);
    const sinPitch = Math.sin(camera.pitch);
    // Kamerans höger- och uppvektorer har kryssprodukt riktad mot kameran.
    // Kameran kretsar kring z, som därmed förblir lodrät på skärmen.
    const projectDirection = ([x, y, z]) => {
      const horizontal = -x * sinYaw + y * cosYaw;
      const vertical = z * cosPitch - (x * cosYaw + y * sinYaw) * sinPitch;
      // Gör x-axeln vågrät i startvyn med en snedprojektion.
      return [horizontal, -(vertical + screenShear * horizontal)];
    };
    const torque = result.torqueFromArea;
    const torqueAnchor = [0, (torque[1] < 0 ? -0.92 : 1.08) * size, 0];
    const torqueLength = magnitude(torque);
    const torqueTip = torqueLength > 1e-12
      ? add(torqueAnchor, scale(torque, size * 0.78 / torqueLength))
      : torqueAnchor;
    let zoom = Math.min(width * 0.43, height * 0.34) / size;
    // Anpassa utsnittet när den längre pilen närmar sig panelens kanter.
    for (const point of [torqueAnchor, torqueTip]) {
      const [x, y] = projectDirection(point);
      if (x !== 0) zoom = Math.min(zoom, width * 0.45 / Math.abs(x));
      if (y !== 0) zoom = Math.min(zoom, height * 0.36 / Math.abs(y));
    }
    const project = point => {
      const [x, y] = projectDirection(point);
      return [width * 0.5 + zoom * x, height * 0.58 + zoom * y];
    };

    function path(points) {
      ctx.beginPath();
      points.map(project).forEach(([x, y], index) => {
        if (index === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
    }

    function arrow(start, end, color, label = '', lineWidth = 2.8) {
      screenArrow(project(start), project(end), color, label, lineWidth);
    }

    function screenArrow([startX, startY], [x, y], color, label, lineWidth = 2.8) {
      const length = Math.hypot(x - startX, y - startY);
      if (length < 2) return;
      const direction = Math.atan2(y - startY, x - startX);
      const head = Math.min(11, length * 0.45);
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.lineTo(x, y);
      ctx.strokeStyle = ctx.fillStyle = color;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (const offset of [-0.48, 0.48]) {
        ctx.lineTo(x - head * Math.cos(direction + offset), y - head * Math.sin(direction + offset));
      }
      ctx.fill();
      if (label) {
        const outsideLoop = color === colors.force;
        const onLeft = outsideLoop && x < width / 2;
        diagramLabels.push({
          text: label,
          x: x + (onLeft ? -24 : 9),
          y: y - (outsideLoop ? 9 : 18),
          color,
          outsideLoop,
          anchor: [x, y],
        });
      }
    }

    function directionArrow(vector, start, length, color, label) {
      const norm = magnitude(vector);
      if (norm > 1e-12) arrow(start, add(start, scale(vector, length / norm)), color, label);
    }

    const origin = [0, 0, 0];
    const axisStarts = [[-0.8, 0, 0], [0, -0.8, 0]];
    axisStarts.forEach((start, index) => {
      arrow(scale(start, size), scale(start, -size), '#c4d6e5', '+' + controls.axisComponents[index], 1.8);
    });
    path(result.corners);
    ctx.closePath();
    ctx.fillStyle = 'rgba(41, 72, 88, 0.28)';
    ctx.fill();
    ctx.strokeStyle = '#f2fbff';
    ctx.lineWidth = 3.5;
    ctx.stroke();

    // Lägg z-axeln ovanpå slingan så att dess lodräta riktning syns i yz-planet.
    ctx.setLineDash([4, 4]);
    arrow([0, 0, -size * 0.7], [0, 0, size * 0.92], '#c4d6e5', '+' + controls.axisComponents[2], 1.8);
    ctx.setLineDash([]);

    const forceScale = current * size * magnitude(field);
    result.sides.forEach(({ start, end, midpoint, force }, index) => {
      const along = add(scale(start, 0.68), scale(end, 0.32));
      const ahead = add(scale(start, 0.48), scale(end, 0.52));
      if (current > 0) arrow(along, ahead, '#e6f4f8', '', 3);
      if (forceScale > 0) {
        const label = forceLabelToggle.checked ? 'F' + '₁₂₃₄'[index] : '';
        arrow(midpoint, add(midpoint, scale(force, size * 0.57 / forceScale)), colors.force, label);
      }
    });
    const fieldLength = magnitude(field);
    if (fieldLength > 1e-12) {
      // Placera B i panelens övre del med samma projicerade riktning.
      const [originX, originY] = project(origin);
      const [tipX, tipY] = project(scale(field, size * 0.43 / fieldLength));
      const halfArrow = [(tipX - originX) / 2, (tipY - originY) / 2];
      const fieldCenter = [width * 0.22, height * 0.13];
      screenArrow(add(fieldCenter, scale(halfArrow, -1)), add(fieldCenter, halfArrow), colors.field, 'B');
    }
    directionArrow(result.normal, origin, size * 0.66, colors.area, 'A');
    if (torqueLength > 1e-12) arrow(torqueAnchor, torqueTip, colors.torque, 'τ');
    const projectedCorners = result.corners.map(project);
    const loopX = projectedCorners.map(([x]) => x);
    const loopY = projectedCorners.map(([, y]) => y);
    const loopBounds = { left: Math.min(...loopX), right: Math.max(...loopX), top: Math.min(...loopY), bottom: Math.max(...loopY) };
    drawLabels(ctx, width, height, diagramLabels, loopBounds);
  }

  function drawSide() {
    const { width, height } = prepareCanvas(sideCanvas, sideCtx);
    if (!scene) {
      setText('side-values', '—');
      setText('side-relation', '');
      setText('side-torque', '');
      return;
    }

    const { result, field, size, current } = scene;
    const { normal, angleToField: phi } = result;
    // Vinkeln mellan en linje och ett plan är komplementet till den
    // minsta vinkeln mellan linjen och planets normal.
    const theta = Math.atan2(Math.abs(normal[2]), Math.hypot(normal[0], normal[1]));
    const angleText = value => format(value / degrees) + '°';
    const fieldLength = magnitude(field);
    const normalInView = Math.abs(normal[1]) < 1e-10;
    const fieldInView = fieldLength > 0 && Math.abs(field[1]) < 1e-10 * fieldLength;
    const fieldAlongZ = fieldLength > 0 && Math.hypot(field[0], field[1]) < 1e-10 * fieldLength;
    const relation = phi > Math.PI / 2 + 1e-10 ? '+' : '−';
    setText('side-values', 'θ = ' + angleText(theta) + '; φ = ' + (phi === null ? '—' : angleText(phi)));
    const explanation = fieldAlongZ
      ? 'φ = 90° ' + relation + ' θ = 90° ' + relation + ' ' + angleText(theta) + ' = ' + angleText(phi)
      : phi === null ? labels.sideAngleUndefined : labels.sideGeneralRelation + ' = ' + angleText(phi);
    setText('side-relation', explanation);

    const ctx = sideCtx;
    const center = [width / 2, height / 2];
    const span = Math.min(width, height);
    const zoom = 0.41 * span / size;
    const project = ([x, , z]) => [center[0] + zoom * x, center[1] - zoom * z];
    const polar = (direction, length) => [
      center[0] + Math.cos(direction) * length,
      center[1] - Math.sin(direction) * length,
    ];
    const up = Math.PI / 2;
    const diagramLabels = [];

    function sideArrow(start, end, color, label) {
      const dx = end[0] - start[0];
      const dy = end[1] - start[1];
      const length = Math.hypot(dx, dy);
      if (length < 2) return;
      const direction = Math.atan2(-dy, dx);
      const head = Math.min(8, length * 0.65);
      ctx.strokeStyle = ctx.fillStyle = color;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(...start);
      ctx.lineTo(...end);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(...end);
      for (const offset of [-0.46, 0.46]) {
        ctx.lineTo(end[0] - head * Math.cos(direction + offset), end[1] + head * Math.sin(direction + offset));
      }
      ctx.fill();
      diagramLabels.push({ text: label, x: end[0] + 5, y: end[1] - 18, color });
    }

    function ray(direction, length, color, label) {
      sideArrow(center, polar(direction, length), color, label);
    }

    function angleArc(from, to, radius, color, label) {
      const delta = Math.atan2(Math.sin(to - from), Math.cos(to - from));
      ctx.strokeStyle = ctx.fillStyle = color;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(...center, radius, -from, -from - delta, delta > 0);
      ctx.stroke();
      const [x, y] = polar(from + delta / 2, radius + 10);
      diagramLabels.push({ text: label, x: x + 3, y: y - 8, color });
    }

    ctx.beginPath();
    result.corners.map(project).forEach(([x, y], index) => {
      if (index) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    });
    ctx.closePath();
    ctx.fillStyle = '#294858';
    ctx.fill();
    ctx.strokeStyle = '#e6f4f8';
    ctx.lineWidth = 3;
    ctx.stroke();

    ray(0, span * 0.4, '#afc3d3', '+x');
    ray(up, span * 0.43, '#afc3d3', '+z');
    const areaDirection = Math.atan2(normal[2], normal[0]);
    const fieldDirection = Math.atan2(field[2], field[0]);
    if (Math.hypot(normal[0], normal[2]) > 1e-10) ray(areaDirection, span * 0.29, colors.area, 'A');
    if (Math.hypot(field[0], field[2]) > 1e-10 * fieldLength) ray(fieldDirection, span * 0.36, colors.field, 'B');
    if (current > 0) {
      const [rightSide, leftSide] = [result.sides[1], result.sides[3]];
      const nearSide = leftSide.midpoint[1] <= rightSide.midpoint[1] ? leftSide : rightSide;
      const { start, end } = nearSide;
      const from = add(scale(start, 0.8), scale(end, 0.2));
      const to = add(scale(start, 0.28), scale(end, 0.72));
      sideArrow(project(from), project(to), '#ffffff', 'I');
    }
    if (normalInView) {
      const loopEdge = Math.atan2(Math.abs(normal[0]), normal[0] < 0 ? normal[2] : -normal[2]);
      angleArc(up, loopEdge, span * 0.12, colors.force, 'θ');
    }
    if (normalInView && fieldInView) angleArc(areaDirection, fieldDirection, span * 0.21, '#f5a8e8', 'φ');

    // Med +x åt höger och +z uppåt ser vi slingan från −y.
    // Ett positivt vridmoment kring y visas därför medurs.
    const torqueY = result.torqueFromForces[1];
    const torqueTolerance = 1e-12 * current * magnitude(result.areaVector) * fieldLength;
    const direction = Math.abs(torqueY) <= torqueTolerance ? 0 : Math.sign(torqueY);
    const radius = span * 0.32;
    ctx.fillStyle = colors.torque;
    if (direction === 0) {
      diagramLabels.push({ text: labels.sideTorqueZero, x: center[0] - 16, y: center[1] + radius + 4, color: colors.torque });
      setText('side-torque', labels.sideTorqueZero);
      drawLabels(ctx, width, height, diagramLabels);
      return;
    }

    setText('side-torque', labels.sideTorque + ': ' + (direction > 0 ? labels.clockwise : labels.counterclockwise));
    const start = up - direction * 0.58;
    const end = up + direction * 0.58;
    ctx.strokeStyle = ctx.fillStyle = colors.torque;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(...center, radius, start, end, direction < 0);
    ctx.stroke();
    const [tipX, tipY] = polar(-end, radius);
    const heading = end + direction * up;
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    for (const offset of [-0.48, 0.48]) {
      ctx.lineTo(tipX - 8 * Math.cos(heading + offset), tipY - 8 * Math.sin(heading + offset));
    }
    ctx.fill();
    diagramLabels.push({ text: labels.sideTorque, x: center[0] - 4, y: center[1] + radius + 4, color: colors.torque });
    drawLabels(ctx, width, height, diagramLabels);
  }

  function orbit(dx, dy) {
    camera.yaw += dx;
    camera.pitch = Math.max(-1.5, Math.min(1.5, camera.pitch + dy));
    draw();
  }

  function rotateLoop(angle) {
    const wrapped = ((Math.round(angle) % 360) + 360) % 360;
    angleInput.value = String(wrapped);
    update();
  }

  let cameraMode = false;
  let drag;

  function setCameraMode(enabled) {
    cameraMode = enabled;
    viewToggle.setAttribute('aria-pressed', String(enabled));
    setText('scene-help', enabled ? labels.cameraHelp : labels.rotationHelp);
  }

  viewToggle.addEventListener('click', () => setCameraMode(!cameraMode));

  function bindViewControls(view) {
    view.addEventListener('pointerdown', event => {
      if (drag || event.button !== 0) return;
      drag = {
        view,
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        angle: angleInput.valueAsNumber,
        orbitCamera: view === canvas && cameraMode,
        degreesPerPixel: 360 / Math.max(1, view.clientWidth),
      };
      view.setPointerCapture(event.pointerId);
    });
    view.addEventListener('pointermove', event => {
      if (drag?.view !== view || event.pointerId !== drag.id) return;
      if (!drag.orbitCamera) {
        rotateLoop(drag.angle + (event.clientX - drag.x) * drag.degreesPerPixel);
        return;
      }
      orbit((event.clientX - drag.x) * 0.01, (event.clientY - drag.y) * 0.01);
      drag.x = event.clientX;
      drag.y = event.clientY;
    });
    view.addEventListener('lostpointercapture', event => {
      if (drag?.view === view && event.pointerId === drag.id) drag = null;
    });
    view.addEventListener('keydown', event => {
      if (view === sideCanvas || !cameraMode) {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
        event.preventDefault();
        rotateLoop(angleInput.valueAsNumber + (event.key === 'ArrowLeft' ? -1 : 1));
        return;
      }
      const directions = { ArrowLeft: [-0.08, 0], ArrowRight: [0.08, 0], ArrowUp: [0, -0.08], ArrowDown: [0, 0.08] };
      const delta = directions[event.key];
      if (!delta) return;
      event.preventDefault();
      orbit(...delta);
    });
  }
  bindViewControls(canvas);
  bindViewControls(sideCanvas);
  forceLabelToggle.addEventListener('change', draw);

  form.addEventListener('input', update);
  form.addEventListener('submit', event => event.preventDefault());
  form.addEventListener('reset', () => {
    drag = null;
    forceLabelToggle.checked = forceLabelToggle.defaultChecked;
    setCameraMode(false);
    Object.assign(camera, initialCamera);
    requestAnimationFrame(update);
  });
  new ResizeObserver(draw).observe(canvas);
  new ResizeObserver(drawSide).observe(sideCanvas);
  update();
}

start().catch(error => {
  console.error(error);
  const status = document.createElement('p');
  status.textContent = 'Illustrationen kunde inte laddas. Öppna sidan via en webbserver.';
  app.replaceChildren(status);
});
