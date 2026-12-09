//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/saas_lifecycle_term_view_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'saas_lifecycle_reactivation_result_dto.g.dart';

/// SaasLifecycleReactivationResultDto
///
/// Properties:
/// * [subscriptionId]
/// * [status]
/// * [term]
/// * [replayed]
@BuiltValue()
abstract class SaasLifecycleReactivationResultDto
    implements
        Built<
          SaasLifecycleReactivationResultDto,
          SaasLifecycleReactivationResultDtoBuilder
        > {
  @BuiltValueField(wireName: r'subscription_id')
  String get subscriptionId;

  @BuiltValueField(wireName: r'status')
  SaasLifecycleReactivationResultDtoStatusEnum get status;
  // enum statusEnum {  reactivation_pending,  };

  @BuiltValueField(wireName: r'term')
  SaasLifecycleTermViewDto get term;

  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  SaasLifecycleReactivationResultDto._();

  factory SaasLifecycleReactivationResultDto([
    void updates(SaasLifecycleReactivationResultDtoBuilder b),
  ]) = _$SaasLifecycleReactivationResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SaasLifecycleReactivationResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SaasLifecycleReactivationResultDto> get serializer =>
      _$SaasLifecycleReactivationResultDtoSerializer();
}

class _$SaasLifecycleReactivationResultDtoSerializer
    implements PrimitiveSerializer<SaasLifecycleReactivationResultDto> {
  @override
  final Iterable<Type> types = const [
    SaasLifecycleReactivationResultDto,
    _$SaasLifecycleReactivationResultDto,
  ];

  @override
  final String wireName = r'SaasLifecycleReactivationResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SaasLifecycleReactivationResultDto object, {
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
      specifiedType: const FullType(
        SaasLifecycleReactivationResultDtoStatusEnum,
      ),
    );
    yield r'term';
    yield serializers.serialize(
      object.term,
      specifiedType: const FullType(SaasLifecycleTermViewDto),
    );
    yield r'replayed';
    yield serializers.serialize(
      object.replayed,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SaasLifecycleReactivationResultDto object, {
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
    required SaasLifecycleReactivationResultDtoBuilder result,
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
                      SaasLifecycleReactivationResultDtoStatusEnum,
                    ),
                  )
                  as SaasLifecycleReactivationResultDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'term':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(SaasLifecycleTermViewDto),
                  )
                  as SaasLifecycleTermViewDto;
          result.term.replace(valueDes);
          break;
        case r'replayed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.replayed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SaasLifecycleReactivationResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SaasLifecycleReactivationResultDtoBuilder();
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

class SaasLifecycleReactivationResultDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'reactivation_pending')
  static const SaasLifecycleReactivationResultDtoStatusEnum
  reactivationPending =
      _$saasLifecycleReactivationResultDtoStatusEnum_reactivationPending;

  static Serializer<SaasLifecycleReactivationResultDtoStatusEnum>
  get serializer => _$saasLifecycleReactivationResultDtoStatusEnumSerializer;

  const SaasLifecycleReactivationResultDtoStatusEnum._(String name)
    : super(name);

  static BuiltSet<SaasLifecycleReactivationResultDtoStatusEnum> get values =>
      _$saasLifecycleReactivationResultDtoStatusEnumValues;
  static SaasLifecycleReactivationResultDtoStatusEnum valueOf(String name) =>
      _$saasLifecycleReactivationResultDtoStatusEnumValueOf(name);
}
