//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'provider_operation_view_dto.g.dart';

/// ProviderOperationViewDto
///
/// Properties:
/// * [id]
/// * [intentId]
/// * [operation]
/// * [organizationId]
/// * [state]
/// * [effectId]
/// * [providerReference]
/// * [amountMinor] - Integer minor units as a string
/// * [currency]
/// * [hostedEntryRef] - TOKENIZE: provider-hosted entry reference
/// * [createdAt]
/// * [updatedAt]
@BuiltValue()
abstract class ProviderOperationViewDto
    implements
        Built<ProviderOperationViewDto, ProviderOperationViewDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'operation')
  ProviderOperationViewDtoOperationEnum get operation;
  // enum operationEnum {  MANDATE,  PAYOUT,  PROMPT,  TOKENIZE,  };

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'state')
  ProviderOperationViewDtoStateEnum get state;
  // enum stateEnum {  REQUESTED,  AWAITING_PROVIDER,  INDETERMINATE,  SUCCEEDED,  FAILED,  REVOKED,  };

  @BuiltValueField(wireName: r'effect_id')
  String? get effectId;

  @BuiltValueField(wireName: r'provider_reference')
  String? get providerReference;

  /// Integer minor units as a string
  @BuiltValueField(wireName: r'amount_minor')
  String? get amountMinor;

  @BuiltValueField(wireName: r'currency')
  String? get currency;

  /// TOKENIZE: provider-hosted entry reference
  @BuiltValueField(wireName: r'hosted_entry_ref')
  String? get hostedEntryRef;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'updated_at')
  DateTime get updatedAt;

  ProviderOperationViewDto._();

  factory ProviderOperationViewDto([
    void updates(ProviderOperationViewDtoBuilder b),
  ]) = _$ProviderOperationViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ProviderOperationViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProviderOperationViewDto> get serializer =>
      _$ProviderOperationViewDtoSerializer();
}

class _$ProviderOperationViewDtoSerializer
    implements PrimitiveSerializer<ProviderOperationViewDto> {
  @override
  final Iterable<Type> types = const [
    ProviderOperationViewDto,
    _$ProviderOperationViewDto,
  ];

  @override
  final String wireName = r'ProviderOperationViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProviderOperationViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'operation';
    yield serializers.serialize(
      object.operation,
      specifiedType: const FullType(ProviderOperationViewDtoOperationEnum),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(ProviderOperationViewDtoStateEnum),
    );
    yield r'effect_id';
    yield object.effectId == null
        ? null
        : serializers.serialize(
            object.effectId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'provider_reference';
    yield object.providerReference == null
        ? null
        : serializers.serialize(
            object.providerReference,
            specifiedType: const FullType.nullable(String),
          );
    yield r'amount_minor';
    yield object.amountMinor == null
        ? null
        : serializers.serialize(
            object.amountMinor,
            specifiedType: const FullType.nullable(String),
          );
    yield r'currency';
    yield object.currency == null
        ? null
        : serializers.serialize(
            object.currency,
            specifiedType: const FullType.nullable(String),
          );
    if (object.hostedEntryRef != null) {
      yield r'hosted_entry_ref';
      yield serializers.serialize(
        object.hostedEntryRef,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'updated_at';
    yield serializers.serialize(
      object.updatedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ProviderOperationViewDto object, {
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
    required ProviderOperationViewDtoBuilder result,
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
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'operation':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ProviderOperationViewDtoOperationEnum,
                    ),
                  )
                  as ProviderOperationViewDtoOperationEnum;
          result.operation = valueDes;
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
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ProviderOperationViewDtoStateEnum,
                    ),
                  )
                  as ProviderOperationViewDtoStateEnum;
          result.state = valueDes;
          break;
        case r'effect_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.effectId = valueDes;
          break;
        case r'provider_reference':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.providerReference = valueDes;
          break;
        case r'amount_minor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.amountMinor = valueDes;
          break;
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.currency = valueDes;
          break;
        case r'hosted_entry_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.hostedEntryRef = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        case r'updated_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.updatedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ProviderOperationViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProviderOperationViewDtoBuilder();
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

class ProviderOperationViewDtoOperationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'MANDATE')
  static const ProviderOperationViewDtoOperationEnum MANDATE =
      _$providerOperationViewDtoOperationEnum_MANDATE;
  @BuiltValueEnumConst(wireName: r'PAYOUT')
  static const ProviderOperationViewDtoOperationEnum PAYOUT =
      _$providerOperationViewDtoOperationEnum_PAYOUT;
  @BuiltValueEnumConst(wireName: r'PROMPT')
  static const ProviderOperationViewDtoOperationEnum PROMPT =
      _$providerOperationViewDtoOperationEnum_PROMPT;
  @BuiltValueEnumConst(wireName: r'TOKENIZE')
  static const ProviderOperationViewDtoOperationEnum TOKENIZE =
      _$providerOperationViewDtoOperationEnum_TOKENIZE;

  static Serializer<ProviderOperationViewDtoOperationEnum> get serializer =>
      _$providerOperationViewDtoOperationEnumSerializer;

  const ProviderOperationViewDtoOperationEnum._(String name) : super(name);

  static BuiltSet<ProviderOperationViewDtoOperationEnum> get values =>
      _$providerOperationViewDtoOperationEnumValues;
  static ProviderOperationViewDtoOperationEnum valueOf(String name) =>
      _$providerOperationViewDtoOperationEnumValueOf(name);
}

class ProviderOperationViewDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'REQUESTED')
  static const ProviderOperationViewDtoStateEnum REQUESTED =
      _$providerOperationViewDtoStateEnum_REQUESTED;
  @BuiltValueEnumConst(wireName: r'AWAITING_PROVIDER')
  static const ProviderOperationViewDtoStateEnum AWAITING_PROVIDER =
      _$providerOperationViewDtoStateEnum_AWAITING_PROVIDER;
  @BuiltValueEnumConst(wireName: r'INDETERMINATE')
  static const ProviderOperationViewDtoStateEnum INDETERMINATE =
      _$providerOperationViewDtoStateEnum_INDETERMINATE;
  @BuiltValueEnumConst(wireName: r'SUCCEEDED')
  static const ProviderOperationViewDtoStateEnum SUCCEEDED =
      _$providerOperationViewDtoStateEnum_SUCCEEDED;
  @BuiltValueEnumConst(wireName: r'FAILED')
  static const ProviderOperationViewDtoStateEnum FAILED =
      _$providerOperationViewDtoStateEnum_FAILED;
  @BuiltValueEnumConst(wireName: r'REVOKED')
  static const ProviderOperationViewDtoStateEnum REVOKED =
      _$providerOperationViewDtoStateEnum_REVOKED;

  static Serializer<ProviderOperationViewDtoStateEnum> get serializer =>
      _$providerOperationViewDtoStateEnumSerializer;

  const ProviderOperationViewDtoStateEnum._(String name) : super(name);

  static BuiltSet<ProviderOperationViewDtoStateEnum> get values =>
      _$providerOperationViewDtoStateEnumValues;
  static ProviderOperationViewDtoStateEnum valueOf(String name) =>
      _$providerOperationViewDtoStateEnumValueOf(name);
}
