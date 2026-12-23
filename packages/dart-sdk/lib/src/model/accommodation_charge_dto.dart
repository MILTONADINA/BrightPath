//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'accommodation_charge_dto.g.dart';

/// AccommodationChargeDto
///
/// Properties:
/// * [feePolicyVersionId]
@BuiltValue()
abstract class AccommodationChargeDto
    implements Built<AccommodationChargeDto, AccommodationChargeDtoBuilder> {
  @BuiltValueField(wireName: r'fee_policy_version_id')
  String get feePolicyVersionId;

  AccommodationChargeDto._();

  factory AccommodationChargeDto(
          [void updates(AccommodationChargeDtoBuilder b)]) =
      _$AccommodationChargeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AccommodationChargeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AccommodationChargeDto> get serializer =>
      _$AccommodationChargeDtoSerializer();
}

class _$AccommodationChargeDtoSerializer
    implements PrimitiveSerializer<AccommodationChargeDto> {
  @override
  final Iterable<Type> types = const [
    AccommodationChargeDto,
    _$AccommodationChargeDto
  ];

  @override
  final String wireName = r'AccommodationChargeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AccommodationChargeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'fee_policy_version_id';
    yield serializers.serialize(
      object.feePolicyVersionId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AccommodationChargeDto object, {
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
    required AccommodationChargeDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'fee_policy_version_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.feePolicyVersionId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AccommodationChargeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AccommodationChargeDtoBuilder();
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
