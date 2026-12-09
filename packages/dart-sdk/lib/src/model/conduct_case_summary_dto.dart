//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'conduct_case_summary_dto.g.dart';

/// ConductCaseSummaryDto
///
/// Properties:
/// * [incidentId]
/// * [allegationId]
/// * [learnerStatus] - Learner-facing status; an allegation is never a finding
/// * [reportedAt]
/// * [grantedPartitions]
/// * [withheldPartitions] - Withheld partitions by class name only, never content
@BuiltValue()
abstract class ConductCaseSummaryDto
    implements Built<ConductCaseSummaryDto, ConductCaseSummaryDtoBuilder> {
  @BuiltValueField(wireName: r'incident_id')
  String get incidentId;

  @BuiltValueField(wireName: r'allegation_id')
  String? get allegationId;

  /// Learner-facing status; an allegation is never a finding
  @BuiltValueField(wireName: r'learner_status')
  String get learnerStatus;

  @BuiltValueField(wireName: r'reported_at')
  DateTime? get reportedAt;

  @BuiltValueField(wireName: r'granted_partitions')
  BuiltList<ConductCaseSummaryDtoGrantedPartitionsEnum> get grantedPartitions;
  // enum grantedPartitionsEnum {  allegation,  witness,  protected_evidence,  safeguarding,  appeal,  outcome,  };

  /// Withheld partitions by class name only, never content
  @BuiltValueField(wireName: r'withheld_partitions')
  BuiltList<ConductCaseSummaryDtoWithheldPartitionsEnum> get withheldPartitions;
  // enum withheldPartitionsEnum {  allegation,  witness,  protected_evidence,  safeguarding,  appeal,  outcome,  };

  ConductCaseSummaryDto._();

  factory ConductCaseSummaryDto([
    void updates(ConductCaseSummaryDtoBuilder b),
  ]) = _$ConductCaseSummaryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ConductCaseSummaryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ConductCaseSummaryDto> get serializer =>
      _$ConductCaseSummaryDtoSerializer();
}

class _$ConductCaseSummaryDtoSerializer
    implements PrimitiveSerializer<ConductCaseSummaryDto> {
  @override
  final Iterable<Type> types = const [
    ConductCaseSummaryDto,
    _$ConductCaseSummaryDto,
  ];

  @override
  final String wireName = r'ConductCaseSummaryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ConductCaseSummaryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'incident_id';
    yield serializers.serialize(
      object.incidentId,
      specifiedType: const FullType(String),
    );
    yield r'allegation_id';
    yield object.allegationId == null
        ? null
        : serializers.serialize(
            object.allegationId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'learner_status';
    yield serializers.serialize(
      object.learnerStatus,
      specifiedType: const FullType(String),
    );
    yield r'reported_at';
    yield object.reportedAt == null
        ? null
        : serializers.serialize(
            object.reportedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'granted_partitions';
    yield serializers.serialize(
      object.grantedPartitions,
      specifiedType: const FullType(BuiltList, [
        FullType(ConductCaseSummaryDtoGrantedPartitionsEnum),
      ]),
    );
    yield r'withheld_partitions';
    yield serializers.serialize(
      object.withheldPartitions,
      specifiedType: const FullType(BuiltList, [
        FullType(ConductCaseSummaryDtoWithheldPartitionsEnum),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ConductCaseSummaryDto object, {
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
    required ConductCaseSummaryDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'incident_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.incidentId = valueDes;
          break;
        case r'allegation_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.allegationId = valueDes;
          break;
        case r'learner_status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerStatus = valueDes;
          break;
        case r'reported_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.reportedAt = valueDes;
          break;
        case r'granted_partitions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(ConductCaseSummaryDtoGrantedPartitionsEnum),
                    ]),
                  )
                  as BuiltList<ConductCaseSummaryDtoGrantedPartitionsEnum>;
          result.grantedPartitions.replace(valueDes);
          break;
        case r'withheld_partitions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(ConductCaseSummaryDtoWithheldPartitionsEnum),
                    ]),
                  )
                  as BuiltList<ConductCaseSummaryDtoWithheldPartitionsEnum>;
          result.withheldPartitions.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ConductCaseSummaryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ConductCaseSummaryDtoBuilder();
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

class ConductCaseSummaryDtoGrantedPartitionsEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'allegation')
  static const ConductCaseSummaryDtoGrantedPartitionsEnum allegation =
      _$conductCaseSummaryDtoGrantedPartitionsEnum_allegation;
  @BuiltValueEnumConst(wireName: r'witness')
  static const ConductCaseSummaryDtoGrantedPartitionsEnum witness =
      _$conductCaseSummaryDtoGrantedPartitionsEnum_witness;
  @BuiltValueEnumConst(wireName: r'protected_evidence')
  static const ConductCaseSummaryDtoGrantedPartitionsEnum protectedEvidence =
      _$conductCaseSummaryDtoGrantedPartitionsEnum_protectedEvidence;
  @BuiltValueEnumConst(wireName: r'safeguarding')
  static const ConductCaseSummaryDtoGrantedPartitionsEnum safeguarding =
      _$conductCaseSummaryDtoGrantedPartitionsEnum_safeguarding;
  @BuiltValueEnumConst(wireName: r'appeal')
  static const ConductCaseSummaryDtoGrantedPartitionsEnum appeal =
      _$conductCaseSummaryDtoGrantedPartitionsEnum_appeal;
  @BuiltValueEnumConst(wireName: r'outcome')
  static const ConductCaseSummaryDtoGrantedPartitionsEnum outcome =
      _$conductCaseSummaryDtoGrantedPartitionsEnum_outcome;

  static Serializer<ConductCaseSummaryDtoGrantedPartitionsEnum>
  get serializer => _$conductCaseSummaryDtoGrantedPartitionsEnumSerializer;

  const ConductCaseSummaryDtoGrantedPartitionsEnum._(String name) : super(name);

  static BuiltSet<ConductCaseSummaryDtoGrantedPartitionsEnum> get values =>
      _$conductCaseSummaryDtoGrantedPartitionsEnumValues;
  static ConductCaseSummaryDtoGrantedPartitionsEnum valueOf(String name) =>
      _$conductCaseSummaryDtoGrantedPartitionsEnumValueOf(name);
}

