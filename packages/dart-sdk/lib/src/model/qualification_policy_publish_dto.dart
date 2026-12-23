//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/qualification_evidence_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'qualification_policy_publish_dto.g.dart';

/// QualificationPolicyPublishDto
///
/// Properties:
/// * [organizationId]
/// * [programmeId]
/// * [version]
/// * [supersedesId]
/// * [effectiveFrom]
/// * [effectiveTo]
/// * [reason]
/// * [evidence]
/// * [intentId]
/// * [codes]
/// * [draftId]
@BuiltValue()
abstract class QualificationPolicyPublishDto
    implements
        Built<QualificationPolicyPublishDto,
            QualificationPolicyPublishDtoBuilder> {
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'programme_id')
  String get programmeId;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'supersedes_id')
  String? get supersedesId;

  @BuiltValueField(wireName: r'effective_from')
  DateTime get effectiveFrom;

  @BuiltValueField(wireName: r'effective_to')
  DateTime get effectiveTo;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'evidence')
  BuiltList<QualificationEvidenceDto> get evidence;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'codes')
  BuiltList<String> get codes;

  @BuiltValueField(wireName: r'draft_id')
  String get draftId;

  QualificationPolicyPublishDto._();

  factory QualificationPolicyPublishDto(
          [void updates(QualificationPolicyPublishDtoBuilder b)]) =
      _$QualificationPolicyPublishDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(QualificationPolicyPublishDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<QualificationPolicyPublishDto> get serializer =>
      _$QualificationPolicyPublishDtoSerializer();
}

class _$QualificationPolicyPublishDtoSerializer
    implements PrimitiveSerializer<QualificationPolicyPublishDto> {
  @override
  final Iterable<Type> types = const [
    QualificationPolicyPublishDto,
    _$QualificationPolicyPublishDto
  ];

  @override
  final String wireName = r'QualificationPolicyPublishDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    QualificationPolicyPublishDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'programme_id';
    yield serializers.serialize(
      object.programmeId,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    if (object.supersedesId != null) {
      yield r'supersedes_id';
      yield serializers.serialize(
        object.supersedesId,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(DateTime),
    );
    yield r'effective_to';
    yield serializers.serialize(
      object.effectiveTo,
      specifiedType: const FullType(DateTime),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'evidence';
    yield serializers.serialize(
      object.evidence,
      specifiedType:
          const FullType(BuiltList, [FullType(QualificationEvidenceDto)]),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'codes';
    yield serializers.serialize(
      object.codes,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'draft_id';
    yield serializers.serialize(
      object.draftId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    QualificationPolicyPublishDto object, {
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
    required QualificationPolicyPublishDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        case r'programme_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.programmeId = valueDes;
          break;
        case r'version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.version = valueDes;
          break;
        case r'supersedes_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.supersedesId = valueDes;
          break;
        case r'effective_from':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.effectiveFrom = valueDes;
          break;
        case r'effective_to':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.effectiveTo = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'evidence':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(QualificationEvidenceDto)]),
          ) as BuiltList<QualificationEvidenceDto>;
          result.evidence.replace(valueDes);
          break;
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'codes':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.codes.replace(valueDes);
          break;
        case r'draft_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.draftId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  QualificationPolicyPublishDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = QualificationPolicyPublishDtoBuilder();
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
