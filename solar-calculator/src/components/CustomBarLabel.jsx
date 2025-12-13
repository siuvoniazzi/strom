export const CustomBarLabel = ({ x, y, width, height, customValue, value }) => {
    const finalValue = customValue !== undefined ? customValue : value;
    if (!finalValue || finalValue < 10) return null;

    return (
        <text
            x={x + width / 2}
            y={y + height / 2}
            fill="#374151"
            textAnchor="middle"
            dy={4}
            fontSize={14}
            fontWeight={600}
        >
            {finalValue.toFixed(1)} kWh
        </text>
    );
};
