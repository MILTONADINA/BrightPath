//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'saas_lifecycle_collection_intent_view_dto.g.dart';

/// SaasLifecycleCollectionIntentViewDto
///
/// Properties:
/// * [id]
/// * [termId]
/// * [amount] - Exact decimal string
/// * [currency]
/// * [method]
/// * [status]
/// * [effectId]
/// * [evidenceRef]
/// * [version]
@BuiltValue()
abstract class SaasLifecycleCollectionIntentViewDto
    implements
        Built<
          SaasLifecycleCollectionIntentViewDto,
          SaasLifecycleCollectionIntentViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'term_id')
  String get termId;

  /// Exact decimal string
  @BuiltValueField(wireName: r'amount')
  String get amount;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  @BuiltValueField(wireName: r'method')
  SaasLifecycleCollectionIntentViewDtoMethodEnum get method;
  // enum methodEnum {  manual,  provider,  };

  @BuiltValueField(wireName: r'status')
  SaasLifecycleCollectionIntentViewDtoStatusEnum get status;
  // enum statusEnum {  pending,  settled,  failed,  indeterminate,  };

  @BuiltValueField(wireName: r'effect_id')
  String get effectId;

  @BuiltValueField(wireName: r'evidence_ref')
  String? get evidenceRef;

  @BuiltValueField(wireName: r'version')
  num get version;

  SaasLifecycleCollectionIntentViewDto._();

  factory SaasLifecycleCollectionIntentViewDto([
    void updates(SaasLifecycleCollectionIntentViewDtoBuilder b),
  ]) = _$SaasLifecycleCollectionIntentViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SaasLifecycleCollectionIntentViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SaasLifecycleCollectionIntentViewDto> get serializer =>
      _$SaasLifecycleCollectionIntentViewDtoSerializer();
}

class _$SaasLifecycleCollectionIntentViewDtoSerializer
    implements PrimitiveSerializer<SaasLifecycleCollectionIntentViewDto> {
  @override
  final Iterable<Type> types = const [
    SaasLifecycleCollectionIntentViewDto,
    _$SaasLifecycleCollectionIntentViewDto,
  ];

  @override
  final String wireName = r'SaasLifecycleCollectionIntentViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SaasLifecycleCollectionIntentViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'term_id';
    yield serializers.serialize(
      object.termId,
      specifiedType: const FullType(String),
    );
    yield r'amount';
    yield serializers.serialize(
      object.amount,
      specifiedType: const FullType(String),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'method';
    yield serializers.serialize(
      object.method,
      specifiedType: const FullType(
        SaasLifecycleCollectionIntentViewDtoMethodEnum,
      ),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(
        SaasLifecycleCollectionIntentViewDtoStatusEnum,
      ),
    );
    yield r'effect_id';
    yield serializers.serialize(
      object.effectId,
      specifiedType: const FullType(String),
    );
    yield r'evidence_ref';
    yield object.evidenceRef == null
        ? null
        : serializers.serialize(
            object.evidenceRef,
            specifiedType: const FullType.nullable(String),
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
    SaasLifecycleCollectionIntentViewDto object, {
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
    required SaasLifecycleCollectionIntentViewDtoBuilder result,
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
        case r'term_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.termId = valueDes;
          break;
        case r'amount':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.amount = valueDes;
          break;
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currency = valueDes;
          break;
        case r'method':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SaasLifecycleCollectionIntentViewDtoMethodEnum,
                    ),
                  )
                  as SaasLifecycleCollectionIntentViewDtoMethodEnum;
          result.method = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SaasLifecycleCollectionIntentViewDtoStatusEnum,
                    ),
                  )
                  as SaasLifecycleCollectionIntentViewDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'effect_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.effectId = valueDes;
          break;
        case r'evidence_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.evidenceRef = valueDes;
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
  SaasLifecycleCollectionIntentViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SaasLifecycleCollectionIntentViewDtoBuilder();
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

class SaasLifecycleCollectionIntentViewDtoMethodEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'manual')
  static const SaasLifecycleCollectionIntentViewDtoMethodEnum manual =
      _$saasLifecycleCollectionIntentViewDtoMethodEnum_manual;
  @BuiltValueEnumConst(wireName: r'provider')
  static const SaasLifecycleCollectionIntentViewDtoMethodEnum provider =
      _$saasLifecycleCollectionIntentViewDtoMethodEnum_provider;

  static Serializer<SaasLifecycleCollectionIntentViewDtoMethodEnum>
  get serializer => _$saasLifecycleCollectionIntentViewDtoMethodEnumSerializer;

  const SaasLifecycleCollectionIntentViewDtoMethodEnum._(String name)
    : super(name);

  static BuiltSet<SaasLifecycleCollectionIntentViewDtoMethodEnum> get values =>
      _$saasLifecycleCollectionIntentViewDtoMethodEnumValues;
  static SaasLifecycleCollectionIntentViewDtoMethodEnum valueOf(String name) =>
      _$saasLifecycleCollectionIntentViewDtoMethodEnumValueOf(name);
}

class SaasLifecycleCollectionIntentViewDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'pending')
  static const SaasLifecycleCollectionIntentViewDtoStatusEnum pending =
      _$saasLifecycleCollectionIntentViewDtoStatusEnum_pending;
  @BuiltValueEnumConst(wireName: r'settled')
  static const SaasLifecycleCollectionIntentViewDtoStatusEnum settled =
      _$saasLifecycleCollectionIntentViewDtoStatusEnum_settled;
  @BuiltValueEnumConst(wireName: r'failed')
  static const SaasLifecycleCollectionIntentViewDtoStatusEnum failed =
      _$saasLifecycleCollectionIntentViewDtoStatusEnum_failed;
  @BuiltValueEnumConst(wireName: r'indeterminate')
  static const SaasLifecycleCollectionIntentViewDtoStatusEnum indeterminate =
      _$saasLifecycleCollectionIntentViewDtoStatusEnum_indeterminate;

  static Serializer<SaasLifecycleCollectionIntentViewDtoStatusEnum>
  get serializer => _$saasLifecycleCollectionIntentViewDtoStatusEnumSerializer;

  const SaasLifecycleCollectionIntentViewDtoStatusEnum._(String name)
    : super(name);

  static BuiltSet<SaasLifecycleCollectionIntentViewDtoStatusEnum> get values =>
      _$saasLifecycleCollectionIntentViewDtoStatusEnumValues;
  static SaasLifecycleCollectionIntentViewDtoStatusEnum valueOf(String name) =>
      _$saasLifecycleCollectionIntentViewDtoStatusEnumValueOf(name);
}