class ConductCaseSummaryDtoWithheldPartitionsEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'allegation')
  static const ConductCaseSummaryDtoWithheldPartitionsEnum allegation =
      _$conductCaseSummaryDtoWithheldPartitionsEnum_allegation;
  @BuiltValueEnumConst(wireName: r'witness')
  static const ConductCaseSummaryDtoWithheldPartitionsEnum witness =
      _$conductCaseSummaryDtoWithheldPartitionsEnum_witness;
  @BuiltValueEnumConst(wireName: r'protected_evidence')
  static const ConductCaseSummaryDtoWithheldPartitionsEnum protectedEvidence =
      _$conductCaseSummaryDtoWithheldPartitionsEnum_protectedEvidence;
  @BuiltValueEnumConst(wireName: r'safeguarding')
  static const ConductCaseSummaryDtoWithheldPartitionsEnum safeguarding =
      _$conductCaseSummaryDtoWithheldPartitionsEnum_safeguarding;
  @BuiltValueEnumConst(wireName: r'appeal')
  static const ConductCaseSummaryDtoWithheldPartitionsEnum appeal =
      _$conductCaseSummaryDtoWithheldPartitionsEnum_appeal;
  @BuiltValueEnumConst(wireName: r'outcome')
  static const ConductCaseSummaryDtoWithheldPartitionsEnum outcome =
      _$conductCaseSummaryDtoWithheldPartitionsEnum_outcome;

  static Serializer<ConductCaseSummaryDtoWithheldPartitionsEnum>
  get serializer => _$conductCaseSummaryDtoWithheldPartitionsEnumSerializer;

  const ConductCaseSummaryDtoWithheldPartitionsEnum._(String name)
    : super(name);

  static BuiltSet<ConductCaseSummaryDtoWithheldPartitionsEnum> get values =>
      _$conductCaseSummaryDtoWithheldPartitionsEnumValues;
  static ConductCaseSummaryDtoWithheldPartitionsEnum valueOf(String name) =>
      _$conductCaseSummaryDtoWithheldPartitionsEnumValueOf(name);
}
