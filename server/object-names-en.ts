/** English names of the library objects, by symbol id without `_SHAPE`; the Dutch ones are in objects.ts and pipeline/symbols.ts. */
export const NAMES_EN: Record<string, string> = {
  // tanks and vessels
  VESSEL_WITH_DISHED_HEADS: "Tank or vessel with dished heads", STUDIO_AGITATED_VESSEL: "Agitated vessel", STUDIO_ASEPTIC_TANK: "Aseptic tank", STUDIO_MEDIA_PREPARATION: "Media preparation tank",
  STUDIO_REACTOR_GENERIC: "Reactor", STUDIO_PLUG_FLOW_REACTOR: "Plug flow reactor", STUDIO_AIRLIFT_BIOREACTOR: "Airlift bioreactor", STUDIO_PERFUSION_BIOREACTOR: "Perfusion bioreactor",
  STUDIO_CRYSTALLIZER: "Crystallizer", STUDIO_PRECIPITATOR: "Precipitation vessel", STUDIO_FLOCCULATOR: "Flocculator", PID_SILO: "Silo or hopper", PID_SUMP: "Sump or open tank",
  // pumps and compressors
  CENTRIFUGAL_PUMP: "Centrifugal pump", RECIPROCATING_PUMP: "Reciprocating pump", ROTARY_DISPLACEMENT_PUMP: "Rotary displacement pump", STUDIO_ROTARY_LOBE_PUMP: "Rotary lobe pump",
  STUDIO_POSITIVE_DISPLACEMENT_PUMP: "Positive displacement pump", STUDIO_PUMP_GENERIC: "Pump, general", STUDIO_COMPRESSOR: "Compressor", PID_MOTOR: "Motor", PID_FAN: "Fan", PID_BLOWER: "Blower",
  // heating and cooling
  PLATE_TYPE_HEAT_EXCHANGER: "Plate heat exchanger", FLOATING_HEAD_TUBE_BUNDLE_HEAT_EXCHANGER: "Shell and tube heat exchanger, floating head", STUDIO_TUBULAR_HEAT_EXCHANGER: "Double-pipe heat exchanger",
  STUDIO_SHELL_AND_TUBE_HEAT_EXCHANGER: "Shell and tube heat exchanger, straight tubes", STUDIO_HEAT_EXCHANGER: "Heat exchanger, general", STUDIO_HEATER: "Heater", STUDIO_COOLER: "Cooler", STUDIO_VACUUM_COOLER: "Vacuum cooler",
  STUDIO_CONDENSER: "Condenser", STUDIO_PASTEURISER: "Pasteurizer", STUDIO_STERILISER: "Sterilizer (UHT)", STUDIO_RETORT: "Retort", STUDIO_BLANCHER: "Blancher", STUDIO_OVEN: "Oven", STUDIO_FRYER: "Fryer", PID_BOILER: "Steam boiler",
  // evaporating and drying
  STUDIO_EVAPORATOR: "Falling film evaporator", STUDIO_MULTI_EFFECT_EVAPORATOR: "Multi-effect evaporator", STUDIO_SPRAY_DRYER: "Spray dryer", STUDIO_FLUID_BED_DRYER: "Fluid bed dryer", STUDIO_BELT_DRYER: "Belt dryer",
  STUDIO_TRAY_DRYER: "Tray dryer", STUDIO_FREEZE_DRYER: "Freeze dryer",
  // separating and filtering
  CENTRIFUGE: "Centrifuge, solid bowl", STUDIO_CENTRIFUGE: "Centrifuge, general", STUDIO_DISC_STACK_CENTRIFUGE: "Disc stack centrifuge", STUDIO_DECANTER_CENTRIFUGE: "Decanter centrifuge", FILTER: "Liquid filter, general",
  STUDIO_DEPTH_FILTER: "Depth filter", STUDIO_MEMBRANE_MODULE: "Membrane module", STUDIO_ROTARY_VACUUM_DRUM_FILTER: "Rotary vacuum drum filter", STUDIO_PRESS: "Press", PNEUMATIC_PRESS: "Pneumatic press",
  STUDIO_DISTILLATION_COLUMN: "Distillation column", STUDIO_CHROMATOGRAPHY_COLUMN: "Chromatography column", STUDIO_LIQUID_LIQUID_EXTRACTOR: "Liquid-liquid extractor", STUDIO_ACTIVATED_CARBON_ADSORBER: "Activated carbon filter",
  PID_CYCLONE: "Cyclone", PID_SIEVE: "Sieve",
  // mixing and size reduction
  AGITATOR: "Agitator", ROTARY_MIXER: "Rotary mixer", STUDIO_MIXER: "Mixer", STUDIO_HIGH_SHEAR_MIXER: "High shear mixer", STUDIO_HOMOGENIZER: "Homogenizer", ROLLER_MILL: "Roller mill",
  STUDIO_GRINDER: "Grinder, general", STUDIO_EXTRUDER: "Extruder", STUDIO_CELL_DISRUPTION: "Cell disruptor",
  // filling, transport and cleaning
  PACKAGING_MACHINE: "Packaging machine", STUDIO_ASEPTIC_FILLER: "Aseptic filler", BELT_CONVEYOR: "Belt conveyor", STUDIO_WASHER: "Product washer", STUDIO_CIP_PACKAGE: "CIP unit", STUDIO_CIP_SPRAY_BALL: "CIP spray ball",
  PID_CONTAINER: "Container", PID_TANK_TRUCK: "Tank truck", PID_BIG_BAG: "Big bag", PID_BOTTLE: "Bottle or can", PID_WEIGHER: "Weigher or feeder",
  // valves
  BALL_VALVE: "Ball valve", STUDIO_BALL_VALVE: "Ball valve, variant", BUTTERFLY_VALVE: "Butterfly valve", STUDIO_BUTTERFLY_VALVE: "Butterfly valve, variant", GLOBE_VALVE: "Globe valve", STUDIO_GATE_VALVE: "Gate valve",
  SWING_CHECK_VALVE: "Swing check valve", STUDIO_CHECK_VALVE: "Check valve", ANGLE_SAFETY_VALVE_SPRING_LOADED: "Safety valve, spring loaded", STUDIO_MIXPROOF_VALVE: "Double seat valve, simplified", PID_GENERIC_VALVE: "Valve, general",
  PID_OPERATED_VALVE: "Actuated valve, body unknown", PID_MANUAL_VALVE: "Manual valve", PID_DIAPHRAGM_VALVE: "Diaphragm valve", PID_THREE_WAY_VALVE: "Three-way valve", PID_NEEDLE_VALVE: "Needle valve", PID_SAMPLE_VALVE: "Sample valve", PID_PRESSURE_REGULATOR: "Pressure regulator",
  PID_ROTARY_VALVE: "Rotary valve (airlock)", PID_DAMPER: "Damper", PID_AIR_RELEASE_VALVE: "Air release valve", PID_SAFETY_VALVE: "Safety valve, straight",
  PID_SEAT_VALVE: "Single seat valve, shut-off", PID_SEAT_VALVE_CHANGEOVER: "Single seat valve, change-over", PID_SEAT_VALVE_TANK: "Single seat valve, tank outlet",
  PID_DOUBLE_SEAT_VALVE: "Double seat valve (mixproof)", PID_DOUBLE_SEAT_VALVE_CROSS: "Double seat valve, crossing pipes", PID_DOUBLE_SEAT_VALVE_TANK: "Double seat valve, tank outlet", PID_ANGLE_SEAT_VALVE: "Angle seat valve",
  // piping components
  REDUCER_GENERAL: "Reducer", STUDIO_PIPE_REDUCER: "Reducer, variant", T_TYPE_CONNECTION: "Tee", STUDIO_PIPE_BRANCH: "Branch", BLIND_COVER: "Blind flange", STUDIO_BLIND_FLANGE: "Blind flange, variant",
  NOZZLE: "Nozzle", MANHOLE: "Manhole", PIPING_INSULATED: "Insulation", SLOPE: "Slope", DIRECTION_OF_FLOW_SHAPE_FOR_PRIMARY_SEGMENT: "Flow direction, primary pipe", DIRECTION_OF_FLOW_SHAPE_FOR_SECONDARY_SEGMENT: "Flow direction, secondary pipe",
  ARROW_FOR_INLET_OF_ESSENTIAL_SUBSTANCES: "Reference from other drawing", ARROW_FOR_OUTLET_OF_ESSENTIAL_SUBSTANCES: "Reference to other drawing", STUDIO_OFF_PAGE_CONNECTOR: "Off-page connector, variant", PID_GENERIC_INLINE: "Piping component, general",
  PID_DRAIN_FUNNEL: "Drain funnel", PID_HOSE: "Hose", PID_HOSE_CONNECTION: "Hose coupling", PID_STEAM_TRAP: "Steam trap", PID_SIGHT_GLASS: "Sight glass", PID_COMPENSATOR: "Expansion joint", PID_ORIFICE: "Restriction orifice",
  PID_STRAINER: "Strainer (Y type)", PID_FLANGE_PAIR: "Flanged connection", PID_CLAMP: "Clamp connection (tri-clamp)", PID_SPOOL: "Spool piece", PID_SPRAY_NOZZLE: "Spray nozzle", PID_VENT: "Vent (gooseneck)",
  PID_SILENCER: "Silencer", PID_DIAPHRAGM_SEAL: "Diaphragm seal",
  // measurement and control
  MAGNETIC_FLOW_METER: "Magnetic flow meter", CORIOLIS_FLOW_METER: "Coriolis flow meter", ISA_BUBBLE_FIELD: "Field instrument", ISA_BUBBLE_CENTRAL: "Control room instrument", ISA_BUBBLE_AUXILIARY: "Local panel instrument",
  INSTRUMENTATION_BUBBLE_SHAPE_FIELD: "Field instrument, DEXPI shape", INSTRUMENTATION_BUBBLE_SHAPE_CENTRAL: "Control room instrument, DEXPI shape", CONTROLLED_ACTUATOR: "Actuator, general", ISA_DIAPHRAGM_ACTUATOR: "Diaphragm actuator",
  PID_ACTUATOR_MOTOR: "Motor actuator", PID_ACTUATOR_SOLENOID: "Solenoid actuator", PID_ACTUATOR_CYLINDER: "Cylinder actuator", PID_ACTUATOR_CYLINDER_SPRING: "Cylinder actuator with spring return",
  PID_POSITIONER: "Valve positioner", PID_LIMIT_SWITCHES: "Limit switches (open and closed)",
  PID_ROTAMETER: "Variable area flow meter", PID_PANEL: "Control cabinet or panel",
  GENERIC_EQUIPMENT: "Equipment, general",
};
