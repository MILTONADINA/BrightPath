//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'restricted_fund_allocation_correction_dto.g.dart';

/// RestrictedFundAllocationCorrectionDto
///
/// Properties:
/// * [intentId] - Logical mutation id
/// * [organizationId] - Leaf school (ADR-006)
/// * [deltaMinor] - Signed non-zero correction in minor units
/// * [reason] - Why the allocation is corrected
@BuiltValue()
abstract class RestrictedFundAllocationCorrectionDto
    implements
        Built<
          RestrictedFundAllocationCorrectionDto,
          RestrictedFundAllocationCorrectionDtoBuilder
        > {
  /// Logical mutation id
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Leaf school (ADR-006)
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Signed non-zero correction in minor units
  @BuiltValueField(wireName: r'delta_minor')
  String get deltaMinor;

  /// Why the allocation is corrected
  @BuiltValueField(wireName: r'reason')
  String get reason;

  RestrictedFundAllocationCorrectionDto._();

  factory RestrictedFundAllocationCorrectionDto([
    void updates(RestrictedFundAllocationCorrectionDtoBuilder b),
  ]) = _$RestrictedFundAllocationCorrectionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RestrictedFundAllocationCorrectionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RestrictedFundAllocationCorrectionDto> get serializer =>
      _$RestrictedFundAllocationCorrectionDtoSerializer();
}

class _$RestrictedFundAllocationCorrectionDtoSerializer
    implements PrimitiveSerializer<RestrictedFundAllocationCorrectionDto> {
  @override
  final Iterable<Type> types = const [
    RestrictedFundAllocationCorrectionDto,
    _$RestrictedFundAllocationCorrectionDto,
  ];

  @override
  final String wireName = r'RestrictedFundAllocationCorrectionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RestrictedFundAllocationCorrectionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'delta_minor';
    yield serializers.serialize(
      object.deltaMinor,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RestrictedFundAllocationCorrectionDto object, {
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
    required RestrictedFundAllocationCorrectionDtoBuilder result,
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
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'delta_minor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.deltaMinor = valueDes;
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
  RestrictedFundAllocationCorrectionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RestrictedFundAllocationCorrectionDtoBuilder();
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
