const add = ([ax, ay, az], [bx, by, bz]) => [ax + bx, ay + by, az + bz];
const scale = ([x, y, z], factor) => [x * factor, y * factor, z * factor];
const dot = ([ax, ay, az], [bx, by, bz]) => ax * bx + ay * by + az * bz;
const cross = ([ax, ay, az], [bx, by, bz]) => [
  ay * bz - az * by,
  az * bx - ax * bz,
  ax * by - ay * bx,
];

function unitVector(vector) {
  const maxComponent = Math.max(...vector.map(Math.abs));
  const scaled = vector.map(component => component / maxComponent);
  return scale(scaled, 1 / Math.hypot(...scaled));
}

function rotate(vector, axis, angle) {
  // Rodrigues rotationsformel. Vinkeln anges i radianer enligt högerhandsregeln.
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return add(
    add(scale(vector, cos), scale(cross(axis, vector), sin)),
    scale(axis, dot(axis, vector) * (1 - cos)),
  );
}

function isVector(value) {
  return Array.isArray(value) && value.length === 3
    && [0, 1, 2].every(index => Number.isFinite(value[index]));
}

/**
 * Beräknar krafterna och vridmomentet på en stel rektangulär slinga med ett varv
 * och konstant ström i ett homogent magnetfält i vakuum.
 *
 * width och height anges i m, current i A, field i T och rotationAngle i rad.
 * rotationAxis anger riktningen på en axel genom slingans centrum.
 * Vid noll rotation ligger slingan i yz-planet med bredd längs y, höjd längs z
 * och areavektorn längs +x. Strömmen går moturs sedd från +x.
 * current är strömmens belopp. Resultatets krafter anges i N och moment i N·m.
 */
export function calculateLoop({ width, height, current, field, rotationAxis, rotationAngle }) {
  if (![width, height].every(value => Number.isFinite(value) && value > 0)) {
    throw new RangeError("width, height");
  }
  if (!Number.isFinite(current) || current < 0) {
    throw new RangeError("current");
  }
  if (!isVector(field)) {
    throw new RangeError("field");
  }
  if (!isVector(rotationAxis) || !rotationAxis.some(component => component !== 0)) {
    throw new RangeError("rotationAxis");
  }
  if (!Number.isFinite(rotationAngle)) {
    throw new RangeError("rotationAngle");
  }

  const axis = unitVector(rotationAxis);
  const halfWidth = width / 2;
  const halfHeight = height / 2;
  const corners = [
    [0, -halfWidth, -halfHeight],
    [0, halfWidth, -halfHeight],
    [0, halfWidth, halfHeight],
    [0, -halfWidth, halfHeight],
  ].map(corner => rotate(corner, axis, rotationAngle));

  const sides = corners.map((start, index) => {
    const end = corners[(index + 1) % corners.length];
    const lengthVector = add(end, scale(start, -1));
    const midpoint = add(scale(start, 0.5), scale(end, 0.5));

    // I(L × B) gäller för en rak sida i det homogena fältet.
    // Kraften är jämnt fördelad längs sidan och kan räknas vid mittpunkten.
    const force = scale(cross(lengthVector, field), current);
    const torque = cross(midpoint, force);
    return { start, end, lengthVector, midpoint, force, torque };
  });

  const normal = rotate([1, 0, 0], axis, rotationAngle);
  const areaVector = scale(normal, width * height); // m²
  const netForce = sides.reduce((sum, side) => add(sum, side.force), [0, 0, 0]);
  const torqueFromForces = sides.reduce((sum, side) => add(sum, side.torque), [0, 0, 0]);
  const torqueFromArea = scale(cross(areaVector, field), current);

  // Vinkeln mot ett nollfält är odefinierad. Annars returneras [0, π] i radianer.
  let angleToField = null;
  if (field.some(component => component !== 0)) {
    const fieldDirection = unitVector(field);
    angleToField = Math.atan2(Math.hypot(...cross(normal, fieldDirection)), dot(normal, fieldDirection));
  }

  return { corners, sides, normal, areaVector, netForce, torqueFromForces, torqueFromArea, angleToField };
}
