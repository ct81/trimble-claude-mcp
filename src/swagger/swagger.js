import { definitions, getDefinitions } from '../mcp/tools.js';

// The published SketchUp MCP server advertises these tools even when the
// desktop SketchUp process is not currently reachable. Keep Swagger useful on
// Render by using this catalog until live definitions are available.
const sketchupFallbackDefinitions = [
  {
    name: 'sketchup_status',
    description: 'Check whether SketchUp is open and reachable.',
    inputSchema: { type: 'object', properties: {} }
  },
  {
    name: 'sketchup_get_selection',
    description: 'List the entities currently selected in SketchUp.',
    inputSchema: { type: 'object', properties: {} }
  },
  {
    name: 'sketchup_get_groups',
    description: 'List groups in the active SketchUp model, including nested groups by default.',
    inputSchema: {
      type: 'object',
      properties: {
        include_nested: { type: 'boolean', default: true },
        limit: { type: 'integer', minimum: 1, maximum: 5000, default: 500 }
      }
    }
  },
  {
    name: 'sketchup_get_components',
    description: 'List component instances in the active SketchUp model, including nested instances by default.',
    inputSchema: {
      type: 'object',
      properties: {
        include_nested: { type: 'boolean', default: true },
        limit: { type: 'integer', minimum: 1, maximum: 5000, default: 500 }
      }
    }
  },
  {
    name: 'sketchup_get_attributes',
    description: 'Read the attribute dictionaries for a SketchUp entity by entity ID.',
    inputSchema: {
      type: 'object',
      properties: { entity_id: { type: 'string' } },
      required: ['entity_id']
    }
  },
  {
    name: 'sketchup_calculate_geometry',
    description: 'Calculate bounds, face area, edge length, and solid volume for a SketchUp entity.',
    inputSchema: {
      type: 'object',
      properties: { entity_id: { type: 'string' } },
      required: ['entity_id']
    }
  },
  {
    name: 'sketchup_validate_geometry',
    description: 'Check a SketchUp entity and its nested geometry for invalid entities and degenerate faces or edges.',
    inputSchema: {
      type: 'object',
      properties: { entity_id: { type: 'string' } },
      required: ['entity_id']
    }
  },
  {
    name: 'sketchup_get_objects',
    description: 'List SketchUp model entities with optional type filtering and nested traversal.',
    inputSchema: {
      type: 'object',
      properties: {
        types: {
          type: 'array',
          items: { type: 'string' },
          description: 'Optional entity types such as group, component_instance, face, or edge.'
        },
        include_nested: { type: 'boolean', default: true },
        limit: { type: 'integer', minimum: 1, maximum: 5000, default: 500 }
      }
    }
  },
  {
    name: 'sketchup_validate_model',
    description: 'Validate the active SketchUp model for invalid entities, degenerate geometry, and non-solid groups or components.',
    inputSchema: { type: 'object', properties: {} }
  },
  {
    name: 'sketchup_export_model',
    description: 'Export the active SketchUp model to a host filesystem path as SKP or a supported interchange format.',
    inputSchema: {
      type: 'object',
      properties: {
        file_path: { type: 'string', minLength: 1 },
        format: {
          type: 'string',
          enum: ['skp', 'dae', '3ds', 'dwg', 'dxf', 'ifc', 'obj', 'stl'],
          default: 'skp'
        }
      },
      required: ['file_path']
    }
  },
  {
    name: 'sketchup_capture_view',
    description: 'Render the SketchUp viewport and return it as an image.',
    inputSchema: {
      type: 'object',
      properties: {
        view: {
          type: 'string',
          enum: [
            'current',
            'iso',
            'top',
            'bottom',
            'front',
            'back',
            'left',
            'right'
          ]
        },
        zoom: {
          type: 'string',
          enum: ['none', 'extents', 'selection']
        },
        style: {
          type: 'string',
          enum: [
            'current',
            'shaded',
            'textured',
            'wireframe',
            'hidden_line',
            'xray'
          ]
        },
        width: {
          type: 'integer',
          minimum: 256,
          maximum: 2000
        },
        height: {
          type: 'integer',
          minimum: 256,
          maximum: 2000
        },
        format: {
          type: 'string',
          enum: ['png', 'jpg']
        },
        keep_camera: {
          type: 'boolean'
        }
      }
    }
  },
  {
    name: 'sketchup_create_component',
    description: 'Create a primitive solid in the active SketchUp model.',
    inputSchema: {
      type: 'object',
      properties: {
        type: {
          type: 'string',
          enum: ['cube', 'cylinder', 'sphere', 'cone'],
          default: 'cube'
        },
        position: {
          type: 'array',
          items: { type: 'number' },
          minItems: 3,
          maxItems: 3
        },
        dimensions: {
          type: 'array',
          items: { type: 'number' },
          minItems: 3,
          maxItems: 3
        }
      }
    }
  },
  {
    name: 'sketchup_delete_component',
    description: 'Delete an entity from the active SketchUp model.',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string' }
      },
      required: ['id']
    }
  },
  {
    name: 'sketchup_transform_component',
    description: 'Move, rotate, or scale an existing SketchUp entity.',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        position: {
          type: 'array',
          items: { type: 'number' },
          minItems: 3,
          maxItems: 3
        },
        rotation: {
          type: 'array',
          items: { type: 'number' },
          minItems: 3,
          maxItems: 3
        },
        scale: {
          type: 'array',
          items: { type: 'number' },
          minItems: 3,
          maxItems: 3
        }
      },
      required: ['id']
    }
  },
  {
    name: 'sketchup_set_material',
    description: 'Apply a material or colour to an entity.',
    inputSchema: {
      type: 'object',
      properties: {
        entity_id: { type: 'string' },
        material: { type: 'string' },
        color: { type: 'string' }
      },
      required: ['entity_id']
    }
  },
  {
    name: 'sketchup_export_scene',
    description: 'Export the active SketchUp model to a file.',
    inputSchema: {
      type: 'object',
      properties: {
        format: {
          type: 'string',
          enum: ['skp', 'obj', 'dae', 'stl', 'png', 'jpg'],
          default: 'skp'
        },
        width: {
          type: 'integer',
          minimum: 1
        },
        height: {
          type: 'integer',
          minimum: 1
        }
      },
      required: ['format']
    }
  },
  {
    name: 'sketchup_boolean_operation',
    description: 'Combine or cut two solid entities.',
    inputSchema: {
      type: 'object',
      properties: {
        operation: {
          type: 'string',
          enum: ['union', 'difference', 'intersection']
        },
        target_id: { type: 'string' },
        tool_id: { type: 'string' },
        delete_originals: {
          type: 'boolean',
          default: false
        }
      },
      required: ['operation', 'target_id', 'tool_id']
    }
  },
  {
    name: 'sketchup_chamfer_edges',
    description: 'Cut a flat bevel on the edges of a solid.',
    inputSchema: {
      type: 'object',
      properties: {
        entity_id: { type: 'string' },
        distance: {
          type: 'number',
          exclusiveMinimum: 0,
          default: 0.5
        },
        edge_indices: {
          type: 'array',
          items: {
            type: 'integer',
            minimum: 0
          }
        },
        delete_original: {
          type: 'boolean',
          default: false
        }
      },
      required: ['entity_id']
    }
  },
  {
    name: 'sketchup_fillet_edges',
    description: 'Round the edges of a solid.',
    inputSchema: {
      type: 'object',
      properties: {
        entity_id: { type: 'string' },
        radius: {
          type: 'number',
          exclusiveMinimum: 0,
          default: 0.5
        },
        edge_indices: {
          type: 'array',
          items: {
            type: 'integer',
            minimum: 0
          }
        },
        segments: {
          type: 'integer',
          minimum: 1,
          default: 4
        },
        delete_original: {
          type: 'boolean',
          default: false
        }
      },
      required: ['entity_id']
    }
  },
  {
    name: 'sketchup_create_mortise_tenon',
    description: 'Cut a mortise-and-tenon joint between two boards.',
    inputSchema: {
      type: 'object',
      properties: {
        mortise_id: { type: 'string' },
        tenon_id: { type: 'string' },
        width: {
          type: 'number',
          exclusiveMinimum: 0,
          default: 1
        },
        height: {
          type: 'number',
          exclusiveMinimum: 0,
          default: 1
        },
        depth: {
          type: 'number',
          exclusiveMinimum: 0,
          default: 1
        },
        offset_x: {
          type: 'number',
          default: 0
        },
        offset_y: {
          type: 'number',
          default: 0
        },
        offset_z: {
          type: 'number',
          default: 0
        }
      },
      required: ['mortise_id', 'tenon_id']
    }
  },
  {
    name: 'sketchup_create_dovetail',
    description: 'Cut a dovetail joint between two boards.',
    inputSchema: {
      type: 'object',
      properties: {
        tail_id: { type: 'string' },
        pin_id: { type: 'string' },
        width: {
          type: 'number',
          exclusiveMinimum: 0,
          default: 1
        },
        height: {
          type: 'number',
          exclusiveMinimum: 0,
          default: 2
        },
        depth: {
          type: 'number',
          exclusiveMinimum: 0,
          default: 1
        },
        angle: {
          type: 'number',
          minimum: 1,
          maximum: 45,
          default: 15
        },
        num_tails: {
          type: 'integer',
          minimum: 1,
          default: 3
        },
        offset_x: {
          type: 'number',
          default: 0
        },
        offset_y: {
          type: 'number',
          default: 0
        },
        offset_z: {
          type: 'number',
          default: 0
        }
      },
      required: ['tail_id', 'pin_id']
    }
  },
  {
    name: 'sketchup_create_finger_joint',
    description: 'Cut a finger joint between two boards.',
    inputSchema: {
      type: 'object',
      properties: {
        board1_id: { type: 'string' },
        board2_id: { type: 'string' },
        width: {
          type: 'number',
          exclusiveMinimum: 0,
          default: 1
        },
        height: {
          type: 'number',
          exclusiveMinimum: 0,
          default: 2
        },
        depth: {
          type: 'number',
          exclusiveMinimum: 0,
          default: 1
        },
        num_fingers: {
          type: 'integer',
          minimum: 1,
          default: 5
        },
        offset_x: {
          type: 'number',
          default: 0
        },
        offset_y: {
          type: 'number',
          default: 0
        },
        offset_z: {
          type: 'number',
          default: 0
        }
      },
      required: ['board1_id', 'board2_id']
    }
  },
  {
    name: 'sketchup_eval_ruby',
    description:
      'Execute Ruby code inside the SketchUp process. Use only for trusted administrative testing.',
    inputSchema: {
      type: 'object',
      properties: {
        code: {
          type: 'string',
          minLength: 1
        }
      },
      required: ['code']
    }
  }
];


// ==========================================
// TEKLA FALLBACK DEFINITIONS
// ==========================================

