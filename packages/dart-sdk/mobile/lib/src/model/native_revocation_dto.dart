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

part 'native_revocation_dto.g.dart';

/// NativeRevocationDto
///
/// Properties:
/// * [sessionId] - Backend session id returned by native bind.
/// * [capability] - Single-purpose native revocation capability; never send with Authorization or Cookie.
@BuiltValue()
abstract class NativeRevocationDto
    implements Built<NativeRevocationDto, NativeRevocationDtoBuilder> {
  /// Backend session id returned by native bind.
  @BuiltValueField(wireName: r'sessionId')
  String get sessionId;

  /// Single-purpose native revocation capability; never send with Authorization or Cookie.
  @BuiltValueField(wireName: r'capability')
  String get capability;

  NativeRevocationDto._();

  factory NativeRevocationDto([void updates(NativeRevocationDtoBuilder b)]) =
      _$NativeRevocationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(NativeRevocationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<NativeRevocationDto> get serializer =>
      _$NativeRevocationDtoSerializer();
}

class _$NativeRevocationDtoSerializer
    implements PrimitiveSerializer<NativeRevocationDto> {
  @override
  final Iterable<Type> types = const [
    NativeRevocationDto,
    _$NativeRevocationDto
  ];

  @override
  final String wireName = r'NativeRevocationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    NativeRevocationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'sessionId';
    yield serializers.serialize(
      object.sessionId,
      specifiedType: const FullType(String),
    );
    yield r'capability';
    yield serializers.serialize(
      object.capability,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    NativeRevocationDto object, {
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
    required NativeRevocationDtoBuilder result,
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
        case r'capability':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.capability = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  NativeRevocationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = NativeRevocationDtoBuilder();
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
