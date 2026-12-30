//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'catalogue_source_decision_dto.g.dart';

/// CatalogueSourceDecisionDto
///
/// Properties:
/// * [intentId] - The caller intent (FR-016)
/// * [decision]
/// * [reviewRef]
/// * [reason]
@BuiltValue()
abstract class CatalogueSourceDecisionDto
    implements
        Built<CatalogueSourceDecisionDto, CatalogueSourceDecisionDtoBuilder> {
  /// The caller intent (FR-016)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'decision')
  CatalogueSourceDecisionDtoDecisionEnum get decision;
  // enum decisionEnum {  reviewed,  revoked,  };

  @BuiltValueField(wireName: r'reviewRef')
  String get reviewRef;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  CatalogueSourceDecisionDto._();

  factory CatalogueSourceDecisionDto(
          [void updates(CatalogueSourceDecisionDtoBuilder b)]) =
      _$CatalogueSourceDecisionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CatalogueSourceDecisionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CatalogueSourceDecisionDto> get serializer =>
      _$CatalogueSourceDecisionDtoSerializer();
}

class _$CatalogueSourceDecisionDtoSerializer
    implements PrimitiveSerializer<CatalogueSourceDecisionDto> {
  @override
  final Iterable<Type> types = const [
    CatalogueSourceDecisionDto,
    _$CatalogueSourceDecisionDto
  ];

  @override
  final String wireName = r'CatalogueSourceDecisionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CatalogueSourceDecisionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'decision';
    yield serializers.serialize(
      object.decision,
      specifiedType: const FullType(CatalogueSourceDecisionDtoDecisionEnum),
    );
    yield r'reviewRef';
    yield serializers.serialize(
      object.reviewRef,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CatalogueSourceDecisionDto object, {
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
    required CatalogueSourceDecisionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'decision':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(CatalogueSourceDecisionDtoDecisionEnum),
          ) as CatalogueSourceDecisionDtoDecisionEnum;
          result.decision = valueDes;
          break;
        case r'reviewRef':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reviewRef = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CatalogueSourceDecisionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CatalogueSourceDecisionDtoBuilder();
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

class CatalogueSourceDecisionDtoDecisionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'reviewed')
  static const CatalogueSourceDecisionDtoDecisionEnum reviewed =
      _$catalogueSourceDecisionDtoDecisionEnum_reviewed;
  @BuiltValueEnumConst(wireName: r'revoked')
  static const CatalogueSourceDecisionDtoDecisionEnum revoked =
      _$catalogueSourceDecisionDtoDecisionEnum_revoked;

  static Serializer<CatalogueSourceDecisionDtoDecisionEnum> get serializer =>
      _$catalogueSourceDecisionDtoDecisionEnumSerializer;

  const CatalogueSourceDecisionDtoDecisionEnum._(String name) : super(name);

  static BuiltSet<CatalogueSourceDecisionDtoDecisionEnum> get values =>
      _$catalogueSourceDecisionDtoDecisionEnumValues;
  static CatalogueSourceDecisionDtoDecisionEnum valueOf(String name) =>
      _$catalogueSourceDecisionDtoDecisionEnumValueOf(name);
}