const teklaFallbackDefinitions = [
  {
    name: 'tekla_get_status',
    description:
      'Check whether the local Tekla Structures bridge is running and whether Tekla Structures is connected.',
    inputSchema: {
      type: 'object',
      properties: {}
    }
  },
  {
    name: 'tekla_get_model',
    description:
      'Get information about the currently connected Tekla Structures model.',
    inputSchema: {
      type: 'object',
      properties: {}
    }
  },
  {
    name: 'tekla_get_parts',
    description:
      'Get parts from the connected Tekla Structures model.',
    inputSchema: {
      type: 'object',
      properties: {
        filter: {
          type: 'object',
          description: 'Optional Tekla part filter.'
        },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 10000,
          default: 100
        }
      }
    }
  },
  {
    name: 'tekla_get_object',
    description:
      'Get a Tekla Structures model object by identifier.',
    inputSchema: {
      type: 'object',
      properties: {
        id: {
          type: 'string',
          description: 'Tekla model object identifier.'
        }
      },
      required: ['id']
    }
  },
  {
    name: 'tekla_get_selection',
    description:
      'Get the objects currently selected in Tekla Structures.',
    inputSchema: {
      type: 'object',
      properties: {}
    }
  },
  {
    name: 'tekla_get_assemblies',
    description:
      'Get assemblies from the connected Tekla Structures model.',
    inputSchema: {
      type: 'object',
      properties: {
        filter: {
          type: 'object',
          description: 'Optional Tekla assembly filter.'
        },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 10000,
          default: 100
        }
      }
    }
  },
  {
    name: 'tekla_get_assembly',
    description:
      'Get a Tekla Structures assembly by identifier.',
    inputSchema: {
      type: 'object',
      properties: {
        id: {
          type: 'string',
          description: 'Tekla assembly identifier.'
        }
      },
      required: ['id']
    }
  },
  {
    name: 'tekla_get_bolts',
    description:
      'Get bolt groups and bolt information from Tekla Structures.',
    inputSchema: {
      type: 'object',
      properties: {
        filter: {
          type: 'object',
          description: 'Optional bolt filter.'
        },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 10000,
          default: 100
        }
      }
    }
  },
  {
    name: 'tekla_get_welds',
    description:
      'Get weld information from Tekla Structures.',
    inputSchema: {
      type: 'object',
      properties: {
        filter: {
          type: 'object',
          description: 'Optional weld filter.'
        },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 10000,
          default: 100
        }
      }
    }
  },
  {
    name: 'tekla_get_rebar',
    description:
      'Get reinforcement objects from Tekla Structures.',
    inputSchema: {
      type: 'object',
      properties: {
        filter: {
          type: 'object',
          description: 'Optional reinforcement filter.'
        },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 10000,
          default: 100
        }
      }
    }
  },
  {
    name: 'tekla_get_rebar_group',
    description:
      'Get a Tekla Structures reinforcement group by identifier.',
    inputSchema: {
      type: 'object',
      properties: {
        id: {
          type: 'string',
          description: 'Tekla reinforcement group identifier.'
        }
      },
      required: ['id']
    }
  },
  {
    name: 'tekla_get_phases',
    description: 'List phases in the open Tekla model.',
    inputSchema: {
      type: 'object',
      properties: {}
    }
  },
  ...[
    ['tekla_capture_view', 'Capture the current Tekla 3D view as a PNG or JPG image.', {}, []],
    ['tekla_capture_model', 'Capture the current overall Tekla model view as an image file.', {}, []],
    ['tekla_capture_part', 'Capture the current selected Tekla part or a named GUID as a screenshot.', { guid: { type: 'string' } }, []],
    ['tekla_capture_assembly', 'Capture the selected Tekla assembly or a named GUID as an image.', { guid: { type: 'string' } }, []],
    ['tekla_capture_drawing', 'Capture a Tekla drawing or the active drawing window as an image.', { identifier: { type: 'string' } }, []],
    ['tekla_save_screenshot', 'Save a PNG or JPG screenshot to disk from a supplied path and format.', {}, ['path']]
  ].map(([name, description, extra, required]) => ({
    name,
    description,
    inputSchema: {
      type: 'object',
      properties: {
        ...extra,
        path: { type: 'string' },
        format: { type: 'string' },
        width: { type: 'integer' },
        height: { type: 'integer' },
        title: { type: 'string' }
      },
      ...(required.length ? { required } : {})
    }
  })),
  {
    name: 'tekla_create_beam',
    description: 'Create a Tekla beam. MODEL MODIFICATION: require explicit approval.',
    inputSchema: {
      type: 'object',
      properties: {
        x1: { type: 'number' }, y1: { type: 'number' }, z1: { type: 'number' },
        x2: { type: 'number' }, y2: { type: 'number' }, z2: { type: 'number' },
        profile: { type: 'string' }, material: { type: 'string' }, classNumber: { type: 'string' }
      },
      required: ['x1', 'y1', 'z1', 'x2', 'y2', 'z2']
    }
  },
  {
    name: 'tekla_create_parametric_stair',
    description: 'Insert the native TeklaMcpParametricStair plugin with placement points and property values. MODEL MODIFICATION: require explicit approval.',
    inputSchema: {
      type: 'object',
      properties: {
        x1: { type: 'number' }, y1: { type: 'number' }, z1: { type: 'number' },
        x2: { type: 'number' }, y2: { type: 'number' }, z2: { type: 'number' },
        stairWidth: { type: 'number', exclusiveMinimum: 0 },
        stepCount: { type: 'integer', minimum: 1, maximum: 200 },
        stringerProfile: { type: 'string' },
        treadProfile: { type: 'string' },
        steelGrade: { type: 'string' }
      },
      required: ['x1', 'y1', 'z1', 'x2', 'y2', 'z2']
    }
  },
  {
    name: 'tekla_create_column',
    description: 'Create a Tekla column. MODEL MODIFICATION: require explicit approval.',
    inputSchema: {
      type: 'object',
      properties: {
        x: { type: 'number' }, y: { type: 'number' }, z1: { type: 'number' }, z2: { type: 'number' },
        profile: { type: 'string' }, material: { type: 'string' }, classNumber: { type: 'string' }
      },
      required: ['x', 'y', 'z1', 'z2']
    }
  },
  {
    name: 'tekla_create_plate',
    description: 'Create a Tekla plate. MODEL MODIFICATION: require explicit approval.',
    inputSchema: {
      type: 'object',
      properties: {
        x1: { type: 'number' }, y1: { type: 'number' }, z1: { type: 'number' },
        x2: { type: 'number' }, y2: { type: 'number' }, z2: { type: 'number' },
        x3: { type: 'number' }, y3: { type: 'number' }, z3: { type: 'number' },
        profile: { type: 'string' }, material: { type: 'string' }, classNumber: { type: 'string' }
      },
      required: ['x1', 'y1', 'z1', 'x2', 'y2', 'z2', 'x3', 'y3', 'z3']
    }
  },
  {
    name: 'tekla_create_assembly',
    description: 'Create a Tekla assembly. MODEL MODIFICATION: require explicit approval.',
    inputSchema: {
      type: 'object',
      properties: {
        mainPartGuid: { type: 'string' },
        secondaryPartGuids: { type: 'array', items: { type: 'string' } }
      },
      required: ['mainPartGuid', 'secondaryPartGuids']
    }
  },
  {
    name: 'tekla_create_weld',
    description: 'Create a weld between Tekla parts. MODEL MODIFICATION: require explicit approval.',
    inputSchema: {
      type: 'object',
      properties: {
        mainPartGuid: { type: 'string' },
        secondaryPartGuid: { type: 'string' }
      },
      required: ['mainPartGuid', 'secondaryPartGuid']
    }
  },
  {
    name: 'tekla_create_bolt',
    description: 'Create a bolt between Tekla parts. MODEL MODIFICATION: require explicit approval.',
    inputSchema: {
      type: 'object',
      properties: {
        part1Guid: { type: 'string' },
        part2Guid: { type: 'string' },
        x: { type: 'number' }, y: { type: 'number' }, z: { type: 'number' }
      },
      required: ['part1Guid', 'part2Guid', 'x', 'y', 'z']
    }
  },
  {
    name: 'tekla_create_rebar',
    description: 'Create one Tekla rebar from an ordered point path. MODEL MODIFICATION: require explicit approval.',
    inputSchema: {
      type: 'object',
      properties: {
        fatherGuid: { type: 'string' },
        points: {
          type: 'array',
          minItems: 2,
          items: {
            type: 'object',
            required: ['x', 'y', 'z'],
            properties: {
              x: { type: 'number' },
              y: { type: 'number' },
              z: { type: 'number' }
            }
          }
        },
        size: { type: 'string' },
        grade: { type: 'string' },
        name: { type: 'string' },
        classNumber: { type: 'integer' },
        bendingRadius: { type: 'number' },
        fromPlaneOffset: { type: 'number' }
      },
      required: ['fatherGuid', 'points']
    }
  },
  {
    name: 'tekla_create_rebar_group',
    description: 'Create a Tekla rebar group from polygon paths. MODEL MODIFICATION: require explicit approval.',
    inputSchema: {
      type: 'object',
      properties: {
        fatherGuid: { type: 'string' },
        polygons: {
          type: 'array',
          minItems: 1,
          maxItems: 99,
          items: {
            type: 'array',
            minItems: 2,
            items: {
              type: 'object',
              required: ['x', 'y', 'z'],
              properties: {
                x: { type: 'number' },
                y: { type: 'number' },
                z: { type: 'number' }
              }
            }
          }
        },
        barCount: { type: 'integer', minimum: 1 },
        size: { type: 'string' },
        grade: { type: 'string' },
        name: { type: 'string' },
        classNumber: { type: 'integer' },
        bendingRadius: { type: 'number' },
        fromPlaneOffset: { type: 'number' }
      },
      required: ['fatherGuid', 'polygons', 'barCount']
    }
  },
  {
    name: 'tekla_create_phase',
    description: 'Create a phase in the Tekla model. MODEL MODIFICATION: require explicit approval.',
    inputSchema: {
      type: 'object',
      properties: {
        phaseNumber: { type: 'integer', minimum: 1 },
        phaseName: { type: 'string' },
        phaseComment: { type: 'string' },
        isCurrentPhase: { type: 'boolean' },
        DECOprogress: { type: 'string' },
        DECOHold1: { type: 'string' },
        DECOHold2: { type: 'string' }
      },
      required: ['phaseNumber', 'phaseName']
    }
  },
  {
    name: 'tekla_component_list',
    description: 'List saved custom component definitions.',
    inputSchema: { type: 'object', properties: {} }
  },
  {
    name: 'tekla_component_get_definition',
    description: 'Read a saved custom component definition by ID.',
    inputSchema: {
      type: 'object',
      properties: { id: { type: 'string' } },
      required: ['id']
    }
  },
  {
    name: 'tekla_component_save_definition',
    description: 'Create or replace a parameterized component definition.',
    inputSchema: {
      type: 'object',
      properties: { definition: { type: 'object' } },
      required: ['definition']
    }
  },
  {
    name: 'tekla_component_delete_definition',
    description: 'Delete a saved custom component definition.',
    inputSchema: {
      type: 'object',
      properties: { id: { type: 'string' } },
      required: ['id']
    }
  },
  {
    name: 'tekla_component_clone_definition',
    description: 'Clone a component definition under a new ID.',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        newId: { type: 'string' },
        name: { type: 'string' }
      },
      required: ['id', 'newId']
    }
  },
  {
    name: 'tekla_component_export_definition',
    description: 'Export a saved definition as JSON content.',
    inputSchema: {
      type: 'object',
      properties: { id: { type: 'string' } },
      required: ['id']
    }
  },
  {
    name: 'tekla_component_validate',
    description: 'Validate a component definition and resolve typed parameters without modifying the model.',
    inputSchema: {
      type: 'object',
      properties: {
        definition: { type: 'object' },
        parameters: { type: 'object' }
      },
      required: ['definition']
    }
  },
  {
    name: 'tekla_component_create',
    description: 'Instantiate a saved component definition in the active Tekla model. MODEL MODIFICATION: require explicit approval.',
    inputSchema: {
      type: 'object',
      properties: {
        definitionId: { type: 'string' },
        instanceId: { type: 'string' },
        parameters: { type: 'object' }
      },
      required: ['definitionId']
    }
  },
  {
    name: 'tekla_component_get_instance',
    description: 'Read a saved component instance manifest by instance ID.',
    inputSchema: {
      type: 'object',
      properties: { id: { type: 'string' } },
      required: ['id']
    }
  },
  {
    name: 'tekla_component_clone',
    description: 'Create a new Tekla component instance from an existing instance, optionally overriding parameters. MODEL MODIFICATION: require explicit approval.',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        newInstanceId: { type: 'string' },
        parameters: { type: 'object' }
      },
      required: ['id']
    }
  },
  {
    name: 'tekla_component_update',
    description: 'Rebuild a component instance using updated parameter values. MODEL MODIFICATION: require explicit approval.',
    inputSchema: {
      type: 'object',
      properties: {
        instanceId: { type: 'string' },
        parameters: { type: 'object' }
      },
      required: ['instanceId']
    }
  },
  {
    name: 'tekla_component_delete',
    description: 'Delete a component instance and the Tekla objects created by it. MODEL MODIFICATION: require explicit approval.',
    inputSchema: {
      type: 'object',
      properties: { id: { type: 'string' } },
      required: ['id']
    }
  }
];

const legacyTeklaToolNames = new Set(
  teklaFallbackDefinitions.map((tool) => tool.name)
);
const completeTeklaFallbackDefinitions = [
  ...teklaFallbackDefinitions,
  ...definitions.filter(
    (tool) =>
      tool.name.startsWith('tekla_') &&
      !legacyTeklaToolNames.has(tool.name)
  )
];

