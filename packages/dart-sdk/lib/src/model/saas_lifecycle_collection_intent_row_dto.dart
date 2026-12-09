//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'saas_lifecycle_collection_intent_row_dto.g.dart';

/// SaasLifecycleCollectionIntentRowDto
///
/// Properties:
/// * [id]
/// * [subscriptionId]
/// * [tenantId]
/// * [tenantName]
/// * [termId]
/// * [termNo]
/// * [amount] - Exact decimal string
/// * [currency]
/// * [method]
/// * [status]
/// * [indeterminate]
/// * [disputed]
/// * [effectId]
/// * [nextCheckAt]
/// * [createdAt]
@BuiltValue()
abstract class SaasLifecycleCollectionIntentRowDto
    implements
        Built<
          SaasLifecycleCollectionIntentRowDto,
          SaasLifecycleCollectionIntentRowDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'subscription_id')
  String get subscriptionId;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'tenant_name')
  String? get tenantName;

  @BuiltValueField(wireName: r'term_id')
  String get termId;

  @BuiltValueField(wireName: r'term_no')
  num? get termNo;

  /// Exact decimal string
  @BuiltValueField(wireName: r'amount')
  String get amount;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  @BuiltValueField(wireName: r'method')
  SaasLifecycleCollectionIntentRowDtoMethodEnum get method;
  // enum methodEnum {  manual,  provider,  };

  @BuiltValueField(wireName: r'status')
  SaasLifecycleCollectionIntentRowDtoStatusEnum get status;
  // enum statusEnum {  pending,  settled,  failed,  indeterminate,  };

  @BuiltValueField(wireName: r'indeterminate')
  bool get indeterminate;

  @BuiltValueField(wireName: r'disputed')
  bool get disputed;

  @BuiltValueField(wireName: r'effect_id')
  String get effectId;

  @BuiltValueField(wireName: r'next_check_at')
  DateTime? get nextCheckAt;

  @BuiltValueField(wireName: r'created_at')
  DateTime? get createdAt;

  SaasLifecycleCollectionIntentRowDto._();

  factory SaasLifecycleCollectionIntentRowDto([
    void updates(SaasLifecycleCollectionIntentRowDtoBuilder b),
  ]) = _$SaasLifecycleCollectionIntentRowDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SaasLifecycleCollectionIntentRowDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SaasLifecycleCollectionIntentRowDto> get serializer =>
      _$SaasLifecycleCollectionIntentRowDtoSerializer();
}

class _$SaasLifecycleCollectionIntentRowDtoSerializer
    implements PrimitiveSerializer<SaasLifecycleCollectionIntentRowDto> {
  @override
  final Iterable<Type> types = const [
    SaasLifecycleCollectionIntentRowDto,
    _$SaasLifecycleCollectionIntentRowDto,
  ];

  @override
  final String wireName = r'SaasLifecycleCollectionIntentRowDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SaasLifecycleCollectionIntentRowDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'subscription_id';
    yield serializers.serialize(
      object.subscriptionId,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'tenant_name';
    yield object.tenantName == null
        ? null
        : serializers.serialize(
            object.tenantName,
            specifiedType: const FullType.nullable(String),
          );
    yield r'term_id';
    yield serializers.serialize(
      object.termId,
      specifiedType: const FullType(String),
    );
    yield r'term_no';
    yield object.termNo == null
        ? null
        : serializers.serialize(
            object.termNo,
            specifiedType: const FullType.nullable(num),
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
        SaasLifecycleCollectionIntentRowDtoMethodEnum,
      ),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(
        SaasLifecycleCollectionIntentRowDtoStatusEnum,
      ),
    );
    yield r'indeterminate';
    yield serializers.serialize(
      object.indeterminate,
      specifiedType: const FullType(bool),
    );
    yield r'disputed';
    yield serializers.serialize(
      object.disputed,
      specifiedType: const FullType(bool),
    );
    yield r'effect_id';
    yield serializers.serialize(
      object.effectId,
      specifiedType: const FullType(String),
    );
    yield r'next_check_at';
    yield object.nextCheckAt == null
        ? null
        : serializers.serialize(
            object.nextCheckAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'created_at';
    yield object.createdAt == null
        ? null
        : serializers.serialize(
            object.createdAt,
            specifiedType: const FullType.nullable(DateTime),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    SaasLifecycleCollectionIntentRowDto object, {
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
    required SaasLifecycleCollectionIntentRowDtoBuilder result,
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
        case r'subscription_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.subscriptionId = valueDes;
          break;
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'tenant_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.tenantName = valueDes;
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
        case r'term_no':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.termNo = valueDes;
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
                      SaasLifecycleCollectionIntentRowDtoMethodEnum,
                    ),
                  )
                  as SaasLifecycleCollectionIntentRowDtoMethodEnum;
          result.method = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SaasLifecycleCollectionIntentRowDtoStatusEnum,
                    ),
                  )
                  as SaasLifecycleCollectionIntentRowDtoStatusEnum;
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
        case r'disputed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.disputed = valueDes;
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
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SaasLifecycleCollectionIntentRowDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SaasLifecycleCollectionIntentRowDtoBuilder();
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

