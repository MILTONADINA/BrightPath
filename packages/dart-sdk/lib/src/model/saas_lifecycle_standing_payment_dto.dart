//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'saas_lifecycle_standing_payment_dto.g.dart';

/// SaasLifecycleStandingPaymentDto
///
/// Properties:
/// * [status]
/// * [indeterminate]
/// * [nextCheckAt] - Next server confirmation attempt; null while no confirmation schedule is approved
@BuiltValue()
abstract class SaasLifecycleStandingPaymentDto
    implements
        Built<
          SaasLifecycleStandingPaymentDto,
          SaasLifecycleStandingPaymentDtoBuilder
        > {
  @BuiltValueField(wireName: r'status')
  SaasLifecycleStandingPaymentDtoStatusEnum get status;
  // enum statusEnum {  pending,  settled,  failed,  indeterminate,  };

  @BuiltValueField(wireName: r'indeterminate')
  bool get indeterminate;

  /// Next server confirmation attempt; null while no confirmation schedule is approved
  @BuiltValueField(wireName: r'next_check_at')
  DateTime? get nextCheckAt;

  SaasLifecycleStandingPaymentDto._();

  factory SaasLifecycleStandingPaymentDto([
    void updates(SaasLifecycleStandingPaymentDtoBuilder b),
  ]) = _$SaasLifecycleStandingPaymentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SaasLifecycleStandingPaymentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SaasLifecycleStandingPaymentDto> get serializer =>
      _$SaasLifecycleStandingPaymentDtoSerializer();
}

class _$SaasLifecycleStandingPaymentDtoSerializer
    implements PrimitiveSerializer<SaasLifecycleStandingPaymentDto> {
  @override
  final Iterable<Type> types = const [
    SaasLifecycleStandingPaymentDto,
    _$SaasLifecycleStandingPaymentDto,
  ];

  @override
  final String wireName = r'SaasLifecycleStandingPaymentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SaasLifecycleStandingPaymentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(SaasLifecycleStandingPaymentDtoStatusEnum),
    );
    yield r'indeterminate';
    yield serializers.serialize(
      object.indeterminate,
      specifiedType: const FullType(bool),
    );
    yield r'next_check_at';
    yield object.nextCheckAt == null
        ? null
        : serializers.serialize(
            object.nextCheckAt,
            specifiedType: const FullType.nullable(DateTime),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    SaasLifecycleStandingPaymentDto object, {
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
    required SaasLifecycleStandingPaymentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SaasLifecycleStandingPaymentDtoStatusEnum,
                    ),
                  )
                  as SaasLifecycleStandingPaymentDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'indeterminate':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.indeterminate = valueDes;
          break;
        case r'next_check_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.nextCheckAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SaasLifecycleStandingPaymentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SaasLifecycleStandingPaymentDtoBuilder();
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

class SaasLifecycleStandingPaymentDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'pending')
  static const SaasLifecycleStandingPaymentDtoStatusEnum pending =
      _$saasLifecycleStandingPaymentDtoStatusEnum_pending;
  @BuiltValueEnumConst(wireName: r'settled')
  static const SaasLifecycleStandingPaymentDtoStatusEnum settled =
      _$saasLifecycleStandingPaymentDtoStatusEnum_settled;
  @BuiltValueEnumConst(wireName: r'failed')
  static const SaasLifecycleStandingPaymentDtoStatusEnum failed =
      _$saasLifecycleStandingPaymentDtoStatusEnum_failed;
  @BuiltValueEnumConst(wireName: r'indeterminate')
  static const SaasLifecycleStandingPaymentDtoStatusEnum indeterminate =
      _$saasLifecycleStandingPaymentDtoStatusEnum_indeterminate;

  static Serializer<SaasLifecycleStandingPaymentDtoStatusEnum> get serializer =>
      _$saasLifecycleStandingPaymentDtoStatusEnumSerializer;

  const SaasLifecycleStandingPaymentDtoStatusEnum._(String name) : super(name);

  static BuiltSet<SaasLifecycleStandingPaymentDtoStatusEnum> get values =>
      _$saasLifecycleStandingPaymentDtoStatusEnumValues;
  static SaasLifecycleStandingPaymentDtoStatusEnum valueOf(String name) =>
      _$saasLifecycleStandingPaymentDtoStatusEnumValueOf(name);
}
