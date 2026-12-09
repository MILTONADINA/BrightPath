//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'recruitment_appeal_view_dto.g.dart';

/// RecruitmentAppealViewDto
///
/// Properties:
/// * [id]
/// * [applicationId]
/// * [decisionId]
/// * [kind]
/// * [statement]
/// * [originalRetained]
/// * [originalEvidenceDigest]
/// * [originalOutcome]
/// * [recordedAt]
@BuiltValue()
abstract class RecruitmentAppealViewDto
    implements
        Built<RecruitmentAppealViewDto, RecruitmentAppealViewDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'application_id')
  String get applicationId;

  @BuiltValueField(wireName: r'decision_id')
  String get decisionId;

  @BuiltValueField(wireName: r'kind')
  RecruitmentAppealViewDtoKindEnum get kind;
  // enum kindEnum {  appeal,  correction,  };

  @BuiltValueField(wireName: r'statement')
  String get statement;

  @BuiltValueField(wireName: r'original_retained')
  bool get originalRetained;

  @BuiltValueField(wireName: r'original_evidence_digest')
  String get originalEvidenceDigest;

  @BuiltValueField(wireName: r'original_outcome')
  String get originalOutcome;

  @BuiltValueField(wireName: r'recorded_at')
  DateTime get recordedAt;

  RecruitmentAppealViewDto._();

  factory RecruitmentAppealViewDto([
    void updates(RecruitmentAppealViewDtoBuilder b),
  ]) = _$RecruitmentAppealViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecruitmentAppealViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecruitmentAppealViewDto> get serializer =>
      _$RecruitmentAppealViewDtoSerializer();
}

class _$RecruitmentAppealViewDtoSerializer
    implements PrimitiveSerializer<RecruitmentAppealViewDto> {
  @override
  final Iterable<Type> types = const [
    RecruitmentAppealViewDto,
    _$RecruitmentAppealViewDto,
  ];

  @override
  final String wireName = r'RecruitmentAppealViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecruitmentAppealViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'application_id';
    yield serializers.serialize(
      object.applicationId,
      specifiedType: const FullType(String),
    );
    yield r'decision_id';
    yield serializers.serialize(
      object.decisionId,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(RecruitmentAppealViewDtoKindEnum),
    );
    yield r'statement';
    yield serializers.serialize(
      object.statement,
      specifiedType: const FullType(String),
    );
    yield r'original_retained';
    yield serializers.serialize(
      object.originalRetained,
      specifiedType: const FullType(bool),
    );
    yield r'original_evidence_digest';
    yield serializers.serialize(
      object.originalEvidenceDigest,
      specifiedType: const FullType(String),
    );
    yield r'original_outcome';
    yield serializers.serialize(
      object.originalOutcome,
      specifiedType: const FullType(String),
    );
    yield r'recorded_at';
    yield serializers.serialize(
      object.recordedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecruitmentAppealViewDto object, {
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
    required RecruitmentAppealViewDtoBuilder result,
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
        case r'application_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.applicationId = valueDes;
          break;
        case r'decision_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.decisionId = valueDes;
          break;
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecruitmentAppealViewDtoKindEnum,
                    ),
                  )
                  as RecruitmentAppealViewDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'statement':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.statement = valueDes;
          break;
        case r'original_retained':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.originalRetained = valueDes;
          break;
        case r'original_evidence_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.originalEvidenceDigest = valueDes;
          break;
        case r'original_outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.originalOutcome = valueDes;
          break;
        case r'recorded_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.recordedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecruitmentAppealViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecruitmentAppealViewDtoBuilder();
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

class RecruitmentAppealViewDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'appeal')
  static const RecruitmentAppealViewDtoKindEnum appeal =
      _$recruitmentAppealViewDtoKindEnum_appeal;
  @BuiltValueEnumConst(wireName: r'correction')
  static const RecruitmentAppealViewDtoKindEnum correction =
      _$recruitmentAppealViewDtoKindEnum_correction;

  static Serializer<RecruitmentAppealViewDtoKindEnum> get serializer =>
      _$recruitmentAppealViewDtoKindEnumSerializer;

  const RecruitmentAppealViewDtoKindEnum._(String name) : super(name);

  static BuiltSet<RecruitmentAppealViewDtoKindEnum> get values =>
      _$recruitmentAppealViewDtoKindEnumValues;
  static RecruitmentAppealViewDtoKindEnum valueOf(String name) =>
      _$recruitmentAppealViewDtoKindEnumValueOf(name);
}
