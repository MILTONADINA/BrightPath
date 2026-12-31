//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'catalogue_decision_view_dto.g.dart';

/// CatalogueDecisionViewDto
///
/// Properties:
/// * [decisionVersion]
/// * [decision]
/// * [actorId]
/// * [reviewRef]
/// * [reason]
/// * [decidedAt]
@BuiltValue()
abstract class CatalogueDecisionViewDto
    implements
        Built<CatalogueDecisionViewDto, CatalogueDecisionViewDtoBuilder> {
  @BuiltValueField(wireName: r'decision_version')
  num get decisionVersion;

  @BuiltValueField(wireName: r'decision')
  CatalogueDecisionViewDtoDecisionEnum get decision;
  // enum decisionEnum {  reviewed,  revoked,  };

  @BuiltValueField(wireName: r'actor_id')
  String get actorId;

  @BuiltValueField(wireName: r'review_ref')
  String get reviewRef;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'decided_at')
  DateTime get decidedAt;

  CatalogueDecisionViewDto._();

  factory CatalogueDecisionViewDto(
          [void updates(CatalogueDecisionViewDtoBuilder b)]) =
      _$CatalogueDecisionViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CatalogueDecisionViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CatalogueDecisionViewDto> get serializer =>
      _$CatalogueDecisionViewDtoSerializer();
}

class _$CatalogueDecisionViewDtoSerializer
    implements PrimitiveSerializer<CatalogueDecisionViewDto> {
  @override
  final Iterable<Type> types = const [
    CatalogueDecisionViewDto,
    _$CatalogueDecisionViewDto
  ];

  @override
  final String wireName = r'CatalogueDecisionViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CatalogueDecisionViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'decision_version';
    yield serializers.serialize(
      object.decisionVersion,
      specifiedType: const FullType(num),
    );
    yield r'decision';
    yield serializers.serialize(
      object.decision,
      specifiedType: const FullType(CatalogueDecisionViewDtoDecisionEnum),
    );
    yield r'actor_id';
    yield serializers.serialize(
      object.actorId,
      specifiedType: const FullType(String),
    );
    yield r'review_ref';
    yield serializers.serialize(
      object.reviewRef,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'decided_at';
    yield serializers.serialize(
      object.decidedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CatalogueDecisionViewDto object, {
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
    required CatalogueDecisionViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'decision_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.decisionVersion = valueDes;
          break;
        case r'decision':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(CatalogueDecisionViewDtoDecisionEnum),
          ) as CatalogueDecisionViewDtoDecisionEnum;
          result.decision = valueDes;
          break;
        case r'actor_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.actorId = valueDes;
          break;
        case r'review_ref':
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
        case r'decided_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.decidedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CatalogueDecisionViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CatalogueDecisionViewDtoBuilder();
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

class CatalogueDecisionViewDtoDecisionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'reviewed')
  static const CatalogueDecisionViewDtoDecisionEnum reviewed =
      _$catalogueDecisionViewDtoDecisionEnum_reviewed;
  @BuiltValueEnumConst(wireName: r'revoked')
  static const CatalogueDecisionViewDtoDecisionEnum revoked =
      _$catalogueDecisionViewDtoDecisionEnum_revoked;

  static Serializer<CatalogueDecisionViewDtoDecisionEnum> get serializer =>
      _$catalogueDecisionViewDtoDecisionEnumSerializer;

  const CatalogueDecisionViewDtoDecisionEnum._(String name) : super(name);

  static BuiltSet<CatalogueDecisionViewDtoDecisionEnum> get values =>
      _$catalogueDecisionViewDtoDecisionEnumValues;
  static CatalogueDecisionViewDtoDecisionEnum valueOf(String name) =>
      _$catalogueDecisionViewDtoDecisionEnumValueOf(name);
}
