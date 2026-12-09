//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/saas_lifecycle_billing_consequences_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'saas_lifecycle_standing_cancellation_dto.g.dart';

/// SaasLifecycleStandingCancellationDto
///
/// Properties:
/// * [id]
/// * [effectiveAt]
/// * [billingConsequences]
@BuiltValue()
abstract class SaasLifecycleStandingCancellationDto
    implements
        Built<
          SaasLifecycleStandingCancellationDto,
          SaasLifecycleStandingCancellationDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'effective_at')
  DateTime get effectiveAt;

  @BuiltValueField(wireName: r'billing_consequences')
  SaasLifecycleBillingConsequencesDto? get billingConsequences;

  SaasLifecycleStandingCancellationDto._();

  factory SaasLifecycleStandingCancellationDto([
    void updates(SaasLifecycleStandingCancellationDtoBuilder b),
  ]) = _$SaasLifecycleStandingCancellationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SaasLifecycleStandingCancellationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SaasLifecycleStandingCancellationDto> get serializer =>
      _$SaasLifecycleStandingCancellationDtoSerializer();
}

class _$SaasLifecycleStandingCancellationDtoSerializer
    implements PrimitiveSerializer<SaasLifecycleStandingCancellationDto> {
  @override
  final Iterable<Type> types = const [
    SaasLifecycleStandingCancellationDto,
    _$SaasLifecycleStandingCancellationDto,
  ];

  @override
  final String wireName = r'SaasLifecycleStandingCancellationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SaasLifecycleStandingCancellationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'effective_at';
    yield serializers.serialize(
      object.effectiveAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'billing_consequences';
    yield object.billingConsequences == null
        ? null
        : serializers.serialize(
            object.billingConsequences,
            specifiedType: const FullType.nullable(
              SaasLifecycleBillingConsequencesDto,
            ),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    SaasLifecycleStandingCancellationDto object, {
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
    required SaasLifecycleStandingCancellationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'effective_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.effectiveAt = valueDes;
          break;
        case r'billing_consequences':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      SaasLifecycleBillingConsequencesDto,
                    ),
                  )
                  as SaasLifecycleBillingConsequencesDto?;
          if (valueDes == null) continue;
          result.billingConsequences.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SaasLifecycleStandingCancellationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SaasLifecycleStandingCancellationDtoBuilder();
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
