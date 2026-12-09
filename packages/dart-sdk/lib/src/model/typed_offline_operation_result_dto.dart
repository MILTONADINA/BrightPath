//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'typed_offline_operation_result_dto.g.dart';

/// TypedOfflineOperationResultDto
///
/// Properties:
/// * [intentId]
/// * [catalogueOperationId]
/// * [outcome] - APPLIED: new effect; RECONCILED: existing effect resolved, no new effect.
/// * [effectId] - Effect the server committed or reconciled.
/// * [result] - Operation-defined projection.
@BuiltValue()
abstract class TypedOfflineOperationResultDto
    implements
        Built<
          TypedOfflineOperationResultDto,
          TypedOfflineOperationResultDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'catalogue_operation_id')
  String get catalogueOperationId;

  /// APPLIED: new effect; RECONCILED: existing effect resolved, no new effect.
  @BuiltValueField(wireName: r'outcome')
  TypedOfflineOperationResultDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  APPLIED,  RECONCILED,  };

  /// Effect the server committed or reconciled.
  @BuiltValueField(wireName: r'effect_id')
  String? get effectId;

  /// Operation-defined projection.
  @BuiltValueField(wireName: r'result')
  BuiltMap<String, JsonObject?>? get result;

  TypedOfflineOperationResultDto._();

  factory TypedOfflineOperationResultDto([
    void updates(TypedOfflineOperationResultDtoBuilder b),
  ]) = _$TypedOfflineOperationResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TypedOfflineOperationResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TypedOfflineOperationResultDto> get serializer =>
      _$TypedOfflineOperationResultDtoSerializer();
}

class _$TypedOfflineOperationResultDtoSerializer
    implements PrimitiveSerializer<TypedOfflineOperationResultDto> {
  @override
  final Iterable<Type> types = const [
    TypedOfflineOperationResultDto,
    _$TypedOfflineOperationResultDto,
  ];

  @override
  final String wireName = r'TypedOfflineOperationResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TypedOfflineOperationResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'catalogue_operation_id';
    yield serializers.serialize(
      object.catalogueOperationId,
      specifiedType: const FullType(String),
    );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(TypedOfflineOperationResultDtoOutcomeEnum),
    );
    yield r'effect_id';
    yield object.effectId == null
        ? null
        : serializers.serialize(
            object.effectId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'result';
    yield object.result == null
        ? null
        : serializers.serialize(
            object.result,
            specifiedType: const FullType.nullable(BuiltMap, [
              FullType(String),
              FullType.nullable(JsonObject),
            ]),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    TypedOfflineOperationResultDto object, {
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
    required TypedOfflineOperationResultDtoBuilder result,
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
        case r'catalogue_operation_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.catalogueOperationId = valueDes;
          break;
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TypedOfflineOperationResultDtoOutcomeEnum,
                    ),
                  )
                  as TypedOfflineOperationResultDtoOutcomeEnum;
          result.outcome = valueDes;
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
        case r'result':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>?;
          if (valueDes == null) continue;
          result.result.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TypedOfflineOperationResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TypedOfflineOperationResultDtoBuilder();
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

class TypedOfflineOperationResultDtoOutcomeEnum extends EnumClass {
  /// APPLIED: new effect; RECONCILED: existing effect resolved, no new effect.
  @BuiltValueEnumConst(wireName: r'APPLIED')
  static const TypedOfflineOperationResultDtoOutcomeEnum APPLIED =
      _$typedOfflineOperationResultDtoOutcomeEnum_APPLIED;

  /// APPLIED: new effect; RECONCILED: existing effect resolved, no new effect.
  @BuiltValueEnumConst(wireName: r'RECONCILED')
  static const TypedOfflineOperationResultDtoOutcomeEnum RECONCILED =
      _$typedOfflineOperationResultDtoOutcomeEnum_RECONCILED;

  static Serializer<TypedOfflineOperationResultDtoOutcomeEnum> get serializer =>
      _$typedOfflineOperationResultDtoOutcomeEnumSerializer;

  const TypedOfflineOperationResultDtoOutcomeEnum._(String name) : super(name);

  static BuiltSet<TypedOfflineOperationResultDtoOutcomeEnum> get values =>
      _$typedOfflineOperationResultDtoOutcomeEnumValues;
  static TypedOfflineOperationResultDtoOutcomeEnum valueOf(String name) =>
      _$typedOfflineOperationResultDtoOutcomeEnumValueOf(name);
}
