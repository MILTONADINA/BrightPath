//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'web_native_credentials_device_class.g.dart';

class WebNativeCredentialsDeviceClass extends EnumClass {
  @BuiltValueEnumConst(wireName: r'DESKTOP')
  static const WebNativeCredentialsDeviceClass DESKTOP = _$DESKTOP;
  @BuiltValueEnumConst(wireName: r'MOBILE')
  static const WebNativeCredentialsDeviceClass MOBILE = _$MOBILE;
  @BuiltValueEnumConst(wireName: r'TABLET')
  static const WebNativeCredentialsDeviceClass TABLET = _$TABLET;
  @BuiltValueEnumConst(wireName: r'UNKNOWN')
  static const WebNativeCredentialsDeviceClass UNKNOWN = _$UNKNOWN;

  static Serializer<WebNativeCredentialsDeviceClass> get serializer =>
      _$webNativeCredentialsDeviceClassSerializer;

  const WebNativeCredentialsDeviceClass._(String name) : super(name);

  static BuiltSet<WebNativeCredentialsDeviceClass> get values => _$values;
  static WebNativeCredentialsDeviceClass valueOf(String name) =>
      _$valueOf(name);
}

/// Optionally, enum_class can generate a mixin to go with your enum for use
/// with Angular. It exposes your enum constants as getters. So, if you mix it
/// in to your Dart component class, the values become available to the
/// corresponding Angular template.
///
/// Trigger mixin generation by writing a line like this one next to your enum.
abstract class WebNativeCredentialsDeviceClassMixin = Object
    with _$WebNativeCredentialsDeviceClassMixin;
