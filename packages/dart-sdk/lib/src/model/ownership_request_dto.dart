//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'ownership_request_dto.g.dart';

/// OwnershipRequestDto
///
/// Properties:
/// * [intentId] - Stable operation id (idempotency)
/// * [assetId]
/// * [toOrganizationId] - Proposed legal owner school leaf
/// * [reason] - Reason for the change
@BuiltValue()
abstract class OwnershipRequestDto
    implements Built<OwnershipRequestDto, OwnershipRequestDtoBuilder> {
  /// Stable operation id (idempotency)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'assetId')
  String get assetId;

  /// Proposed legal owner school leaf
  @BuiltValueField(wireName: r'toOrganizationId')
  String get toOrganizationId;

  /// Reason for the change
  @BuiltValueField(wireName: r'reason')
  String? get reason;

  OwnershipRequestDto._();

  factory OwnershipRequestDto([void updates(OwnershipRequestDtoBuilder b)]) =
      _$OwnershipRequestDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(OwnershipRequestDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<OwnershipRequestDto> get serializer =>
      _$OwnershipRequestDtoSerializer();
}

class _$OwnershipRequestDtoSerializer
    implements PrimitiveSerializer<OwnershipRequestDto> {
  @override
  final Iterable<Type> types = const [
    OwnershipRequestDto,
    _$OwnershipRequestDto,
  ];

  @override
  final String wireName = r'OwnershipRequestDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    OwnershipRequestDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'assetId';
    yield serializers.serialize(
      object.assetId,
      specifiedType: const FullType(String),
    );
    yield r'toOrganizationId';
    yield serializers.serialize(
      object.toOrganizationId,
      specifiedType: const FullType(String),
    );
    if (object.reason != null) {
      yield r'reason';
      yield serializers.serialize(
        object.reason,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    OwnershipRequestDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required OwnershipRequestDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'assetId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.assetId = valueDes;
          break;
        case r'toOrganizationId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.toOrganizationId = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  OwnershipRequestDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = OwnershipRequestDtoBuilder();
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
