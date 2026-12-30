//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// OpenAPI Generator 7.20.0 conservatively imports collection/JSON helpers
// for schemas that do not always use them. Generated sources stay strict for
// every behavioral diagnostic while acknowledging those generator-owned
// imports.
// ignore_for_file: unused_element, unused_import
import 'package:built_collection/built_collection.dart';

import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'native_revocation_response_dto.g.dart';

/// NativeRevocationResponseDto
///
/// Properties:
/// * [status] - Backend cutoff acknowledged, NOT necessarily provider revocation.
/// * [providerRevocation] - PENDING must retain honest provider-revocation pending state.
@BuiltValue()
abstract class NativeRevocationResponseDto
    implements
        Built<NativeRevocationResponseDto, NativeRevocationResponseDtoBuilder> {
  /// Backend cutoff acknowledged, NOT necessarily provider revocation.
  @BuiltValueField(wireName: r'status')
  NativeRevocationResponseDtoStatusEnum get status;
  // enum statusEnum {  REVOKED,  };

  /// PENDING must retain honest provider-revocation pending state.
  @BuiltValueField(wireName: r'providerRevocation')
  NativeRevocationResponseDtoProviderRevocationEnum get providerRevocation;
  // enum providerRevocationEnum {  PENDING,  REVOKED,  };

  NativeRevocationResponseDto._();

  factory NativeRevocationResponseDto(
          [void updates(NativeRevocationResponseDtoBuilder b)]) =
      _$NativeRevocationResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(NativeRevocationResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<NativeRevocationResponseDto> get serializer =>
      _$NativeRevocationResponseDtoSerializer();
}

class _$NativeRevocationResponseDtoSerializer
    implements PrimitiveSerializer<NativeRevocationResponseDto> {
  @override
  final Iterable<Type> types = const [
    NativeRevocationResponseDto,
    _$NativeRevocationResponseDto
  ];

  @override
  final String wireName = r'NativeRevocationResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    NativeRevocationResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(NativeRevocationResponseDtoStatusEnum),
    );
    yield r'providerRevocation';
    yield serializers.serialize(
      object.providerRevocation,
      specifiedType:
          const FullType(NativeRevocationResponseDtoProviderRevocationEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    NativeRevocationResponseDto object, {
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
    required NativeRevocationResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'status':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(NativeRevocationResponseDtoStatusEnum),
          ) as NativeRevocationResponseDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'providerRevocation':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                NativeRevocationResponseDtoProviderRevocationEnum),
          ) as NativeRevocationResponseDtoProviderRevocationEnum;
          result.providerRevocation = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  NativeRevocationResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = NativeRevocationResponseDtoBuilder();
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

class NativeRevocationResponseDtoStatusEnum extends EnumClass {
  /// Backend cutoff acknowledged, NOT necessarily provider revocation.
  @BuiltValueEnumConst(wireName: r'REVOKED')
  static const NativeRevocationResponseDtoStatusEnum REVOKED =
      _$nativeRevocationResponseDtoStatusEnum_REVOKED;

  static Serializer<NativeRevocationResponseDtoStatusEnum> get serializer =>
      _$nativeRevocationResponseDtoStatusEnumSerializer;

  const NativeRevocationResponseDtoStatusEnum._(String name) : super(name);

  static BuiltSet<NativeRevocationResponseDtoStatusEnum> get values =>
      _$nativeRevocationResponseDtoStatusEnumValues;
  static NativeRevocationResponseDtoStatusEnum valueOf(String name) =>
      _$nativeRevocationResponseDtoStatusEnumValueOf(name);
}

class NativeRevocationResponseDtoProviderRevocationEnum extends EnumClass {
  /// PENDING must retain honest provider-revocation pending state.
  @BuiltValueEnumConst(wireName: r'PENDING')
  static const NativeRevocationResponseDtoProviderRevocationEnum PENDING =
      _$nativeRevocationResponseDtoProviderRevocationEnum_PENDING;

  /// PENDING must retain honest provider-revocation pending state.
  @BuiltValueEnumConst(wireName: r'REVOKED')
  static const NativeRevocationResponseDtoProviderRevocationEnum REVOKED =
      _$nativeRevocationResponseDtoProviderRevocationEnum_REVOKED;

  static Serializer<NativeRevocationResponseDtoProviderRevocationEnum>
      get serializer =>
          _$nativeRevocationResponseDtoProviderRevocationEnumSerializer;

  const NativeRevocationResponseDtoProviderRevocationEnum._(String name)
      : super(name);

  static BuiltSet<NativeRevocationResponseDtoProviderRevocationEnum>
      get values => _$nativeRevocationResponseDtoProviderRevocationEnumValues;
  static NativeRevocationResponseDtoProviderRevocationEnum valueOf(
          String name) =>
      _$nativeRevocationResponseDtoProviderRevocationEnumValueOf(name);
}