class SaasLifecycleCollectionIntentRowDtoMethodEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'manual')
  static const SaasLifecycleCollectionIntentRowDtoMethodEnum manual =
      _$saasLifecycleCollectionIntentRowDtoMethodEnum_manual;
  @BuiltValueEnumConst(wireName: r'provider')
  static const SaasLifecycleCollectionIntentRowDtoMethodEnum provider =
      _$saasLifecycleCollectionIntentRowDtoMethodEnum_provider;

  static Serializer<SaasLifecycleCollectionIntentRowDtoMethodEnum>
  get serializer => _$saasLifecycleCollectionIntentRowDtoMethodEnumSerializer;

  const SaasLifecycleCollectionIntentRowDtoMethodEnum._(String name)
    : super(name);

  static BuiltSet<SaasLifecycleCollectionIntentRowDtoMethodEnum> get values =>
      _$saasLifecycleCollectionIntentRowDtoMethodEnumValues;
  static SaasLifecycleCollectionIntentRowDtoMethodEnum valueOf(String name) =>
      _$saasLifecycleCollectionIntentRowDtoMethodEnumValueOf(name);
}

class SaasLifecycleCollectionIntentRowDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'pending')
  static const SaasLifecycleCollectionIntentRowDtoStatusEnum pending =
      _$saasLifecycleCollectionIntentRowDtoStatusEnum_pending;
  @BuiltValueEnumConst(wireName: r'settled')
  static const SaasLifecycleCollectionIntentRowDtoStatusEnum settled =
      _$saasLifecycleCollectionIntentRowDtoStatusEnum_settled;
  @BuiltValueEnumConst(wireName: r'failed')
  static const SaasLifecycleCollectionIntentRowDtoStatusEnum failed =
      _$saasLifecycleCollectionIntentRowDtoStatusEnum_failed;
  @BuiltValueEnumConst(wireName: r'indeterminate')
  static const SaasLifecycleCollectionIntentRowDtoStatusEnum indeterminate =
      _$saasLifecycleCollectionIntentRowDtoStatusEnum_indeterminate;

  static Serializer<SaasLifecycleCollectionIntentRowDtoStatusEnum>
  get serializer => _$saasLifecycleCollectionIntentRowDtoStatusEnumSerializer;

  const SaasLifecycleCollectionIntentRowDtoStatusEnum._(String name)
    : super(name);

  static BuiltSet<SaasLifecycleCollectionIntentRowDtoStatusEnum> get values =>
      _$saasLifecycleCollectionIntentRowDtoStatusEnumValues;
  static SaasLifecycleCollectionIntentRowDtoStatusEnum valueOf(String name) =>
      _$saasLifecycleCollectionIntentRowDtoStatusEnumValueOf(name);
}
