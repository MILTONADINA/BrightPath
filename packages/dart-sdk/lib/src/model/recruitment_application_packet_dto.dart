//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/recruitment_application_packet_check_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'recruitment_application_packet_dto.g.dart';

/// RecruitmentApplicationPacketDto
///
/// Properties:
/// * [applicationId]
/// * [status]
/// * [version]
/// * [requisitionId]
/// * [requisitionRevision]
/// * [criteriaRevision]
/// * [duplicateReviewFlag]
/// * [fields] - Only allowlisted, non-protected application fields (FR-011, SC-002).
/// * [checks]
/// * [excludedCheckCount] - Checks excluded from decision evidence (for example disputed).
/// * [evidenceDigest]
@BuiltValue()
abstract class RecruitmentApplicationPacketDto
    implements
        Built<
          RecruitmentApplicationPacketDto,
          RecruitmentApplicationPacketDtoBuilder
        > {
  @BuiltValueField(wireName: r'application_id')
  String get applicationId;

  @BuiltValueField(wireName: r'status')
  RecruitmentApplicationPacketDtoStatusEnum get status;
  // enum statusEnum {  submitted,  corrected,  withdrawn,  };

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'requisition_id')
  String get requisitionId;

  @BuiltValueField(wireName: r'requisition_revision')
  num get requisitionRevision;

  @BuiltValueField(wireName: r'criteria_revision')
  num? get criteriaRevision;

  @BuiltValueField(wireName: r'duplicate_review_flag')
  bool get duplicateReviewFlag;

  /// Only allowlisted, non-protected application fields (FR-011, SC-002).
  @BuiltValueField(wireName: r'fields')
  BuiltMap<String, JsonObject?> get fields;

  @BuiltValueField(wireName: r'checks')
  BuiltList<RecruitmentApplicationPacketCheckDto> get checks;

  /// Checks excluded from decision evidence (for example disputed).
  @BuiltValueField(wireName: r'excluded_check_count')
  num get excludedCheckCount;

  @BuiltValueField(wireName: r'evidence_digest')
  String get evidenceDigest;

  RecruitmentApplicationPacketDto._();

  factory RecruitmentApplicationPacketDto([
    void updates(RecruitmentApplicationPacketDtoBuilder b),
  ]) = _$RecruitmentApplicationPacketDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecruitmentApplicationPacketDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecruitmentApplicationPacketDto> get serializer =>
      _$RecruitmentApplicationPacketDtoSerializer();
}

class _$RecruitmentApplicationPacketDtoSerializer
    implements PrimitiveSerializer<RecruitmentApplicationPacketDto> {
  @override
  final Iterable<Type> types = const [
    RecruitmentApplicationPacketDto,
    _$RecruitmentApplicationPacketDto,
  ];

  @override
  final String wireName = r'RecruitmentApplicationPacketDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecruitmentApplicationPacketDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'application_id';
    yield serializers.serialize(
      object.applicationId,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(RecruitmentApplicationPacketDtoStatusEnum),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'requisition_id';
    yield serializers.serialize(
      object.requisitionId,
      specifiedType: const FullType(String),
    );
    yield r'requisition_revision';
    yield serializers.serialize(
      object.requisitionRevision,
      specifiedType: const FullType(num),
    );
    yield r'criteria_revision';
    yield object.criteriaRevision == null
        ? null
        : serializers.serialize(
            object.criteriaRevision,
            specifiedType: const FullType.nullable(num),
          );
    yield r'duplicate_review_flag';
    yield serializers.serialize(
      object.duplicateReviewFlag,
      specifiedType: const FullType(bool),
    );
    yield r'fields';
    yield serializers.serialize(
      object.fields,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType.nullable(JsonObject),
      ]),
    );
    yield r'checks';
    yield serializers.serialize(
      object.checks,
      specifiedType: const FullType(BuiltList, [
        FullType(RecruitmentApplicationPacketCheckDto),
      ]),
    );
    yield r'excluded_check_count';
    yield serializers.serialize(
      object.excludedCheckCount,
      specifiedType: const FullType(num),
    );
    yield r'evidence_digest';
    yield serializers.serialize(
      object.evidenceDigest,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecruitmentApplicationPacketDto object, {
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
    required RecruitmentApplicationPacketDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'application_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.applicationId = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecruitmentApplicationPacketDtoStatusEnum,
                    ),
                  )
                  as RecruitmentApplicationPacketDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'requisition_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.requisitionId = valueDes;
          break;
        case r'requisition_revision':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.requisitionRevision = valueDes;
          break;
        case r'criteria_revision':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.criteriaRevision = valueDes;
          break;
        case r'duplicate_review_flag':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.duplicateReviewFlag = valueDes;
          break;
        case r'fields':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>;
          result.fields.replace(valueDes);
          break;
        case r'checks':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(RecruitmentApplicationPacketCheckDto),
                    ]),
                  )
                  as BuiltList<RecruitmentApplicationPacketCheckDto>;
          result.checks.replace(valueDes);
          break;
        case r'excluded_check_count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.excludedCheckCount = valueDes;
          break;
        case r'evidence_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.evidenceDigest = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecruitmentApplicationPacketDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecruitmentApplicationPacketDtoBuilder();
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

class RecruitmentApplicationPacketDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'submitted')
  static const RecruitmentApplicationPacketDtoStatusEnum submitted =
      _$recruitmentApplicationPacketDtoStatusEnum_submitted;
  @BuiltValueEnumConst(wireName: r'corrected')
  static const RecruitmentApplicationPacketDtoStatusEnum corrected =
      _$recruitmentApplicationPacketDtoStatusEnum_corrected;
  @BuiltValueEnumConst(wireName: r'withdrawn')
  static const RecruitmentApplicationPacketDtoStatusEnum withdrawn =
      _$recruitmentApplicationPacketDtoStatusEnum_withdrawn;

  static Serializer<RecruitmentApplicationPacketDtoStatusEnum> get serializer =>
      _$recruitmentApplicationPacketDtoStatusEnumSerializer;

  const RecruitmentApplicationPacketDtoStatusEnum._(String name) : super(name);

  static BuiltSet<RecruitmentApplicationPacketDtoStatusEnum> get values =>
      _$recruitmentApplicationPacketDtoStatusEnumValues;
  static RecruitmentApplicationPacketDtoStatusEnum valueOf(String name) =>
      _$recruitmentApplicationPacketDtoStatusEnumValueOf(name);
}
