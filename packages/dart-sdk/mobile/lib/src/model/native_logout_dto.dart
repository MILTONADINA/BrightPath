//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// OpenAPI Generator 7.20.0 conservatively imports collection/JSON helpers
// for schemas that do not always use them. Generated sources stay strict for
// every behavioral diagnostic while acknowledging those generator-owned
// imports.
// ignore_for_file: unused_element, unused_import

import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'native_logout_dto.g.dart';

/// NativeLogoutDto
///
/// Properties:
/// * [sessionId] - Backend session id returned by native bind.
@BuiltValue()
abstract class NativeLogoutDto
    implements Built<NativeLogoutDto, NativeLogoutDtoBuilder> {
  /// Backend session id returned by native bind.
  @BuiltValueField(wireName: r'sessionId')
  String get sessionId;

  NativeLogoutDto._();

  factory NativeLogoutDto([void updates(NativeLogoutDtoBuilder b)]) =
      _$NativeLogoutDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(NativeLogoutDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<NativeLogoutDto> get serializer =>
      _$NativeLogoutDtoSerializer();
}

class _$NativeLogoutDtoSerializer
    implements PrimitiveSerializer<NativeLogoutDto> {
  @override
  final Iterable<Type> types = const [NativeLogoutDto, _$NativeLogoutDto];

  @override
  final String wireName = r'NativeLogoutDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    NativeLogoutDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'sessionId';
    yield serializers.serialize(
      object.sessionId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    NativeLogoutDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required NativeLogoutDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'sessionId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.sessionId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  NativeLogoutDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = NativeLogoutDtoBuilder();
    final serializedList = (serialized as Iterable<Object?>).toList();
    final unhandled = <Object?>[];
    _deserializeProperties(
      serializers,
      serialized,
      specifiedType: specifiedType,
      serializedList: serializedList,
      unhandled: unhandled,
      result: result,
    );
    return result.build();
  }
}
