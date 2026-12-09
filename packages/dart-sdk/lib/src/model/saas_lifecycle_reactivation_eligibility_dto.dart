//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'saas_lifecycle_reactivation_eligibility_dto.g.dart';

/// SaasLifecycleReactivationEligibilityDto
///
/// Properties:
/// * [subscriptionId]
/// * [status]
/// * [version]
/// * [stateReactivatable] - True when the current state may be reactivated at all
/// * [eligible]
/// * [blockers]
/// * [evaluatedAt]
@BuiltValue()
abstract class SaasLifecycleReactivationEligibilityDto
    implements
        Built<
          SaasLifecycleReactivationEligibilityDto,
          SaasLifecycleReactivationEligibilityDtoBuilder
        > {
  @BuiltValueField(wireName: r'subscription_id')
  String get subscriptionId;

  @BuiltValueField(wireName: r'status')
  String get status;

  @BuiltValueField(wireName: r'version')
  num get version;

  /// True when the current state may be reactivated at all
  @BuiltValueField(wireName: r'state_reactivatable')
  bool get stateReactivatable;

  @BuiltValueField(wireName: r'eligible')
  bool get eligible;

  @BuiltValueField(wireName: r'blockers')
  BuiltList<SaasLifecycleReactivationEligibilityDtoBlockersEnum> get blockers;
  // enum blockersEnum {  PROFILE_STALE,  INDETERMINATE_EFFECT,  EVIDENCE_EXPIRED,  QUOTA_EXCEEDED,  ARTIFACT_INCOMPATIBLE,  };

  @BuiltValueField(wireName: r'evaluated_at')
  DateTime? get evaluatedAt;

  SaasLifecycleReactivationEligibilityDto._();

  factory SaasLifecycleReactivationEligibilityDto([
    void updates(SaasLifecycleReactivationEligibilityDtoBuilder b),
  ]) = _$SaasLifecycleReactivationEligibilityDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SaasLifecycleReactivationEligibilityDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SaasLifecycleReactivationEligibilityDto> get serializer =>
      _$SaasLifecycleReactivationEligibilityDtoSerializer();
}

class _$SaasLifecycleReactivationEligibilityDtoSerializer
    implements PrimitiveSerializer<SaasLifecycleReactivationEligibilityDto> {
  @override
  final Iterable<Type> types = const [
    SaasLifecycleReactivationEligibilityDto,
    _$SaasLifecycleReactivationEligibilityDto,
  ];

  @override
  final String wireName = r'SaasLifecycleReactivationEligibilityDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SaasLifecycleReactivationEligibilityDto object, {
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
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'state_reactivatable';
    yield serializers.serialize(
      object.stateReactivatable,
      specifiedType: const FullType(bool),
    );
    yield r'eligible';
    yield serializers.serialize(
      object.eligible,
      specifiedType: const FullType(bool),
    );
    yield r'blockers';
    yield serializers.serialize(
      object.blockers,
      specifiedType: const FullType(BuiltList, [
        FullType(SaasLifecycleReactivationEligibilityDtoBlockersEnum),
      ]),
    );
    yield r'evaluated_at';
    yield object.evaluatedAt == null
        ? null
        : serializers.serialize(
            object.evaluatedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    SaasLifecycleReactivationEligibilityDto object, {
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
    required SaasLifecycleReactivationEligibilityDtoBuilder result,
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
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.status = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'state_reactivatable':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.stateReactivatable = valueDes;
          break;
        case r'eligible':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.eligible = valueDes;
          break;
        case r'blockers':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(
                        SaasLifecycleReactivationEligibilityDtoBlockersEnum,
                      ),
                    ]),
                  )
                  as BuiltList<
                    SaasLifecycleReactivationEligibilityDtoBlockersEnum
                  >;
          result.blockers.replace(valueDes);
          break;
        case r'evaluated_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.evaluatedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SaasLifecycleReactivationEligibilityDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SaasLifecycleReactivationEligibilityDtoBuilder();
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

class SaasLifecycleReactivationEligibilityDtoBlockersEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PROFILE_STALE')
  static const SaasLifecycleReactivationEligibilityDtoBlockersEnum
  PROFILE_STALE =
      _$saasLifecycleReactivationEligibilityDtoBlockersEnum_PROFILE_STALE;
  @BuiltValueEnumConst(wireName: r'INDETERMINATE_EFFECT')
  static const SaasLifecycleReactivationEligibilityDtoBlockersEnum
  INDETERMINATE_EFFECT =
      _$saasLifecycleReactivationEligibilityDtoBlockersEnum_INDETERMINATE_EFFECT;
  @BuiltValueEnumConst(wireName: r'EVIDENCE_EXPIRED')
  static const SaasLifecycleReactivationEligibilityDtoBlockersEnum
  EVIDENCE_EXPIRED =
      _$saasLifecycleReactivationEligibilityDtoBlockersEnum_EVIDENCE_EXPIRED;
  @BuiltValueEnumConst(wireName: r'QUOTA_EXCEEDED')
  static const SaasLifecycleReactivationEligibilityDtoBlockersEnum
  QUOTA_EXCEEDED =
      _$saasLifecycleReactivationEligibilityDtoBlockersEnum_QUOTA_EXCEEDED;
  @BuiltValueEnumConst(wireName: r'ARTIFACT_INCOMPATIBLE')
  static const SaasLifecycleReactivationEligibilityDtoBlockersEnum
  ARTIFACT_INCOMPATIBLE =
      _$saasLifecycleReactivationEligibilityDtoBlockersEnum_ARTIFACT_INCOMPATIBLE;

  static Serializer<SaasLifecycleReactivationEligibilityDtoBlockersEnum>
  get serializer =>
      _$saasLifecycleReactivationEligibilityDtoBlockersEnumSerializer;

  const SaasLifecycleReactivationEligibilityDtoBlockersEnum._(String name)
    : super(name);

  static BuiltSet<SaasLifecycleReactivationEligibilityDtoBlockersEnum>
  get values => _$saasLifecycleReactivationEligibilityDtoBlockersEnumValues;
  static SaasLifecycleReactivationEligibilityDtoBlockersEnum valueOf(
    String name,
  ) => _$saasLifecycleReactivationEligibilityDtoBlockersEnumValueOf(name);
}
