//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'web_native_credentials_surface.g.dart';

class WebNativeCredentialsSurface extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PORTAL')
  static const WebNativeCredentialsSurface PORTAL = _$PORTAL;
  @BuiltValueEnumConst(wireName: r'DEVICE')
  static const WebNativeCredentialsSurface DEVICE = _$DEVICE;

  static Serializer<WebNativeCredentialsSurface> get serializer =>
      _$webNativeCredentialsSurfaceSerializer;

  const WebNativeCredentialsSurface._(String name) : super(name);

  static BuiltSet<WebNativeCredentialsSurface> get values => _$values;
  static WebNativeCredentialsSurface valueOf(String name) => _$valueOf(name);
}

/// Optionally, enum_class can generate a mixin to go with your enum for use
/// with Angular. It exposes your enum constants as getters. So, if you mix it
/// in to your Dart component class, the values become available to the
/// corresponding Angular template.
///
/// Trigger mixin generation by writing a line like this one next to your enum.
abstract class WebNativeCredentialsSurfaceMixin = Object
    with _$WebNativeCredentialsSurfaceMixin;
