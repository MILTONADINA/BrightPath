//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'saas_lifecycle_past_due_result_dto.g.dart';

/// SaasLifecyclePastDueResultDto
///
/// Properties:
/// * [subscriptionId]
/// * [status]
/// * [version]
@BuiltValue()
abstract class SaasLifecyclePastDueResultDto
    implements
        Built<
          SaasLifecyclePastDueResultDto,
          SaasLifecyclePastDueResultDtoBuilder
        > {
  @BuiltValueField(wireName: r'subscription_id')
  String get subscriptionId;

  @BuiltValueField(wireName: r'status')
  SaasLifecyclePastDueResultDtoStatusEnum get status;
  // enum statusEnum {  past_due,  active,  };

  @BuiltValueField(wireName: r'version')
  num get version;

  SaasLifecyclePastDueResultDto._();

  factory SaasLifecyclePastDueResultDto([
    void updates(SaasLifecyclePastDueResultDtoBuilder b),
  ]) = _$SaasLifecyclePastDueResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SaasLifecyclePastDueResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SaasLifecyclePastDueResultDto> get serializer =>
      _$SaasLifecyclePastDueResultDtoSerializer();
}

class _$SaasLifecyclePastDueResultDtoSerializer
    implements PrimitiveSerializer<SaasLifecyclePastDueResultDto> {
  @override
  final Iterable<Type> types = const [
    SaasLifecyclePastDueResultDto,
    _$SaasLifecyclePastDueResultDto,
  ];

  @override
  final String wireName = r'SaasLifecyclePastDueResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SaasLifecyclePastDueResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'subscription_id';
    yield serializers.serialize(
      object.subscriptionId,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(SaasLifecyclePastDueResultDtoStatusEnum),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SaasLifecyclePastDueResultDto object, {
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
    required SaasLifecyclePastDueResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'subscription_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.subscriptionId = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SaasLifecyclePastDueResultDtoStatusEnum,
                    ),
                  )
                  as SaasLifecyclePastDueResultDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SaasLifecyclePastDueResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SaasLifecyclePastDueResultDtoBuilder();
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

class SaasLifecyclePastDueResultDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'past_due')
  static const SaasLifecyclePastDueResultDtoStatusEnum pastDue =
      _$saasLifecyclePastDueResultDtoStatusEnum_pastDue;
  @BuiltValueEnumConst(wireName: r'active')
  static const SaasLifecyclePastDueResultDtoStatusEnum active =
      _$saasLifecyclePastDueResultDtoStatusEnum_active;

  static Serializer<SaasLifecyclePastDueResultDtoStatusEnum> get serializer =>
      _$saasLifecyclePastDueResultDtoStatusEnumSerializer;

  const SaasLifecyclePastDueResultDtoStatusEnum._(String name) : super(name);

  static BuiltSet<SaasLifecyclePastDueResultDtoStatusEnum> get values =>
      _$saasLifecyclePastDueResultDtoStatusEnumValues;
  static SaasLifecyclePastDueResultDtoStatusEnum valueOf(String name) =>
      _$saasLifecyclePastDueResultDtoStatusEnumValueOf(name);
}
