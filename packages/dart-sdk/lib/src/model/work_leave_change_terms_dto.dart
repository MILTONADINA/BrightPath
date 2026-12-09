//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'work_leave_change_terms_dto.g.dart';

/// WorkLeaveChangeTermsDto
///
/// Properties:
/// * [intentId]
/// * [employmentId]
/// * [expectedVersion] - Base version the edit was made against (0 = none yet)
/// * [effectiveFrom]
/// * [scheduleRef]
/// * [locationRef]
/// * [compensationRef] - Reference only; no amount is stored here
/// * [benefitsRef]
/// * [reason]
/// * [noticeRequirement]
/// * [correctsVersionId] - Version this one corrects
@BuiltValue()
abstract class WorkLeaveChangeTermsDto
    implements Built<WorkLeaveChangeTermsDto, WorkLeaveChangeTermsDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'employment_id')
  String get employmentId;

  /// Base version the edit was made against (0 = none yet)
  @BuiltValueField(wireName: r'expected_version')
  num get expectedVersion;

  @BuiltValueField(wireName: r'effective_from')
  String get effectiveFrom;

  @BuiltValueField(wireName: r'schedule_ref')
  String? get scheduleRef;

  @BuiltValueField(wireName: r'location_ref')
  String? get locationRef;

  /// Reference only; no amount is stored here
  @BuiltValueField(wireName: r'compensation_ref')
  String? get compensationRef;

  @BuiltValueField(wireName: r'benefits_ref')
  String? get benefitsRef;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'notice_requirement')
  WorkLeaveChangeTermsDtoNoticeRequirementEnum get noticeRequirement;
  // enum noticeRequirementEnum {  NONE,  NOTICE,  ACCEPTANCE,  };

  /// Version this one corrects
  @BuiltValueField(wireName: r'corrects_version_id')
  String? get correctsVersionId;

  WorkLeaveChangeTermsDto._();

  factory WorkLeaveChangeTermsDto([
    void updates(WorkLeaveChangeTermsDtoBuilder b),
  ]) = _$WorkLeaveChangeTermsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WorkLeaveChangeTermsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WorkLeaveChangeTermsDto> get serializer =>
      _$WorkLeaveChangeTermsDtoSerializer();
}

class _$WorkLeaveChangeTermsDtoSerializer
    implements PrimitiveSerializer<WorkLeaveChangeTermsDto> {
  @override
  final Iterable<Type> types = const [
    WorkLeaveChangeTermsDto,
    _$WorkLeaveChangeTermsDto,
  ];

  @override
  final String wireName = r'WorkLeaveChangeTermsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WorkLeaveChangeTermsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'employment_id';
    yield serializers.serialize(
      object.employmentId,
      specifiedType: const FullType(String),
    );
    yield r'expected_version';
    yield serializers.serialize(
      object.expectedVersion,
      specifiedType: const FullType(num),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(String),
    );
    if (object.scheduleRef != null) {
      yield r'schedule_ref';
      yield serializers.serialize(
        object.scheduleRef,
        specifiedType: const FullType(String),
      );
    }
    if (object.locationRef != null) {
      yield r'location_ref';
      yield serializers.serialize(
        object.locationRef,
        specifiedType: const FullType(String),
      );
    }
    if (object.compensationRef != null) {
      yield r'compensation_ref';
      yield serializers.serialize(
        object.compensationRef,
        specifiedType: const FullType(String),
      );
    }
    if (object.benefitsRef != null) {
      yield r'benefits_ref';
      yield serializers.serialize(
        object.benefitsRef,
        specifiedType: const FullType(String),
      );
    }
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'notice_requirement';
    yield serializers.serialize(
      object.noticeRequirement,
      specifiedType: const FullType(
        WorkLeaveChangeTermsDtoNoticeRequirementEnum,
      ),
    );
    if (object.correctsVersionId != null) {
      yield r'corrects_version_id';
      yield serializers.serialize(
        object.correctsVersionId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    WorkLeaveChangeTermsDto object, {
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
    required WorkLeaveChangeTermsDtoBuilder result,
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
        case r'employment_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.employmentId = valueDes;
          break;
        case r'expected_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.expectedVersion = valueDes;
          break;
        case r'effective_from':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.effectiveFrom = valueDes;
          break;
        case r'schedule_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.scheduleRef = valueDes;
          break;
        case r'location_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.locationRef = valueDes;
          break;
        case r'compensation_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.compensationRef = valueDes;
          break;
        case r'benefits_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.benefitsRef = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        case r'notice_requirement':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      WorkLeaveChangeTermsDtoNoticeRequirementEnum,
                    ),
                  )
                  as WorkLeaveChangeTermsDtoNoticeRequirementEnum;
          result.noticeRequirement = valueDes;
          break;
        case r'corrects_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.correctsVersionId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  WorkLeaveChangeTermsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WorkLeaveChangeTermsDtoBuilder();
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

class WorkLeaveChangeTermsDtoNoticeRequirementEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'NONE')
  static const WorkLeaveChangeTermsDtoNoticeRequirementEnum NONE =
      _$workLeaveChangeTermsDtoNoticeRequirementEnum_NONE;
  @BuiltValueEnumConst(wireName: r'NOTICE')
  static const WorkLeaveChangeTermsDtoNoticeRequirementEnum NOTICE =
      _$workLeaveChangeTermsDtoNoticeRequirementEnum_NOTICE;
  @BuiltValueEnumConst(wireName: r'ACCEPTANCE')
  static const WorkLeaveChangeTermsDtoNoticeRequirementEnum ACCEPTANCE =
      _$workLeaveChangeTermsDtoNoticeRequirementEnum_ACCEPTANCE;

  static Serializer<WorkLeaveChangeTermsDtoNoticeRequirementEnum>
  get serializer => _$workLeaveChangeTermsDtoNoticeRequirementEnumSerializer;

  const WorkLeaveChangeTermsDtoNoticeRequirementEnum._(String name)
    : super(name);

  static BuiltSet<WorkLeaveChangeTermsDtoNoticeRequirementEnum> get values =>
      _$workLeaveChangeTermsDtoNoticeRequirementEnumValues;
  static WorkLeaveChangeTermsDtoNoticeRequirementEnum valueOf(String name) =>
      _$workLeaveChangeTermsDtoNoticeRequirementEnumValueOf(name);
}
