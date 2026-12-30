//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// OpenAPI Generator 7.20.0 conservatively imports collection/JSON helpers
// for schemas that do not always use them. Generated sources stay strict for
// every behavioral diagnostic while acknowledging those generator-owned
// imports.
// ignore_for_file: unused_element, unused_import
import 'package:brightpath_mobile_api/src/model/native_capture_lease_dto.dart';

import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'native_bind_response_dto.g.dart';

/// NativeBindResponseDto
///
/// Properties:
/// * [sessionId]
/// * [revocationCapability] - Store only in the native secure adapter until acknowledgement.
/// * [captureLease]
@BuiltValue()
abstract class NativeBindResponseDto
    implements Built<NativeBindResponseDto, NativeBindResponseDtoBuilder> {
  @BuiltValueField(wireName: r'sessionId')
  String get sessionId;

  /// Store only in the native secure adapter until acknowledgement.
  @BuiltValueField(wireName: r'revocationCapability')
  String get revocationCapability;

  @BuiltValueField(wireName: r'captureLease')
  NativeCaptureLeaseDto get captureLease;

  NativeBindResponseDto._();

  factory NativeBindResponseDto(
      [void updates(NativeBindResponseDtoBuilder b)]) = _$NativeBindResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(NativeBindResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<NativeBindResponseDto> get serializer =>
      _$NativeBindResponseDtoSerializer();
}

class _$NativeBindResponseDtoSerializer
    implements PrimitiveSerializer<NativeBindResponseDto> {
  @override
  final Iterable<Type> types = const [
    NativeBindResponseDto,
    _$NativeBindResponseDto
  ];

  @override
  final String wireName = r'NativeBindResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    NativeBindResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'sessionId';
    yield serializers.serialize(
      object.sessionId,
      specifiedType: const FullType(String),
    );
    yield r'revocationCapability';
    yield serializers.serialize(
      object.revocationCapability,
      specifiedType: const FullType(String),
    );
    yield r'captureLease';
    yield serializers.serialize(
      object.captureLease,
      specifiedType: const FullType(NativeCaptureLeaseDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    NativeBindResponseDto object, {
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
    required NativeBindResponseDtoBuilder result,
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
        case r'revocationCapability':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.revocationCapability = valueDes;
          break;
        case r'captureLease':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(NativeCaptureLeaseDto),
          ) as NativeCaptureLeaseDto;
          result.captureLease.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  NativeBindResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = NativeBindResponseDtoBuilder();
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
