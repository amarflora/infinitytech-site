"""Exports the object "Infinity sculpture" from the open scene as glTF binary (selected only, modifiers applied, +Y up).
   Blender -b infinity-sculpture-export.blend -P export_glb.py -- infinity-sculpture.glb"""
import bpy, sys, os
out = os.path.abspath(sys.argv[sys.argv.index('--') + 1])
ob = bpy.data.objects.get('Infinity sculpture')
for o in bpy.context.scene.objects: o.select_set(False)
ob.select_set(True); bpy.context.view_layer.objects.active = ob
me = ob.data; print('MESH', len(me.vertices), 'vertices', len(me.polygons), 'faces', 'smooth', all(p.use_smooth for p in me.polygons))
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, export_apply=True, export_yup=True)
print('GLB', out, os.path.getsize(out))
