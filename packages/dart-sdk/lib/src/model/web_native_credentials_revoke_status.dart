//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'web_native_credentials_revoke_status.g.dart';

class WebNativeCredentialsRevokeStatus extends EnumClass {
  @BuiltValueEnumConst(wireName: r'REVOKED')
  static const WebNativeCredentialsRevokeStatus REVOKED = _$REVOKED;

  static Serializer<WebNativeCredentialsRevokeStatus> get serializer =>
      _$webNativeCredentialsRevokeStatusSerializer;

  const WebNativeCredentialsRevokeStatus._(String name) : super(name);

  static BuiltSet<WebNativeCredentialsRevokeStatus> get values => _$values;
  static WebNativeCredentialsRevokeStatus valueOf(String name) =>
      _$valueOf(name);
}

/// Optionally, enum_class can generate a mixin to go with your enum for use
/// with Angular. It exposes your enum constants as getters. So, if you mix it
/// in to your Dart component class, the values become available to the
/// corresponding Angular template.
///
/// Trigger mixin generation by writing a line like this one next to your enum.
abstract class WebNativeCredentialsRevokeStatusMixin = Object
    with _$WebNativeCredentialsRevokeStatusMixin;
