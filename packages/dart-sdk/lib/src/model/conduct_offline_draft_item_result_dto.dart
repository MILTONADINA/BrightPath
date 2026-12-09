//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'conduct_offline_draft_item_result_dto.g.dart';

/// ConductOfflineDraftItemResultDto
///
/// Properties:
/// * [intentId]
/// * [valid]
/// * [issues]
@BuiltValue()
abstract class ConductOfflineDraftItemResultDto
    implements
        Built<
          ConductOfflineDraftItemResultDto,
          ConductOfflineDraftItemResultDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'valid')
  bool get valid;

  @BuiltValueField(wireName: r'issues')
  BuiltList<ConductOfflineDraftItemResultDtoIssuesEnum> get issues;
  // enum issuesEnum {  NARRATIVE_BLANK,  OCCURRED_AFTER_REPORTED,  REPORTED_IN_FUTURE,  DUPLICATE_INTENT_IN_BATCH,  };

  ConductOfflineDraftItemResultDto._();

  factory ConductOfflineDraftItemResultDto([
    void updates(ConductOfflineDraftItemResultDtoBuilder b),
  ]) = _$ConductOfflineDraftItemResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ConductOfflineDraftItemResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ConductOfflineDraftItemResultDto> get serializer =>
      _$ConductOfflineDraftItemResultDtoSerializer();
}

class _$ConductOfflineDraftItemResultDtoSerializer
    implements PrimitiveSerializer<ConductOfflineDraftItemResultDto> {
  @override
  final Iterable<Type> types = const [
    ConductOfflineDraftItemResultDto,
    _$ConductOfflineDraftItemResultDto,
  ];

  @override
  final String wireName = r'ConductOfflineDraftItemResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ConductOfflineDraftItemResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'valid';
    yield serializers.serialize(
      object.valid,
      specifiedType: const FullType(bool),
    );
    yield r'issues';
    yield serializers.serialize(
      object.issues,
      specifiedType: const FullType(BuiltList, [
        FullType(ConductOfflineDraftItemResultDtoIssuesEnum),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ConductOfflineDraftItemResultDto object, {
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
    required ConductOfflineDraftItemResultDtoBuilder result,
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
        case r'valid':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.valid = valueDes;
          break;
        case r'issues':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(ConductOfflineDraftItemResultDtoIssuesEnum),
                    ]),
                  )
                  as BuiltList<ConductOfflineDraftItemResultDtoIssuesEnum>;
          result.issues.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ConductOfflineDraftItemResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ConductOfflineDraftItemResultDtoBuilder();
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

class ConductOfflineDraftItemResultDtoIssuesEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'NARRATIVE_BLANK')
  static const ConductOfflineDraftItemResultDtoIssuesEnum NARRATIVE_BLANK =
      _$conductOfflineDraftItemResultDtoIssuesEnum_NARRATIVE_BLANK;
  @BuiltValueEnumConst(wireName: r'OCCURRED_AFTER_REPORTED')
  static const ConductOfflineDraftItemResultDtoIssuesEnum
  OCCURRED_AFTER_REPORTED =
      _$conductOfflineDraftItemResultDtoIssuesEnum_OCCURRED_AFTER_REPORTED;
  @BuiltValueEnumConst(wireName: r'REPORTED_IN_FUTURE')
  static const ConductOfflineDraftItemResultDtoIssuesEnum REPORTED_IN_FUTURE =
      _$conductOfflineDraftItemResultDtoIssuesEnum_REPORTED_IN_FUTURE;
  @BuiltValueEnumConst(wireName: r'DUPLICATE_INTENT_IN_BATCH')
  static const ConductOfflineDraftItemResultDtoIssuesEnum
  DUPLICATE_INTENT_IN_BATCH =
      _$conductOfflineDraftItemResultDtoIssuesEnum_DUPLICATE_INTENT_IN_BATCH;

  static Serializer<ConductOfflineDraftItemResultDtoIssuesEnum>
  get serializer => _$conductOfflineDraftItemResultDtoIssuesEnumSerializer;

  const ConductOfflineDraftItemResultDtoIssuesEnum._(String name) : super(name);

  static BuiltSet<ConductOfflineDraftItemResultDtoIssuesEnum> get values =>
      _$conductOfflineDraftItemResultDtoIssuesEnumValues;
  static ConductOfflineDraftItemResultDtoIssuesEnum valueOf(String name) =>
      _$conductOfflineDraftItemResultDtoIssuesEnumValueOf(name);
}