const teklaActionRoutes = [
  { path: '/api/mcp/tekla/components/definitions', method: 'get', toolName: 'tekla_component_list' },
  { path: '/api/mcp/tekla/components/definition/get', toolName: 'tekla_component_get_definition' },
  { path: '/api/mcp/tekla/components/definition/save', toolName: 'tekla_component_save_definition' },
  { path: '/api/mcp/tekla/components/definition/delete', toolName: 'tekla_component_delete_definition' },
  { path: '/api/mcp/tekla/components/definition/clone', toolName: 'tekla_component_clone_definition' },
  { path: '/api/mcp/tekla/components/definition/export', toolName: 'tekla_component_export_definition' },
  { path: '/api/mcp/tekla/components/validate', toolName: 'tekla_component_validate' },
  { path: '/api/mcp/tekla/components/create', toolName: 'tekla_component_create' },
  { path: '/api/mcp/tekla/components/instance', toolName: 'tekla_component_get_instance' },
  { path: '/api/mcp/tekla/components/clone', toolName: 'tekla_component_clone' },
  { path: '/api/mcp/tekla/components/update', toolName: 'tekla_component_update' },
  { path: '/api/mcp/tekla/components/delete', toolName: 'tekla_component_delete' },
  { path: '/api/mcp/tekla/create/beam', toolName: 'tekla_create_beam' },
  { path: '/api/mcp/tekla/create/parametric-stair', toolName: 'tekla_create_parametric_stair' },
  { path: '/api/mcp/tekla/create/column', toolName: 'tekla_create_column' },
  { path: '/api/mcp/tekla/create/plate', toolName: 'tekla_create_plate' },
  { path: '/api/mcp/tekla/create/wall', toolName: 'tekla_create_wall' },
  { path: '/api/mcp/tekla/create/slab', toolName: 'tekla_create_slab' },
  { path: '/api/mcp/tekla/create/curve-beam', toolName: 'tekla_create_curve_beam' },
  { path: '/api/mcp/tekla/create/polybeam', toolName: 'tekla_create_polybeam' },
  { path: '/api/mcp/tekla/create/curve-column', toolName: 'tekla_create_curve_column' },
  { path: '/api/mcp/tekla/create/curve-wall', toolName: 'tekla_create_curve_wall' },
  { path: '/api/mcp/tekla/create/curve-slab', toolName: 'tekla_create_curve_slab' },
  { path: '/api/mcp/tekla/create/grid', toolName: 'tekla_create_grid' },
  { path: '/api/mcp/tekla/create/gridline', toolName: 'tekla_create_gridline' },
  { path: '/api/mcp/tekla/create/assembly', toolName: 'tekla_create_assembly' },
  { path: '/api/mcp/tekla/create/weld', toolName: 'tekla_create_weld' },
  { path: '/api/mcp/tekla/create/bolt', toolName: 'tekla_create_bolt' },
  { path: '/api/mcp/tekla/create/rebar', toolName: 'tekla_create_rebar' },
  { path: '/api/mcp/tekla/create/rebar-group', toolName: 'tekla_create_rebar_group' },
  { path: '/api/mcp/tekla/create/phase', toolName: 'tekla_create_phase' },
  { path: '/api/mcp/tekla/update/beam', toolName: 'tekla_update_beam' },
  { path: '/api/mcp/tekla/update/polybeam', toolName: 'tekla_update_polybeam' },
  { path: '/api/mcp/tekla/update/column', toolName: 'tekla_update_column' },
  { path: '/api/mcp/tekla/update/plate', toolName: 'tekla_update_plate' },
  { path: '/api/mcp/tekla/update/wall', toolName: 'tekla_update_wall' },
  { path: '/api/mcp/tekla/update/slab', toolName: 'tekla_update_slab' },
  { path: '/api/mcp/tekla/update/curve-beam', toolName: 'tekla_update_curve_beam' },
  { path: '/api/mcp/tekla/update/curve-column', toolName: 'tekla_update_curve_column' },
  { path: '/api/mcp/tekla/update/curve-wall', toolName: 'tekla_update_curve_wall' },
  { path: '/api/mcp/tekla/update/curve-slab', toolName: 'tekla_update_curve_slab' },
  { path: '/api/mcp/tekla/update/assembly', toolName: 'tekla_update_assembly' },
  { path: '/api/mcp/tekla/update/weld', toolName: 'tekla_update_weld' },
  { path: '/api/mcp/tekla/update/bolt', toolName: 'tekla_update_bolt' },
  { path: '/api/mcp/tekla/update/rebar', toolName: 'tekla_update_rebar' },
  { path: '/api/mcp/tekla/update/rebar-group', toolName: 'tekla_update_rebar_group' },
  { path: '/api/mcp/tekla/update/phase', toolName: 'tekla_update_phase' },
  { path: '/api/mcp/tekla/update/grid', toolName: 'tekla_update_grid' },
  { path: '/api/mcp/tekla/update/gridline', toolName: 'tekla_update_gridline' },
  { path: '/api/mcp/tekla/delete/wall', toolName: 'tekla_delete_wall' },
  { path: '/api/mcp/tekla/delete/slab', toolName: 'tekla_delete_slab' },
  { path: '/api/mcp/tekla/delete/curve-beam', toolName: 'tekla_delete_curve_beam' },
  { path: '/api/mcp/tekla/delete/curve-column', toolName: 'tekla_delete_curve_column' },
  { path: '/api/mcp/tekla/delete/curve-wall', toolName: 'tekla_delete_curve_wall' },
  { path: '/api/mcp/tekla/delete/curve-slab', toolName: 'tekla_delete_curve_slab' },
  { path: '/api/mcp/tekla/delete/grid', toolName: 'tekla_delete_grid' },
  { path: '/api/mcp/tekla/delete/gridline', toolName: 'tekla_delete_gridline' },
  { path: '/api/mcp/tekla/capture/view', toolName: 'tekla_capture_view' },
  { path: '/api/mcp/tekla/capture/model', toolName: 'tekla_capture_model' },
  { path: '/api/mcp/tekla/capture/part', toolName: 'tekla_capture_part' },
  { path: '/api/mcp/tekla/capture/assembly', toolName: 'tekla_capture_assembly' },
  { path: '/api/mcp/tekla/capture/drawing', toolName: 'tekla_capture_drawing' },
  { path: '/api/mcp/tekla/screenshot/save', toolName: 'tekla_save_screenshot' }
];

const statusSharingRestOperations = [
  { path: '/api/v1/status-sharing/auth/token', method: 'post', operationId: 'status_sharing_exchange_token_rest', summary: 'Exchange a Status Sharing API token', query: { admin: 'boolean', projectId: 'string' } },
  { path: '/api/v1/status-sharing/auth/enabled/{projectId}', method: 'get', operationId: 'status_sharing_is_enabled_rest', summary: 'Check whether Status Sharing is enabled' },
  { path: '/api/v1/status-sharing/projects', method: 'get', operationId: 'status_sharing_get_projects_rest', summary: 'List Status Sharing projects' },
  { path: '/api/v1/status-sharing/projects/{projectId}', method: 'get', operationId: 'status_sharing_get_project_rest', summary: 'Get a Status Sharing project' },
  { path: '/api/v1/status-sharing/projects/{projectId}/status', method: 'get', operationId: 'status_sharing_get_statuses_rest', summary: 'Retrieve current project statuses', query: { options: 'string', objectId: 'string', statusActionId: 'string' } },
  { path: '/api/v1/status-sharing/projects/{projectId}/status/page', method: 'get', operationId: 'status_sharing_get_statuses_page_rest', summary: 'Retrieve a page of current project statuses', query: { objectId: 'string', statusActionId: 'string', cursor: 'string', pageSize: { type: 'integer', minimum: 1000, maximum: 10000 } } },
  { path: '/api/v1/status-sharing/projects/{projectId}/statusactions', method: 'get', operationId: 'status_sharing_get_status_actions_rest', summary: 'List status actions' },
  { path: '/api/v1/status-sharing/projects/{projectId}/statusactions', method: 'post', operationId: 'status_sharing_create_status_action_rest', summary: 'Create a status action', body: 'object', created: true },
  { path: '/api/v1/status-sharing/projects/{projectId}/statusactions/{statusActionId}', method: 'get', operationId: 'status_sharing_get_status_action_rest', summary: 'Get a status action' },
  { path: '/api/v1/status-sharing/projects/{projectId}/statusactions/{statusActionId}', method: 'put', operationId: 'status_sharing_update_status_action_rest', summary: 'Update a status action', body: 'object' },
  { path: '/api/v1/status-sharing/projects/{projectId}/statusactions/{statusActionId}', method: 'delete', operationId: 'status_sharing_delete_status_action_rest', summary: 'Delete a status action' },
  { path: '/api/v1/status-sharing/projects/{projectId}/statusactions/{statusActionId}/customstatusvalues', method: 'get', operationId: 'status_sharing_get_custom_status_values_rest', summary: 'List custom status values' },
  { path: '/api/v1/status-sharing/projects/{projectId}/statusactions/{statusActionId}/customstatusvalues', method: 'post', operationId: 'status_sharing_add_custom_status_values_rest', summary: 'Add custom status values', body: 'array', created: true },
  { path: '/api/v1/status-sharing/projects/{projectId}/statusactions/{statusActionId}/customstatusvalues/{code}', method: 'get', operationId: 'status_sharing_get_custom_status_value_rest', summary: 'Get a custom status value' },
  { path: '/api/v1/status-sharing/projects/{projectId}/statusactions/{statusActionId}/customstatusvalues/{code}', method: 'put', operationId: 'status_sharing_update_custom_status_value_rest', summary: 'Update a custom status value', body: 'object' },
  { path: '/api/v1/status-sharing/projects/{projectId}/statusactions/{statusActionId}/groupaccess', method: 'get', operationId: 'status_sharing_get_status_action_group_access_rest', summary: 'Get status action group access' },
  { path: '/api/v1/status-sharing/projects/{projectId}/statusactions/{statusActionId}/groupaccess', method: 'put', operationId: 'status_sharing_update_status_action_group_access_rest', summary: 'Update status action group access', body: 'array' },
  { path: '/api/v1/status-sharing/license/{projectId}', method: 'get', operationId: 'status_sharing_get_license_rest', summary: 'Check the Status Sharing license' },
  { path: '/api/v1/status-sharing/projects/{projectId}/groups', method: 'get', operationId: 'status_sharing_get_groups_rest', summary: 'List project groups' },
  { path: '/api/v1/status-sharing/projects/{projectId}/statusevents', method: 'get', operationId: 'status_sharing_get_status_events_rest', summary: 'Retrieve status events', query: { options: 'string', objectId: 'string', statusActionId: 'string' } },
  { path: '/api/v1/status-sharing/projects/{projectId}/statusevents', method: 'post', operationId: 'status_sharing_create_status_events_rest', summary: 'Create status events', body: 'array', created: true },
  { path: '/api/v1/status-sharing/projects/{projectId}/statusevents/page', method: 'get', operationId: 'status_sharing_get_status_events_page_rest', summary: 'Retrieve a page of status events', query: { statusActionId: 'string', cursor: 'string', pageSize: { type: 'integer', minimum: 1000, maximum: 10000 } } },
  { path: '/api/v1/status-sharing/projects/{projectId}/statusevents/{eventId}', method: 'get', operationId: 'status_sharing_get_status_event_rest', summary: 'Get a status event' }
];


// let mergedDefinitions = null;

// export async function getDefinitions() {
//   if (mergedDefinitions) return mergedDefinitions;

//   // Swagger exposes the Trimble testing surface only.
//   mergedDefinitions = definitions;
//   return mergedDefinitions;
// }

// export function invalidateDefinitionsCache() {
//   mergedDefinitions = null;
// }

// const options = {
//   definition: {
//     openapi: '3.0.0',
//     info: { title: 'My API', version: '1.0.0' },
//     paths: { /* ... unchanged ... */ },
//     components: {
//       schemas: {
//         Tool: { /* ... unchanged ... */ },
//       },
//     },
//   },
//   apis: ['./routes/*.js'],
// };


export const swaggerDocument = {

  openapi: '3.0.3',

  info: {
    title: 'Trimble Connect MCP Server',

    description:
      'Trimble Connect API gateway and MCP server',

    version: '1.0.0'
  },

  servers: [
    {
      url:
        process.env.PUBLIC_BASE_URL ||
        'http://localhost:3000'
    }
  ],

  tags: [
    {
      name: 'Core',
      description: 'Core Trimble Connect workspace and service operations.'
    },
    {
      name: 'Issues',
      description: 'BCF issue (topic), comment, viewpoint, and document reference operations.'
    },
    {
      name: 'Regions',
      description: 'Trimble Connect region discovery operations.'
    },
    {
      name: 'Organizer',
      description: 'Trimble Connect Organizer todos and saved view operations.'
    },
    {
      name: 'Model',
      description: 'Trimble Connect 3D model and entity operations.'
    },
    {
      name: 'ModelFeature',
      description: 'Trimble Connect model feature (group) operations.'
    },
    {
      name: 'Property Set',
      description: 'Property Set library, definition, and instance operations.'
    },
    {
      name: 'Status Sharing',
      description: 'Trimble Status Sharing project, status action, and event operations.'
    },
    {
      name: 'Workspace',
      description: 'Trimble Connect browser Workspace API bridge and extension operations.'
    },
    {
      name: 'PDF',
      description: 'Schedule extraction and PDF processing utilities.'
    },
    {
      name: 'DXF',
      description: 'DXF entity extraction and CSV export utilities.'
    },
    {
      name: 'WhatsApp',
      description: 'WhatsApp messaging through GREEN-API.'
    },
    {
      name: 'Telegram',
      description: 'Telegram messaging through GREEN-API.'
    },
    {
      name: 'Email',
      description: 'Email delivery through Resend.'
    },
    {
      name: 'Python',
      description: 'Server-side Python test utilities.'
    },
    {
      name: 'SketchUp',
      description: 'SketchUp tools exposed by the connected SketchUp MCP backend.'
    },
    {
      name: 'Tekla',
      description: 'Tekla Structures local bridge and connectivity operations.'
    },
    {
      name: 'TSD',
      description: 'Trimble Structural Designer tools exposed by the TSD MCP bridge.'
    },
    {
      name: 'Health',
      description: 'Service health and diagnostics.'
    }
  ],

  components: {

    securitySchemes: {

      bearerAuth: {

        type: 'http',

        scheme: 'bearer',

        bearerFormat:
          'OAuth2 access token'
      },

      workspaceBridgeAuth: {
        type: 'http',
        scheme: 'bearer',
        description: 'Short-lived token issued when a Trimble Connect browser extension is paired.'
      }

    }

  },

  paths: {

    '/api/mcp/tekla/phases': {

      get: {
        tags: ['Tekla'],
        summary: 'List phases in the open Tekla model',
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: 'Tekla phases retrieved successfully' },
          401: { description: 'Authentication required' },
          503: { description: 'Tekla Bridge or Tekla Structures is unavailable' }
        }
      }

    },

    '/api/tekla/status': {

      get: {

        tags: ['Tekla'],

        summary: 'Get Tekla Structures bridge status',

        description:
          'Check whether the local Tekla Bridge is running and whether Tekla Structures is connected.',

        security: [
          {
            bearerAuth: []
          }
        ],

        responses: {

          200: {

            description:
              'Tekla Bridge status retrieved successfully',

            content: {

              'application/json': {

                schema: {

                  type: 'object',

                  properties: {

                    success: {
                      type: 'boolean',
                      example: true
                    },

                    connected: {
                      type: 'boolean',
                      example: true
                    },

                    bridge: {
                      type: 'string',
                      example: 'Tekla Bridge'
                    },

                    teklaVersion: {
                      type: 'string',
                      nullable: true,
                      example: '2026.0'
                    },

                    modelLoaded: {
                      type: 'boolean',
                      example: true
                    },

                    modelPath: {
                      type: 'string',
                      nullable: true,
                      example: 'C:\\TeklaStructuresModels\\MyModel'
                    },

                    timestamp: {
                      type: 'string',
                      format: 'date-time'
                    }

                  }

                }

              }

            }

          },

          401: {
            description: 'Authentication required'
          },

          503: {
            description: 'Tekla Bridge or Tekla Structures is unavailable'
          }

        }

      }

    },

    '/api/mcp/tools': {

      get: {

        tags: ['SketchUp'],
        security: [{ bearerAuth: [] }],
        summary: 'List Trimble Connect, Tekla, and connected SketchUp MCP tools',
        description:
          'Returns the current MCP tool definitions. SketchUp tools appear when the SketchUp MCP backend is connected to this server.',

        responses: {
          200: {
            description: 'Available MCP tool definitions',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    tools: {
                      type: 'array',
                      items: {
                        type: 'object',
                        additionalProperties: true
                      }
                    }
                  }
                }
              }
            }
          },
          401: {
            description: 'Authentication required'
          }
        }
      }
    },

    '/api/mcp/tools/{toolName}': {

      post: {

        tags: ['SketchUp'],
        security: [{ bearerAuth: [] }],
        summary: 'Call a Trimble Connect, Tekla, or SketchUp MCP tool by name',
        description:
          'Call a Trimble Connect, Tekla, or SketchUp MCP tool. Use the prefixed name returned by GET /api/mcp/tools, such as sketchup_get_selection or tekla_create_beam.',

        parameters: [
          {
            name: 'toolName',
            in: 'path',
            required: true,
            schema: { type: 'string' },
            example: 'sketchup_get_selection'
          }
        ],

        requestBody: {
          required: false,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                description: 'Arguments for the selected MCP tool.'
              }
            }
          }
        },

        responses: {
          200: {
            description: 'MCP tool result'
          },
          401: {
            description: 'Authentication required'
          },
          500: {
            description: 'MCP tool call failed'
          }
        }
      }
    },

    '/api/mcp/bridge/options': {
      post: {
        tags: ['Tekla', 'SketchUp'],
        summary: 'List configured bridge choices for Tekla or SketchUp',
        operationId: 'trimble_get_started_bridge_options_rest',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['platform'],
                properties: {
                  platform: { type: 'string', enum: ['Tekla', 'SketchUp', 'TSD'] }
                },
                example: { platform: 'Tekla' }
              }
            }
          }
        },
        responses: {
          200: { description: 'Configured named bridge options' },
          401: { description: 'Authentication required' },
          500: { description: 'Unable to read bridge configuration' }
        }
      }
    },

    '/api/mcp/bridge/select': {
      post: {
        tags: ['Tekla', 'SketchUp'],
        summary: 'Select the bridge option for the current MCP session',
        operationId: 'trimble_select_bridge_rest',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['platform', 'option'],
                properties: {
                  platform: { type: 'string', enum: ['Tekla', 'SketchUp', 'TSD'] },
                  option: { type: 'integer', minimum: 1, description: '1-based option number returned by POST /api/mcp/bridge/options.' }
                },
                example: { platform: 'Tekla', option: 2 }
              }
            }
          }
        },
        responses: {
          200: { description: 'Selected bridge for the current session' },
          400: { description: 'Invalid platform or option number' },
          401: { description: 'Authentication required' }
        }
      }
    },

    '/api/mcp/sketchup/groups': {
      get: {
        tags: ['SketchUp'],
        operationId: 'sketchup_get_groups_rest',
        summary: 'List groups in the active SketchUp model',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'include_nested', in: 'query', schema: { type: 'boolean', default: true } },
          { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 5000, default: 500 } }
        ],
        responses: {
          200: { description: 'SketchUp groups retrieved' },
          401: { description: 'Authentication required' },
          503: { description: 'SketchUp is unavailable' }
        }
      }
    },

    '/api/mcp/sketchup/components': {
      get: {
        tags: ['SketchUp'],
        operationId: 'sketchup_get_components_rest',
        summary: 'List component instances in the active SketchUp model',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'include_nested', in: 'query', schema: { type: 'boolean', default: true } },
          { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 5000, default: 500 } }
        ],
        responses: {
          200: { description: 'SketchUp components retrieved' },
          401: { description: 'Authentication required' },
          503: { description: 'SketchUp is unavailable' }
        }
      }
    },

    '/api/mcp/sketchup/attributes/{entityId}': {
      get: {
        tags: ['SketchUp'],
        operationId: 'sketchup_get_attributes_rest',
        summary: 'Read attribute dictionaries for an entity',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'entityId', in: 'path', required: true, schema: { type: 'string' } }
        ],
        responses: {
          200: { description: 'SketchUp attributes retrieved' },
          401: { description: 'Authentication required' },
          503: { description: 'SketchUp is unavailable' }
        }
      }
    },

    '/api/mcp/sketchup/geometry/{entityId}': {
      get: {
        tags: ['SketchUp'],
        operationId: 'sketchup_calculate_geometry_rest',
        summary: 'Calculate geometry metrics for an entity',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'entityId', in: 'path', required: true, schema: { type: 'string' } }
        ],
        responses: {
          200: { description: 'Geometry metrics calculated' },
          401: { description: 'Authentication required' },
          503: { description: 'SketchUp is unavailable' }
        }
      }
    },

    '/api/mcp/sketchup/validate/{entityId}': {
      get: {
        tags: ['SketchUp'],
        operationId: 'sketchup_validate_geometry_rest',
        summary: 'Validate an entity and its nested geometry',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'entityId', in: 'path', required: true, schema: { type: 'string' } }
        ],
        responses: {
          200: { description: 'Validation findings returned' },
          401: { description: 'Authentication required' },
          503: { description: 'SketchUp is unavailable' }
        }
      }
    },

    '/api/mcp/sketchup/objects': {
      get: {
        tags: ['SketchUp'],
        operationId: 'sketchup_get_objects_rest',
        summary: 'List entities in the active SketchUp model',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'types', in: 'query', description: 'Comma-separated entity types.', schema: { type: 'string', example: 'group,face,edge' } },
          { name: 'include_nested', in: 'query', schema: { type: 'boolean', default: true } },
          { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 5000, default: 500 } }
        ],
        responses: {
          200: { description: 'SketchUp objects retrieved' },
          401: { description: 'Authentication required' },
          503: { description: 'SketchUp is unavailable' }
        }
      }
    },

    '/api/mcp/sketchup/model/validate': {
      get: {
        tags: ['SketchUp'],
        operationId: 'sketchup_validate_model_rest',
        summary: 'Validate the active SketchUp model',
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: 'Model validation findings returned' },
          401: { description: 'Authentication required' },
          503: { description: 'SketchUp is unavailable' }
        }
      }
    },

    '/api/mcp/sketchup/model/export': {
      post: {
        tags: ['SketchUp'],
        operationId: 'sketchup_export_model_rest',
        summary: 'Export the active SketchUp model to the SketchUp host filesystem',
        description: 'The returned file path is on the machine running SketchUp; the file contents are not transferred by this endpoint.',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['file_path'],
                properties: {
                  file_path: { type: 'string', minLength: 1 },
                  format: { type: 'string', enum: ['skp', 'dae', '3ds', 'dwg', 'dxf', 'ifc', 'obj', 'stl'], default: 'skp' }
                }
              }
            }
          }
        },
        responses: {
          200: { description: 'SketchUp model exported' },
          400: { description: 'Invalid export path or format' },
          401: { description: 'Authentication required' },
          503: { description: 'SketchUp is unavailable' }
        }
      }
    },

    '/api/mcp/python/test': {

      post: {
        tags: ['Python'],
        summary: 'Run the Python hello-world test script',
        operationId: 'run_python_test_rest',
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: 'Python script output' },
          401: { description: 'Authentication required' },
          500: { description: 'Python script execution failed' }
        }
      }

    },

    '/api/mcp/status-sharing/viewer/templates': {
      get: {
        tags: ['Status Sharing'],
        summary: 'List 3D viewer HTML templates available for status sharing',
        operationId: 'status_sharing_list_viewer_templates_rest',
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: 'Available templates' },
          401: { description: 'Authentication required' }
        }
      }
    },

    '/api/mcp/status-sharing/viewer/generate': {
      post: {
        tags: ['Status Sharing'],
        summary: 'Generate a status-sharing 3D viewer HTML from a template',
        description: 'Embeds projectId, modelId and statuses (name, color, object GUIDs) into the chosen template and returns the URL of the generated HTML.',
        operationId: 'status_sharing_generate_viewer_rest',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['template', 'projectId', 'modelId', 'statuses'],
                properties: {
                  template: { type: 'string', example: 'status-sharing-viewer-fixed-v1.html' },
                  projectId: { type: 'string' },
                  modelId: { type: 'string' },
                  statuses: {
                    type: 'array',
                    items: {
                      type: 'object',
                      required: ['name', 'color', 'guids'],
                      properties: {
                        name: { type: 'string', example: 'Fabricated' },
                        color: {
                          type: 'object',
                          required: ['r', 'g', 'b'],
                          properties: {
                            r: { type: 'integer', minimum: 0, maximum: 255 },
                            g: { type: 'integer', minimum: 0, maximum: 255 },
                            b: { type: 'integer', minimum: 0, maximum: 255 },
                            a: { type: 'integer', minimum: 0, maximum: 255 }
                          }
                        },
                        guids: { type: 'array', items: { type: 'string' } }
                      }
                    }
                  }
                }
              }
            }
          }
        },
        responses: {
          200: { description: 'Generated viewer file path and URL' },
          401: { description: 'Authentication required' },
          500: { description: 'Generation failed' }
        }
      }
    },

    '/api/mcp/whatsapp/send': {
      post: {
        tags: ['WhatsApp'],
        summary: 'Send a WhatsApp message through GREEN-API',
        operationId: 'send_whatsapp_message_rest',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['message'],
                anyOf: [{ required: ['chatId'] }, { required: ['phoneNumber'] }],
                properties: {
                  chatId: { type: 'string', description: 'GREEN-API chat ID; use @c.us for contacts and @g.us for groups.', example: '6591234567@c.us' },
                  phoneNumber: { type: 'string', description: 'Used only if chatId is omitted; international format, digits only.', example: '6591234567' },
                  message: { type: 'string', minLength: 1, maxLength: 4096 }
                }
              }
            }
          }
        },
        responses: {
          200: { description: 'GREEN-API response containing idMessage' },
          400: { description: 'Missing chatId/phoneNumber or message' },
          401: { description: 'Authentication required' },
          500: { description: 'GREEN-API configuration missing or send failed' }
        }
      }
    },

    '/api/mcp/telegram/send': {
      post: {
        tags: ['Telegram'],
        summary: 'Send a Telegram message through GREEN-API, @userinfobot',
        operationId: 'send_telegram_message_rest',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['message'],
                //anyOf: [{ required: ['chatId'] }, { required: ['chatid'] }],
                anyOf: [{ required: ['chatId'] }],
                properties: {
                  chatId: { type: 'string', description: 'Telegram chat ID.' },
                  //chatid: { type: 'string', description: 'Alias for chatId.' },
                  message: { type: 'string', minLength: 1 }
                }
              }
            }
          }
        },
        responses: {
          200: { description: 'GREEN-API response confirming the Telegram message was sent' },
          400: { description: 'Missing chatId/chatid or message' },
          401: { description: 'Authentication required' },
          500: { description: 'GREEN-API configuration missing or send failed' }
        }
      }
    },

    '/api/mcp/resend/send': {
      post: {
        tags: ['Email'],
        summary: 'Send a plain-text email through Resend',
        description: 'Requires RESEND_API_KEY and RESEND_FROM_EMAIL. The recipient defaults to NOTIFICATION_EMAIL when omitted. Success means Resend accepted the request, not that it was delivered.',
        operationId: 'send_resend_email_rest',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: definitions.find(tool => tool.name === 'send_resend_email').inputSchema
            }
          }
        },
        responses: {
          200: { description: 'MCP result containing the Resend email ID' },
          400: { description: 'Invalid email fields or attachments' },
          401: { description: 'Authentication required' },
          500: { description: 'Resend configuration missing or request failed' }
        }
      }
    },

    '/api/mcp/tender/extract': {
      post: {
        tags: ['PDF'],
        summary: 'Extract project data from tender PDFs, base64 PDFs, or extracted PDF text',
        description: 'Use pdfBase64 for a small PDF, pdfBase64s for a small batch, uploadIds for server-side uploads, or textDocuments when extracted text is available.',
        operationId: 'extract_tender_project_rest',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                oneOf: [
                  { required: ['pdfBase64'] },
                  { required: ['pdfBase64s'] },
                  { required: ['uploadIds'] },
                  { required: ['textDocuments'] }
                ],
                properties: {
                  pdfBase64: {
                    type: 'string',
                    description: 'Base64-encoded PDF contents. Intended for small PDFs.'
                  },
                  pdfBase64s: {
                    type: 'array',
                    minItems: 1,
                    maxItems: 10,
                    items: { type: 'string' },
                    description: 'Base64-encoded PDF contents for a small batch.'
                  },
                  filenames: {
                    type: 'array',
                    minItems: 1,
                    maxItems: 10,
                    items: { type: 'string' },
                    description: 'Optional filenames corresponding to pdfBase64s, in the same order.'
                  },
                  uploadIds: {
                    type: 'array',
                    minItems: 1,
                    maxItems: 10,
                    items: { type: 'string' },
                    description: 'PDF upload IDs returned by POST /api/pdf/uploads.'
                  },
                  textDocuments: {
                    type: 'array',
                    minItems: 1,
                    maxItems: 10,
                    description: 'Extracted PDF text and optional tables. Each table is an array of rows, each row an array of cell strings.',
                    items: {
                      type: 'object',
                      required: ['filename', 'text'],
                      properties: {
                        filename: { type: 'string' },
                        text: { type: 'string' },
                        page_count: { type: 'integer', minimum: 1 },
                        tables: {
                          type: 'array',
                          items: {
                            type: 'array',
                            items: {
                              type: 'array',
                              items: { type: 'string' }
                            }
                          }
                        }
                      }
                    }
                  },
                  projectName: {
                    type: 'string',
                    maxLength: 120
                  }
                }
              }
            }
          }
        },
        responses: {
          200: { description: 'Extracted tender project JSON' },
          400: { description: 'Invalid upload IDs or PDF input' },
          401: { description: 'Authentication required' },
          413: { description: 'PDF input exceeds the size limit' },
          500: { description: 'Tender extraction failed' },
          504: { description: 'Tender extraction timed out' }
        }
      }
    },

    '/workspace-extension-manifest.json': {
      get: {
        tags: ['Workspace'],
        summary: 'Redirect to the Trimble Connect project extension manifest',
        security: [],
        responses: {
          308: { description: 'Redirects to /workspace.json' }
        }
      }
    },

    '/workspace.json': {
      get: {
        tags: ['Workspace'],
        summary: 'Get the Trimble Connect project extension manifest',
        security: [],
        responses: {
          200: { description: 'Workspace bridge extension manifest' }
        }
      }
    },

    '/api/workspace/bridge/connect': {
      post: {
        tags: ['Workspace'],
        summary: 'Pair a Trimble Connect browser extension',
        security: [],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['pairingCode'],
                properties: { pairingCode: { type: 'string' } }
              }
            }
          }
        },
        responses: {
          200: { description: 'Bridge token issued' },
          400: { description: 'Pairing code is invalid or expired' }
        }
      }
    },

    '/api/workspace/bridge/tasks': {
      get: {
        tags: ['Workspace'],
        summary: 'Poll for a queued Workspace API call',
        security: [{ workspaceBridgeAuth: [] }],
        responses: {
          200: { description: 'Queued task or an empty poll result' },
          401: { description: 'Workspace bridge token is invalid' }
        }
      }
    },

    '/api/workspace/bridge/results': {
      post: {
        tags: ['Workspace'],
        summary: 'Return a Workspace API call result',
        security: [{ workspaceBridgeAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['id'],
                properties: {
                  id: { type: 'string' },
                  result: {},
                  error: { type: 'object' }
                }
              }
            }
          }
        },
        responses: {
          200: { description: 'Result accepted' },
          401: { description: 'Workspace bridge token is invalid' }
        }
      }
    },

    '/api/workspace/bridge/disconnect': {
      post: {
        tags: ['Workspace'],
        summary: 'Disconnect the paired Workspace browser',
        security: [{ workspaceBridgeAuth: [] }],
        responses: {
          200: { description: 'Bridge disconnected' },
          401: { description: 'Workspace bridge token is invalid' }
        }
      }
    },

    '/api/pdf/uploads': {

      post: {

        tags: ['PDF'],
        summary:
          'Create a temporary PDF upload for MCP extraction',

        description:
          'Upload a PDF and receive an uploadId. Pass that uploadId to the extract_column_schedule MCP tool. Uploads expire after 15 minutes.',

        security: [],

        requestBody: {

          required: true,

          content: {

            'multipart/form-data': {

              schema: {

                type: 'object',

                required: [
                  'file'
                ],

                properties: {

                  file: {

                    type: 'string',

                    format: 'binary',

                    description:
                      'PDF file to make temporarily available to MCP'

                  }

                }

              }

            }

          }

        },

        responses: {

          201: {

            description:
              'PDF uploaded successfully; use the returned uploadId with MCP'

          },

          400: {

            description:
              'PDF file is missing or invalid'

          }

        }

      }

    },

    '/api/v1/property-set/me': {

      get: {

        tags: ['Property Set'],
        security: [{ bearerAuth: [] }],

        summary: 'Get the current authenticated property-set user.',

        responses: {
          200: {
            description: 'Current user details from the Property Set service.'
          }
        }
      }
    },

    '/api/v1/property-set/libs': {

      get: {

        tags: ['Property Set'],
        security: [{ bearerAuth: [] }],

        summary: 'List property-set libraries.',

        responses: {
          200: {
            description: 'Property set library list.'
          }
        }
      },

      post: {

        tags: ['Property Set'],
        security: [{ bearerAuth: [] }],

        summary: 'Create a property-set library.',

        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { type: 'object' }
            }
          }
        },

        responses: {
          201: {
            description: 'Library created.'
          }
        }
      }
    },

    '/api/v1/property-set/libs/{libId}': {

      get: {

        tags: ['Property Set'],
        security: [{ bearerAuth: [] }],

        summary: 'Get a property-set library.',

        parameters: [{
          in: 'path',
          name: 'libId',
          required: true,
          schema: { type: 'string' }
        }],

        responses: {
          200: {
            description: 'Library details.'
          }
        }
      },

      patch: {

        tags: ['Property Set'],
        security: [{ bearerAuth: [] }],

        summary: 'Update a property-set library.',

        parameters: [{
          in: 'path',
          name: 'libId',
          required: true,
          schema: { type: 'string' }
        }],

        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { type: 'object' }
            }
          }
        },

        responses: {
          200: {
            description: 'Library updated.'
          }
        }
      },

      delete: {

        tags: ['Property Set'],
        security: [{ bearerAuth: [] }],

        summary: 'Delete a property-set library.',

        parameters: [{
          in: 'path',
          name: 'libId',
          required: true,
          schema: { type: 'string' }
        }],

        responses: {
          200: {
            description: 'Library deleted.'
          }
        }
      }
    },

    '/api/v1/property-set/libs/{libId}/defs': {

      get: {

        tags: ['Property Set'],
        security: [{ bearerAuth: [] }],

        summary: 'List property-set definitions for a library.',

        parameters: [{
          in: 'path',
          name: 'libId',
          required: true,
          schema: { type: 'string' }
        }],

        responses: {
          200: {
            description: 'Definition collection.'
          }
        }
      },

      post: {

        tags: ['Property Set'],
        security: [{ bearerAuth: [] }],

        summary: 'Create a property-set definition.',

        parameters: [{
          in: 'path',
          name: 'libId',
          required: true,
          schema: { type: 'string' }
        }],

        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { type: 'object' }
            }
          }
        },

        responses: {
          201: {
            description: 'Definition created.'
          }
        }
      }
    },

    '/api/v1/property-set/psets/{link}/{libId}/{defId}': {

      get: {

        tags: ['Property Set'],
        security: [{ bearerAuth: [] }],

        summary: 'Get a property set instance for a link.',

        parameters: [
          { in: 'path', name: 'link', required: true, schema: { type: 'string' } },
          { in: 'path', name: 'libId', required: true, schema: { type: 'string' } },
          { in: 'path', name: 'defId', required: true, schema: { type: 'string' } }
        ],

        responses: {
          200: {
            description: 'Property set instance.'
          }
        }
      },

      patch: {

        tags: ['Property Set'],
        security: [{ bearerAuth: [] }],

        summary: 'Update a property set instance.',

        parameters: [
          { in: 'path', name: 'link', required: true, schema: { type: 'string' } },
          { in: 'path', name: 'libId', required: true, schema: { type: 'string' } },
          { in: 'path', name: 'defId', required: true, schema: { type: 'string' } }
        ],

        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { type: 'object' }
            }
          }
        },

        responses: {
          200: {
            description: 'Property set updated.'
          }
        }
      },

      delete: {

        tags: ['Property Set'],
        security: [{ bearerAuth: [] }],

        summary: 'Delete a property set instance.',

        parameters: [
          { in: 'path', name: 'link', required: true, schema: { type: 'string' } },
          { in: 'path', name: 'libId', required: true, schema: { type: 'string' } },
          { in: 'path', name: 'defId', required: true, schema: { type: 'string' } }
        ],

        responses: {
          200: {
            description: 'Property set deleted.'
          }
        }
      }
    },

    '/api/v1/property-set/psets/changeset': {

      post: {

        tags: ['Property Set'],
        security: [{ bearerAuth: [] }],

        summary: 'Apply a property-set changeset.',

        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { type: 'object' }
            }
          }
        },

        responses: {
          200: {
            description: 'Changeset response.'
          }
        }
      }
    },

    '/api/v1/property-set/psets/changeset/{changesetId}': {

      get: {

        tags: ['Property Set'],
        security: [{ bearerAuth: [] }],

        summary: 'Get the status of a Property Set changeset.',

        parameters: [{
          in: 'path',
          name: 'changesetId',
          required: true,
          schema: { type: 'string' }
        }],

        responses: {
          200: {
            description: 'Changeset status response.'
          },
          404: {
            description: 'Changeset was not found.'
          }
        }
      }
    },

    '/health': {

      get: {

        tags: ['Health'],
        security: [],

        summary: 'Health check',

        responses: {

          200: {
            description:
              'Server is healthy'
          }

        }

      }

    },

    '/api/pdf/extract-column-schedule': {

      post: {

        tags: ['PDF'],
        summary:
          'Extract column schedule from PDF',

        description:
          'Upload a Tekla structural column schedule PDF and extract normalized column schedule data.',

        security: [],

        requestBody: {

          required: true,

          content: {

            'multipart/form-data': {

              schema: {

                type: 'object',

                required: [
                  'file'
                ],

                properties: {

                  file: {

                    type: 'string',

                    format: 'binary',

                    description:
                      'PDF file containing the column schedule'

                  }

                }

              }

            }

          }

        },

        responses: {

          200: {

            description:
              'Column schedule extracted successfully',

            content: {

              'application/json': {

                schema: {

                  type: 'object',

                  properties: {

                    success: {
                      type: 'boolean'
                    },

                    file: {
                      type: 'string'
                    },

                    count: {
                      type: 'integer'
                    },

                    rows: {

                      type: 'array',

                      items: {

                        type: 'object',

                        properties: {

                          DetailMark: {
                            type: 'string'
                          },

                          StartStorey: {
                            type: 'string'
                          },

                          EndStorey: {
                            type: 'string'
                          },

                          Width: {
                            type: 'number'
                          },

                          Breadth: {
                            type: 'number'
                          },

                          BottomRebar: {
                            type: 'string'
                          },

                          TopRebar: {
                            type: 'string'
                          },

                          Stirrups: {
                            type: 'string'
                          },

                          Method: {
                            type: 'string'
                          }

                        }

                      }

                    }

                  }

                }

              }

            }

          },

          400: {

            description:
              'PDF file is missing'

          },

          500: {

            description:
              'PDF extraction failed'

          }

        }

      }

    },

    '/api/pdf/column-schedule-exporter': {

      post: {

        tags: ['PDF'],
        summary:
          'Upload a column schedule JSON file',

        description:
          'Accept a JSON file containing a column schedule payload, normalize the file content, and return the extracted row data for the exporter workflow.',

        security: [],

        requestBody: {

          required: true,

          content: {

            'multipart/form-data': {

              schema: {

                type: 'object',

                required: [
                  'file'
                ],

                properties: {

                  file: {

                    type: 'string',

                    format: 'binary',

                    description:
                      'JSON file containing the column schedule data'

                  }

                }

              }

            }

          }

        },

        responses: {

          200: {

            description:
              'JSON file accepted and processed successfully',

            content: {

              'application/json': {

                schema: {

                  type: 'object',

                  properties: {

                    success: {
                      type: 'boolean'
                    },

                    file: {
                      type: 'string'
                    },

                    count: {
                      type: 'integer'
                    },

                    rows: {
                      type: 'array'
                    },

                    data: {
                      type: 'object'
                    }

                  }

                }

              }

            }

          },

          400: {

            description:
              'JSON file is missing or invalid'

          }

        }

      }

    },

    '/api/pdf/coord-schedule-exporter': {

      post: {

        tags: ['PDF'],
        summary:
          'Upload a PDF coordinate JSON file and export Excel',

        description:
          'Accept a JSON payload produced by a PDF coordinate extraction, reconstruct the coordinate layout into an Excel workbook, and save the generated file on the server.',

        security: [],

        requestBody: {

          required: true,

          content: {

            'multipart/form-data': {

              schema: {

                type: 'object',

                required: [
                  'file'
                ],

                properties: {

                  file: {

                    type: 'string',

                    format: 'binary',

                    description:
                      'JSON file containing PDF coordinate data'

                  }

                }

              }

            }

          }

        },

        responses: {

          200: {

            description:
              'Coordinate JSON processed and Excel export created successfully',

            content: {

              'application/json': {

                schema: {

                  type: 'object',

                  properties: {

                    success: {
                      type: 'boolean'
                    },

                    file: {
                      type: 'string'
                    },

                    outputFile: {
                      type: 'string'
                    },

                    itemCount: {
                      type: 'integer'
                    },

                    xClusterCount: {
                      type: 'integer'
                    },

                    yRowCount: {
                      type: 'integer'
                    },

                    data: {
                      type: 'object'
                    }

                  }

                }

              }

            }

          },

          400: {

            description:
              'JSON file is missing or invalid'

          },

          500: {

            description:
              'Excel export failed'

          }

        }

      }

    },

    '/api/v1/auth/trimble/access-token': {
      get: {
        tags: ['Core'],
        summary: 'Get the current Trimble Connect access token',
        description: 'Returns the authenticated session access token and refreshes it if needed. The response contains a sensitive bearer credential; protect it and do not expose it publicly.',
        operationId: 'get_trimble_access_token_rest',
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: 'Trimble Connect access token and token metadata' },
          401: { description: 'Authentication required or no Trimble token is available' },
          500: { description: 'Token refresh failed' }
        }
      }
    },

    '/api/v1/users/me': {

      get: {

        tags: ['Core'],
        summary:
          'Get current Trimble Connect user',

        security: [
          {
            bearerAuth: []
          }
        ],

        responses: {

          200: {
            description:
              'Authenticated Trimble Connect user'
          },

          401: {
            description:
              'Authentication required'
          },

          500: {
            description:
              'Trimble API error'
          }

        }

      }

    },

    '/api/v1/regions': {

      get: {

        tags: ['Regions'],
        summary:
          'Get Trimble Connect regions',

        security: [
          {
            bearerAuth: []
          }
        ],

        responses: {

          200: {
            description:
              'Available Trimble Connect regions'
          },

          401: {
            description:
              'Authentication required'
          }

        }

      }

    },

    '/api/v1/projects': {

      get: {

        tags: ['Core'],
        summary:
          'Get Trimble Connect projects',

        security: [
          {
            bearerAuth: []
          }
        ],

        parameters: [

          {
            name:
              'fullyLoaded',

            in:
              'query',

            required:
              false,

            schema: {
              type: 'boolean'
            }
          }

        ],

        responses: {

          200: {
            description:
              'Projects retrieved successfully'
          },

          401: {
            description:
              'Authentication required'
          },

          500: {
            description:
              'Trimble API error'
          }

        }

      }

    },

    '/api/v1/projects/{projectId}': {

      get: {

        tags: ['Core'],
        summary:
          'Get a Trimble Connect project',

        security: [
          {
            bearerAuth: []
          }
        ],

        parameters: [

          {
            name:
              'projectId',

            in:
              'path',

            required:
              true,

            schema: {
              type: 'string'
            }
          }

        ],

        responses: {

          200: {
            description:
              'Project retrieved successfully'
          },

          401: {
            description:
              'Authentication required'
          },

          404: {
            description:
              'Project not found'
          }

        }

      }

    },

    '/api/v1/projects/{projectId}/folders': {

      get: {

        tags: ['Core'],
        summary:
          'Get project folders',

        security: [
          {
            bearerAuth: []
          }
        ],

        parameters: [

          {
            name:
              'projectId',

            in:
              'path',

            required:
              true,

            schema: {
              type: 'string'
            }
          }

        ],

        responses: {

          200: {
            description:
              'Folders retrieved successfully'
          }

        }

      },

      post: {

        tags: ['Core'],
        summary: 'Create a folder in a Trimble Connect project',
        security: [{ bearerAuth: [] }],

        parameters: [
          {
            name: 'projectId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          }
        ],

        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { type: 'object' }
            }
          }
        },

        responses: {
          201: {
            description: 'Folder created successfully'
          },
          401: {
            description: 'Authentication required'
          }
        }

      }

    },

    '/api/v1/projects/{projectId}/files': {

      get: {

        tags: ['Core'],
        summary:
          'Get project files',

        security: [
          {
            bearerAuth: []
          }
        ],

        parameters: [

          {
            name:
              'projectId',

            in:
              'path',

            required:
              true,

            schema: {
              type: 'string'
            }
          }

        ],

        responses: {

          200: {
            description:
              'Files retrieved successfully'
          }

        }

      }

    },

    '/api/v1/users/{userId}': {

      get: {

        tags: ['Core'],
        summary: 'Get a Trimble Connect user by id',
        security: [{ bearerAuth: [] }],

        parameters: [
          {
            name: 'userId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          }
        ],

        responses: {
          200: {
            description: 'User retrieved successfully'
          },
          401: {
            description: 'Authentication required'
          },
          404: {
            description: 'User not found'
          }
        }

      }

    },

    '/api/v1/projects/{projectId}/members': {

      get: {

        tags: ['Core'],
        summary: 'List members of a Trimble Connect project',
        security: [{ bearerAuth: [] }],

        parameters: [
          {
            name: 'projectId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          }
        ],

        responses: {
          200: {
            description: 'Members retrieved successfully'
          },
          401: {
            description: 'Authentication required'
          }
        }

      }

    },

    '/api/v1/folders/{folderId}': {

      get: {

        tags: ['Core'],
        summary: 'Get a Trimble Connect folder',
        security: [{ bearerAuth: [] }],

        parameters: [
          {
            name: 'folderId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          }
        ],

        responses: {
          200: {
            description: 'Folder retrieved successfully'
          },
          401: {
            description: 'Authentication required'
          }
        }

      },

      put: {

        tags: ['Core'],
        summary: 'Update a Trimble Connect folder',
        security: [{ bearerAuth: [] }],

        parameters: [
          {
            name: 'folderId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          }
        ],

        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { type: 'object' }
            }
          }
        },

        responses: {
          200: {
            description: 'Folder updated successfully'
          },
          401: {
            description: 'Authentication required'
          }
        }

      },

      delete: {

        tags: ['Core'],
        summary: 'Delete a Trimble Connect folder',
        security: [{ bearerAuth: [] }],

        parameters: [
          {
            name: 'folderId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          }
        ],

        responses: {
          200: {
            description: 'Folder deleted successfully'
          },
          401: {
            description: 'Authentication required'
          }
        }

      }

    },

    '/api/v1/folders/{folderId}/folders': {

      get: {

        tags: ['Core'],
        summary: 'List subfolders of a Trimble Connect folder',
        security: [{ bearerAuth: [] }],

        parameters: [
          {
            name: 'folderId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          }
        ],

        responses: {
          200: {
            description: 'Subfolders retrieved successfully'
          },
          401: {
            description: 'Authentication required'
          }
        }

      }

    },

    '/api/v1/folders/{folderId}/files': {

      get: {

        tags: ['Core'],
        summary: 'List files inside a Trimble Connect folder',
        security: [{ bearerAuth: [] }],

        parameters: [
          {
            name: 'folderId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          }
        ],

        responses: {
          200: {
            description: 'Files retrieved successfully'
          },
          401: {
            description: 'Authentication required'
          }
        }

      }

    },

    '/api/v1/files/{fileId}': {

      get: {

        tags: ['Core'],
        summary: 'Get a Trimble Connect file',
        security: [{ bearerAuth: [] }],

        parameters: [
          {
            name: 'fileId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          }
        ],

        responses: {
          200: {
            description: 'File retrieved successfully'
          },
          401: {
            description: 'Authentication required'
          }
        }

      },

      put: {

        tags: ['Core'],
        summary: 'Update a Trimble Connect file',
        security: [{ bearerAuth: [] }],

        parameters: [
          {
            name: 'fileId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          }
        ],

        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { type: 'object' }
            }
          }
        },

        responses: {
          200: {
            description: 'File updated successfully'
          },
          401: {
            description: 'Authentication required'
          }
        }

      },

      delete: {

        tags: ['Core'],
        summary: 'Delete a Trimble Connect file',
        security: [{ bearerAuth: [] }],

        parameters: [
          {
            name: 'fileId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          }
        ],

        responses: {
          200: {
            description: 'File deleted successfully'
          },
          401: {
            description: 'Authentication required'
          }
        }

      }

    },

    '/api/v1/files/{fileId}/versions': {

      get: {

        tags: ['Core'],
        summary: 'List versions of a Trimble Connect file',
        security: [{ bearerAuth: [] }],

        parameters: [
          {
            name: 'fileId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          }
        ],

        responses: {
          200: {
            description: 'Versions retrieved successfully'
          },
          401: {
            description: 'Authentication required'
          }
        }

      },

      post: {

        tags: ['Core'],
        summary: 'Upload a new version of a Trimble Connect file',
        security: [{ bearerAuth: [] }],

        parameters: [
          {
            name: 'fileId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          }
        ],

        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { type: 'object' }
            }
          }
        },

        responses: {
          201: {
            description: 'Version created successfully'
          },
          401: {
            description: 'Authentication required'
          }
        }

      }

    },

    '/api/v1/projects/{projectId}/todos': {

      get: {

        tags: ['Organizer'],
        summary: 'List todos for a Trimble Connect project',
        security: [{ bearerAuth: [] }],

        parameters: [
          {
            name: 'projectId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          }
        ],

        responses: {
          200: {
            description: 'Todos retrieved successfully'
          },
          401: {
            description: 'Authentication required'
          }
        }

      },

      post: {

        tags: ['Organizer'],
        summary: 'Create a todo in a Trimble Connect project',
        security: [{ bearerAuth: [] }],

        parameters: [
          {
            name: 'projectId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          }
        ],

        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { type: 'object' }
            }
          }
        },

        responses: {
          201: {
            description: 'Todo created successfully'
          },
          401: {
            description: 'Authentication required'
          }
        }

      }

    },

    '/api/v1/todos/{todoId}': {

      get: {

        tags: ['Organizer'],
        summary: 'Get a Trimble Connect todo',
        security: [{ bearerAuth: [] }],

        parameters: [
          {
            name: 'todoId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          }
        ],

        responses: {
          200: {
            description: 'Todo retrieved successfully'
          },
          401: {
            description: 'Authentication required'
          }
        }

      },

      put: {

        tags: ['Organizer'],
        summary: 'Update a Trimble Connect todo',
        security: [{ bearerAuth: [] }],

        parameters: [
          {
            name: 'todoId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          }
        ],

        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { type: 'object' }
            }
          }
        },

        responses: {
          200: {
            description: 'Todo updated successfully'
          },
          401: {
            description: 'Authentication required'
          }
        }

      },

      delete: {

        tags: ['Organizer'],
        summary: 'Delete a Trimble Connect todo',
        security: [{ bearerAuth: [] }],

        parameters: [
          {
            name: 'todoId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          }
        ],

        responses: {
          200: {
            description: 'Todo deleted successfully'
          },
          401: {
            description: 'Authentication required'
          }
        }

      }

    },

    '/api/v1/projects/{projectId}/views': {

      get: {

        tags: ['Organizer'],
        summary: 'List saved views for a Trimble Connect project',
        security: [{ bearerAuth: [] }],

        parameters: [
          {
            name: 'projectId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          }
        ],

        responses: {
          200: {
            description: 'Views retrieved successfully'
          },
          401: {
            description: 'Authentication required'
          }
        }

      },

      post: {

        tags: ['Organizer'],
        summary: 'Create a saved view in a Trimble Connect project',
        security: [{ bearerAuth: [] }],

        parameters: [
          {
            name: 'projectId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          }
        ],

        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { type: 'object' }
            }
          }
        },

        responses: {
          201: {
            description: 'View created successfully'
          },
          401: {
            description: 'Authentication required'
          }
        }

      }

    },

    '/api/v1/views/{viewId}': {

      get: {

        tags: ['Organizer'],
        summary: 'Get a Trimble Connect saved view',
        security: [{ bearerAuth: [] }],

        parameters: [
          {
            name: 'viewId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          }
        ],

        responses: {
          200: {
            description: 'View retrieved successfully'
          },
          401: {
            description: 'Authentication required'
          }
        }

      }

    },

    '/api/v1/projects/{projectId}/search': {

      get: {

        tags: ['Core'],
        summary: 'Search within a Trimble Connect project',
        security: [{ bearerAuth: [] }],

        parameters: [
          {
            name: 'projectId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          },
          {
            name: 'query',
            in: 'query',
            required: false,
            schema: { type: 'string' }
          }
        ],

        responses: {
          200: {
            description: 'Search results retrieved successfully'
          },
          401: {
            description: 'Authentication required'
          }
        }

      }

    },

    '/api/v1/projects/{projectId}/models/{modelId}': {

      get: {

        tags: ['Model'],
        summary: 'Get a Trimble Connect model',
        security: [{ bearerAuth: [] }],

        parameters: [
          {
            name: 'projectId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          },
          {
            name: 'modelId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          }
        ],

        responses: {
          200: {
            description: 'Model retrieved successfully'
          },
          401: {
            description: 'Authentication required'
          }
        }

      }

    },

    '/api/v1/projects/{projectId}/models/{modelId}/entities': {

      get: {

        tags: ['Model'],
        summary: 'List entities in a Trimble Connect model',
        security: [{ bearerAuth: [] }],

        parameters: [
          {
            name: 'projectId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          },
          {
            name: 'modelId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          }
        ],

        responses: {
          200: {
            description: 'Entities retrieved successfully'
          },
          401: {
            description: 'Authentication required'
          }
        }

      }

    },

    '/api/v1/projects/{projectId}/groups': {

      get: {

        tags: ['ModelFeature'],
        summary: 'List groups (model feature sets) for a Trimble Connect project',
        security: [{ bearerAuth: [] }],

        parameters: [
          {
            name: 'projectId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          }
        ],

        responses: {
          200: {
            description: 'Groups retrieved successfully'
          },
          401: {
            description: 'Authentication required'
          }
        }

      }

    },

    '/api/v1/projects/{projectId}/groups/{groupId}': {

      get: {

        tags: ['ModelFeature'],
        summary: 'Get a single group (model feature set) for a Trimble Connect project',
        security: [{ bearerAuth: [] }],

        parameters: [
          {
            name: 'projectId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          },
          {
            name: 'groupId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          }
        ],

        responses: {
          200: {
            description: 'Group retrieved successfully'
          },
          401: {
            description: 'Authentication required'
          }
        }

      }

    },

    '/api/v1/projects/{projectId}/issues': {

      get: {

        tags: ['Issues'],
        summary: 'List issues (BCF topics) for a Trimble Connect project',
        security: [{ bearerAuth: [] }],

        parameters: [
          {
            name: 'projectId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          }
        ],

        responses: {
          200: {
            description: 'Issues retrieved successfully'
          },
          401: {
            description: 'Authentication required'
          }
        }

      },

      post: {

        tags: ['Issues'],
        summary: 'Create an issue (BCF topic) in a Trimble Connect project',
        security: [{ bearerAuth: [] }],

        parameters: [
          {
            name: 'projectId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          }
        ],

        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { type: 'object' }
            }
          }
        },

        responses: {
          201: {
            description: 'Issue created successfully'
          },
          401: {
            description: 'Authentication required'
          }
        }

      }

    },

    '/api/v1/projects/{projectId}/issues/{topicId}': {

      get: {

        tags: ['Issues'],
        summary: 'Get an issue (BCF topic) by id',
        security: [{ bearerAuth: [] }],

        parameters: [
          {
            name: 'projectId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          },
          {
            name: 'topicId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          }
        ],

        responses: {
          200: {
            description: 'Issue retrieved successfully'
          },
          401: {
            description: 'Authentication required'
          }
        }

      },

      put: {

        tags: ['Issues'],
        summary: 'Update an issue (BCF topic)',
        security: [{ bearerAuth: [] }],

        parameters: [
          {
            name: 'projectId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          },
          {
            name: 'topicId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          }
        ],

        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { type: 'object' }
            }
          }
        },

        responses: {
          200: {
            description: 'Issue updated successfully'
          },
          401: {
            description: 'Authentication required'
          }
        }

      }

    },

    '/api/v1/projects/{projectId}/issues/{topicId}/comments': {

      get: {

        tags: ['Issues'],
        summary: 'List comments on an issue',
        security: [{ bearerAuth: [] }],

        parameters: [
          {
            name: 'projectId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          },
          {
            name: 'topicId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          }
        ],

        responses: {
          200: {
            description: 'Comments retrieved successfully'
          },
          401: {
            description: 'Authentication required'
          }
        }

      },

      post: {

        tags: ['Issues'],
        summary: 'Add a comment to an issue',
        security: [{ bearerAuth: [] }],

        parameters: [
          {
            name: 'projectId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          },
          {
            name: 'topicId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          }
        ],

        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { type: 'object' }
            }
          }
        },

        responses: {
          201: {
            description: 'Comment created successfully'
          },
          401: {
            description: 'Authentication required'
          }
        }

      }

    },

    '/api/v1/projects/{projectId}/issues/{topicId}/comments/{commentId}': {

      get: {

        tags: ['Issues'],
        summary: 'Get a single comment on an issue',
        security: [{ bearerAuth: [] }],

        parameters: [
          {
            name: 'projectId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          },
          {
            name: 'topicId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          },
          {
            name: 'commentId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          }
        ],

        responses: {
          200: {
            description: 'Comment retrieved successfully'
          },
          401: {
            description: 'Authentication required'
          }
        }

      },

      put: {

        tags: ['Issues'],
        summary: 'Update a comment on an issue',
        security: [{ bearerAuth: [] }],

        parameters: [
          {
            name: 'projectId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          },
          {
            name: 'topicId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          },
          {
            name: 'commentId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          }
        ],

        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { type: 'object' }
            }
          }
        },

        responses: {
          200: {
            description: 'Comment updated successfully'
          },
          401: {
            description: 'Authentication required'
          }
        }

      },

      delete: {

        tags: ['Issues'],
        summary: 'Delete a comment on an issue',
        security: [{ bearerAuth: [] }],

        parameters: [
          {
            name: 'projectId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          },
          {
            name: 'topicId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          },
          {
            name: 'commentId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          }
        ],

        responses: {
          200: {
            description: 'Comment deleted successfully'
          },
          401: {
            description: 'Authentication required'
          }
        }

      }

    },

    '/api/v1/projects/{projectId}/issues/{topicId}/viewpoints': {

      get: {

        tags: ['Issues'],
        summary: 'List viewpoints on an issue',
        security: [{ bearerAuth: [] }],

        parameters: [
          {
            name: 'projectId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          },
          {
            name: 'topicId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          }
        ],

        responses: {
          200: {
            description: 'Viewpoints retrieved successfully'
          },
          401: {
            description: 'Authentication required'
          }
        }

      },

      post: {

        tags: ['Issues'],
        summary: 'Add a viewpoint to an issue',
        security: [{ bearerAuth: [] }],

        parameters: [
          {
            name: 'projectId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          },
          {
            name: 'topicId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          }
        ],

        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { type: 'object' }
            }
          }
        },

        responses: {
          201: {
            description: 'Viewpoint created successfully'
          },
          401: {
            description: 'Authentication required'
          }
        }

      }

    },

    '/api/v1/projects/{projectId}/issues/{topicId}/viewpoints/{viewpointId}': {

      get: {

        tags: ['Issues'],
        summary: 'Get a single viewpoint on an issue',
        security: [{ bearerAuth: [] }],

        parameters: [
          {
            name: 'projectId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          },
          {
            name: 'topicId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          },
          {
            name: 'viewpointId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          }
        ],

        responses: {
          200: {
            description: 'Viewpoint retrieved successfully'
          },
          401: {
            description: 'Authentication required'
          }
        }

      },

      delete: {

        tags: ['Issues'],
        summary: 'Delete a viewpoint from an issue',
        security: [{ bearerAuth: [] }],

        parameters: [
          {
            name: 'projectId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          },
          {
            name: 'topicId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          },
          {
            name: 'viewpointId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          }
        ],

        responses: {
          200: {
            description: 'Viewpoint deleted successfully'
          },
          401: {
            description: 'Authentication required'
          }
        }

      }

    },

    '/api/v1/projects/{projectId}/issues/{topicId}/viewpoints/{viewpointId}/snapshot': {

      get: {

        tags: ['Issues'],
        summary: 'Get the snapshot image for an issue viewpoint',
        security: [{ bearerAuth: [] }],

        parameters: [
          {
            name: 'projectId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          },
          {
            name: 'topicId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          },
          {
            name: 'viewpointId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          }
        ],

        responses: {
          200: {
            description: 'Snapshot retrieved successfully'
          },
          401: {
            description: 'Authentication required'
          }
        }

      }

    },

    '/api/v1/projects/{projectId}/issues/{topicId}/viewpoints/{viewpointId}/bitmaps/{bitmapId}': {

      get: {

        tags: ['Issues'],
        summary: 'Get a bitmap image referenced by an issue viewpoint',
        security: [{ bearerAuth: [] }],

        parameters: [
          {
            name: 'projectId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          },
          {
            name: 'topicId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          },
          {
            name: 'viewpointId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          },
          {
            name: 'bitmapId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          }
        ],

        responses: {
          200: {
            description: 'Bitmap retrieved successfully'
          },
          401: {
            description: 'Authentication required'
          }
        }

      }

    },

    '/api/v1/projects/{projectId}/issues/{topicId}/document-references': {

      get: {

        tags: ['Issues'],
        summary: 'List document references attached to an issue',
        security: [{ bearerAuth: [] }],

        parameters: [
          {
            name: 'projectId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          },
          {
            name: 'topicId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          }
        ],

        responses: {
          200: {
            description: 'Document references retrieved successfully'
          },
          401: {
            description: 'Authentication required'
          }
        }

      },

      post: {

        tags: ['Issues'],
        summary: 'Attach a document reference to an issue',
        security: [{ bearerAuth: [] }],

        parameters: [
          {
            name: 'projectId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          },
          {
            name: 'topicId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          }
        ],

        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { type: 'object' }
            }
          }
        },

        responses: {
          201: {
            description: 'Document reference created successfully'
          },
          401: {
            description: 'Authentication required'
          }
        }

      }

    },

    '/api/v1/projects/{projectId}/issues/{topicId}/document-references/{documentReferenceId}': {

      get: {

        tags: ['Issues'],
        summary: 'Get a single document reference attached to an issue',
        security: [{ bearerAuth: [] }],

        parameters: [
          {
            name: 'projectId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          },
          {
            name: 'topicId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          },
          {
            name: 'documentReferenceId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          }
        ],

        responses: {
          200: {
            description: 'Document reference retrieved successfully'
          },
          401: {
            description: 'Authentication required'
          }
        }

      },

      put: {

        tags: ['Issues'],
        summary: 'Update a document reference attached to an issue',
        security: [{ bearerAuth: [] }],

        parameters: [
          {
            name: 'projectId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          },
          {
            name: 'topicId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          },
          {
            name: 'documentReferenceId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          }
        ],

        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { type: 'object' }
            }
          }
        },

        responses: {
          200: {
            description: 'Document reference updated successfully'
          },
          401: {
            description: 'Authentication required'
          }
        }

      },

      delete: {

        tags: ['Issues'],
        summary: 'Remove a document reference from an issue',
        security: [{ bearerAuth: [] }],

        parameters: [
          {
            name: 'projectId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          },
          {
            name: 'topicId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          },
          {
            name: 'documentReferenceId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          }
        ],

        responses: {
          200: {
            description: 'Document reference deleted successfully'
          },
          401: {
            description: 'Authentication required'
          }
        }

      }

    },

    '/api/v1/projects/{projectId}/issues/{topicId}/related-topics': {

      get: {

        tags: ['Issues'],
        summary: 'List issues related to an issue',
        security: [{ bearerAuth: [] }],

        parameters: [
          {
            name: 'projectId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          },
          {
            name: 'topicId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          }
        ],

        responses: {
          200: {
            description: 'Related issues retrieved successfully'
          },
          401: {
            description: 'Authentication required'
          }
        }

      },

      put: {

        tags: ['Issues'],
        summary: 'Set the issues related to an issue',
        security: [{ bearerAuth: [] }],

        parameters: [
          {
            name: 'projectId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          },
          {
            name: 'topicId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          }
        ],

        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { type: 'object' }
            }
          }
        },

        responses: {
          200: {
            description: 'Related issues updated successfully'
          },
          401: {
            description: 'Authentication required'
          }
        }

      }

    },

    '/api/v1/bcf/projects': {

      get: {

        tags: ['Issues'],
        summary: 'List projects visible to the BCF issues service',
        security: [{ bearerAuth: [] }],

        responses: {
          200: {
            description: 'BCF projects retrieved successfully'
          },
          401: {
            description: 'Authentication required'
          }
        }

      }

    },

    '/api/v1/projects/{projectId}/issue-extensions': {

      get: {

        tags: ['Issues'],
        summary: 'Get the BCF extensions schema (types, statuses, priorities) for a project',
        security: [{ bearerAuth: [] }],

        parameters: [
          {
            name: 'projectId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          }
        ],

        responses: {
          200: {
            description: 'Extensions schema retrieved successfully'
          },
          401: {
            description: 'Authentication required'
          }
        }

      }

    },

    '/api/v1/projects/{projectId}/issue-documents': {

      get: {

        tags: ['Issues'],
        summary: 'List documents available to reference from issues',
        security: [{ bearerAuth: [] }],

        parameters: [
          {
            name: 'projectId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          }
        ],

        responses: {
          200: {
            description: 'Documents retrieved successfully'
          },
          401: {
            description: 'Authentication required'
          }
        }

      }

    },

    '/api/v1/projects/{projectId}/issue-documents/{documentId}': {

      get: {

        tags: ['Issues'],
        summary: 'Get a single document available to reference from issues',
        security: [{ bearerAuth: [] }],

        parameters: [
          {
            name: 'projectId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          },
          {
            name: 'documentId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          }
        ],

        responses: {
          200: {
            description: 'Document retrieved successfully'
          },
          401: {
            description: 'Authentication required'
          }
        }

      }

    },

    '/api/v1/bcf/version': {

      get: {

        tags: ['Issues'],
        summary: 'Get the BCF API version supported by the issues service',
        security: [{ bearerAuth: [] }],

        responses: {
          200: {
            description: 'BCF version retrieved successfully'
          },
          401: {
            description: 'Authentication required'
          }
        }

      }

    }

  }

};


// ==========================================
// DYNAMIC SWAGGER DOCUMENT
// ==========================================

export async function getSwaggerDocument() {

  const doc = structuredClone(swaggerDocument);

  for (const route of statusSharingRestOperations) {
    const parameters = [
      ...[...route.path.matchAll(/\{([^}]+)\}/g)].map(([, name]) => ({
        name,
        in: 'path',
        required: true,
        schema: { type: 'string' }
      })),
      ...Object.entries(route.query || {}).map(([name, type]) => ({
        name,
        in: 'query',
        required: false,
        schema: typeof type === 'string' ? { type } : type
      }))
    ];

    const operation = {
      tags: ['Status Sharing'],
      summary: route.summary,
      operationId: route.operationId,
      security: [{ bearerAuth: [] }],
      ...(parameters.length ? { parameters } : {}),
      ...(route.body
        ? {
            requestBody: {
              required: true,
              content: {
                'application/json': {
                  schema: route.body === 'array'
                    ? { type: 'array', items: { type: 'object' } }
                    : { type: 'object' }
                }
              }
            }
          }
        : {}),
      responses: {
        [route.created ? 201 : 200]: {
          description: route.created ? 'Resource created successfully' : 'Request completed successfully'
        },
        401: { description: 'Authentication required' },
        500: { description: 'Status Sharing API request failed' }
      }
    };

    doc.paths[route.path] ||= {};
    doc.paths[route.path][route.method] = operation;
  }

  const tools = await getDefinitions();

  for (const tool of tools.filter(({ name }) => name.startsWith('tsd_'))) {
    const inputSchema = tool.inputSchema || {
      type: 'object',
      properties: {}
    };
    const toolPath = `/api/mcp/tsd/${tool.name.slice('tsd_'.length)}`;

    doc.paths[toolPath] = {
      post: {
        tags: ['TSD'],
        summary: tool.description || `Execute ${tool.name}`,
        description: tool.description || `Execute TSD MCP tool: ${tool.name}`,
        operationId: `${tool.name}_rest`,
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': { schema: inputSchema }
          }
        },
        responses: {
          200: { description: 'TSD MCP tool result' },
          401: { description: 'Authentication required' },
          500: { description: 'TSD tool execution failed' }
        }
      }
    };
  }

  // ==========================================
  // SKETCHUP LIVE + FALLBACK TOOLS
  // ==========================================

  const liveSketchupTools = new Map(
    tools
      .filter((tool) => tool.name.startsWith('sketchup_'))
      .map((tool) => [tool.name, tool])
  );

  const sketchupTools = [
    ...sketchupFallbackDefinitions.map((tool) =>
      liveSketchupTools.get(tool.name) || tool
    ),
    ...tools.filter(
      (tool) =>
        tool.name.startsWith('sketchup_') &&
        !sketchupFallbackDefinitions.some(
          (fallback) => fallback.name === tool.name
        )
    )
  ];

  // ==========================================
  // TEKLA LIVE + FALLBACK TOOLS
  // ==========================================

  const liveTeklaTools = new Map(
    tools
      .filter((tool) => tool.name.startsWith('tekla_'))
      .map((tool) => [tool.name, tool])
  );

  const teklaTools = [
    ...completeTeklaFallbackDefinitions.map((tool) =>
      liveTeklaTools.get(tool.name) || tool
    ),
    ...tools.filter(
      (tool) =>
        tool.name.startsWith('tekla_') &&
        !completeTeklaFallbackDefinitions.some(
          (fallback) => fallback.name === tool.name
        )
    )
  ];

  // IMPORTANT:
  // This must be inside console.log().
  // Do NOT put the template literal by itself.
  console.log(
    `[Swagger] Building document with ${tools.length} live tools and ${sketchupTools.length} SketchUp tools and ${teklaTools.length} Tekla tools`
  );

  // ==========================================
  // SKETCHUP TOOLS
  // ==========================================

  for (const tool of sketchupTools) {

    const toolName = tool.name;

    const inputSchema =
      tool.inputSchema || {
        type: 'object',
        properties: {}
      };

    console.log(
      `[Swagger] Adding SketchUp tool: ${toolName}`
    );

    doc.paths[`/api/mcp/tools/${toolName}`] = {
      post: {
        tags: ['SketchUp'],

        summary:
          tool.description ||
          `Execute ${toolName}`,

        description:
          tool.description ||
          `Execute SketchUp MCP tool: ${toolName}`,

        operationId: toolName,

        security: [
          {
            bearerAuth: []
          }
        ],

        requestBody: {
          required: true,

          content: {
            'application/json': {
              schema: inputSchema
            }
          }
        },

        responses: {
          200: {
            description: 'SketchUp MCP tool result',

            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  additionalProperties: true
                }
              }
            }
          },

          401: {
            description: 'Authentication required'
          },

          500: {
            description: 'SketchUp tool execution failed'
          },

          503: {
            description: 'SketchUp application is unavailable'
          }
        }
      }
    };
  }

  // ==========================================
  // TEKLA TOOLS
  // ==========================================

  for (const tool of teklaTools) {

    const toolName = tool.name;

    const inputSchema =
      tool.inputSchema || {
        type: 'object',
        properties: {}
      };

    console.log(
      `[Swagger] Adding Tekla tool: ${toolName}`
    );

    doc.paths[`/api/mcp/tools/${toolName}`] = {
      post: {
        tags: ['Tekla'],

        summary:
          tool.description ||
          `Execute ${toolName}`,

        description:
          tool.description ||
          `Execute Tekla Structures MCP tool: ${toolName}`,

        operationId: toolName,

        security: [
          {
            bearerAuth: []
          }
        ],

        requestBody: {
          required: true,

          content: {
            'application/json': {
              schema: inputSchema
            }
          }
        },

        responses: {
          200: {
            description: 'Tekla Structures MCP tool result',

            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  additionalProperties: true
                }
              }
            }
          },

          401: {
            description: 'Authentication required'
          },

          500: {
            description: 'Tekla Structures tool execution failed'
          },

          503: {
            description:
              'Tekla Bridge or Tekla Structures is unavailable'
          }
        }
      }
    };
  }

  const validateModelTool = teklaTools.find(
    ({ name }) => name === 'tekla_validate_model'
  );
  doc.paths['/api/mcp/tekla/model/validate'] = {
    get: {
      tags: ['Tekla'],
      summary: validateModelTool?.description || 'Validate the Tekla model',
      description: validateModelTool?.description || 'Validate the Tekla model connection and parts.',
      operationId: 'tekla_validate_model_rest',
      security: [{ bearerAuth: [] }],
      responses: {
        200: { description: 'Tekla model validation result' },
        401: { description: 'Authentication required' },
        500: { description: 'Tekla model validation failed' },
        503: { description: 'Tekla Bridge or Tekla Structures is unavailable' }
      }
    }
  };

  for (const route of teklaActionRoutes) {
    const tool = teklaTools.find(({ name }) => name === route.toolName);
    const inputSchema = tool?.inputSchema || {
      type: 'object',
      properties: {}
    };

    const method = route.method || 'post';
    const operation = {
      tags: ['Tekla'],
      summary: tool?.description || `Execute ${route.toolName}`,
      description: tool?.description || `Execute Tekla tool: ${route.toolName}`,
      operationId: `${route.toolName}_rest`,
      security: [{ bearerAuth: [] }],
      ...(
        method === 'get'
          ? {}
          : {
            requestBody: {
              required: true,
              content: {
                'application/json': {
                  schema: inputSchema
                }
              }
            }
          }
      ),
      responses: {
        200: { description: 'Tekla tool result' },
        401: { description: 'Authentication required' },
        500: { description: 'Tekla tool execution failed' },
        503: { description: 'Tekla Bridge or Tekla Structures is unavailable' }
      }
    };

    doc.paths[route.path] = {
      [method]: operation
    };
  }

  // ==========================================
  // ALL OTHER MCP TOOLS
  // ==========================================
  //
  // Exclude SketchUp AND Tekla because those tools
  // have already been documented above with their
  // dedicated Swagger tags.

  const otherTools = tools.filter(
    (tool) =>
      !tool.name.startsWith('sketchup_') &&
      !tool.name.startsWith('tekla_')
  );

  for (const tool of otherTools) {

    const toolName = tool.name;
    const path = `/api/mcp/tools/${toolName}`;

    if (doc.paths[path]) {
      continue;
    }

    const inputSchema =
      tool.inputSchema || {
        type: 'object',
        properties: {}
      };

      const tag =
        toolName.startsWith('tsd_')
        ? 'TSD'
        : toolName === 'run_python_test'
        ? 'Python'
        : toolName === 'send_whatsapp_message'
        ? 'WhatsApp'
        : toolName === 'send_telegram_message'
          ? 'Telegram'
        : toolName === 'send_resend_email'
          ? 'Email'
        : toolName === 'extract_tender_project'
          ? 'PDF'
        : toolName.includes('dxf')
          ? 'DXF'
        : toolName === 'model_tender_project_in_sketchup'
          ? 'SketchUp'
        : toolName.includes('property_set')
        ? 'Property Set'
        : toolName.startsWith('workspace_')
          ? 'Workspace'
        : toolName.startsWith('status_sharing_')
          ? 'Status Sharing'
        : toolName.includes('schedule') ||
            toolName.includes('pdf')
          ? 'PDF'
          : toolName.includes('issue') ||
              toolName.includes('bcf')
            ? 'Issues'
            : 'Core';

    doc.paths[path] = {
      post: {
        tags: [tag],

        summary:
          tool.description ||
          `Execute ${toolName}`,

        description:
          tool.description ||
          `Execute MCP tool: ${toolName}`,

        operationId: toolName,

        security: [
          {
            bearerAuth: []
          }
        ],

        requestBody: {
          required: false,

          content: {
            'application/json': {
              schema: inputSchema
            }
          }
        },

        responses: {
          200: {
            description: 'MCP tool result',

            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  additionalProperties: true
                }
              }
            }
          },

          401: {
            description: 'Authentication required'
          },

          500: {
            description: 'MCP tool execution failed'
          }
        }
      }
    };
  }

  console.log(
    `[Swagger] Final paths: ${Object.keys(doc.paths).length}`
  );

  console.log(
    `[Swagger] SketchUp tools documented: ${sketchupTools.length}`
  );

  console.log(
    `[Swagger] Tekla tools documented: ${teklaTools.length}`
  );

  return doc;
}
