//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/recruitment_application_inbox_completeness_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'recruitment_application_inbox_item_dto.g.dart';

/// RecruitmentApplicationInboxItemDto
///
/// Properties:
/// * [id]
/// * [requisitionId]
/// * [requisitionRevision] - The requisition revision the application was made against.
/// * [requisitionRevisionChanged] - True when the requisition has been edited since this application was made.
/// * [version]
/// * [status]
/// * [fullName] - The name as the applicant wrote it.
/// * [duplicateReviewFlag] - A possible duplicate for a human to look at; applicants are never merged.
/// * [submittedAt]
/// * [withdrawnAt]
/// * [completeness] - Null when no recruitment policy is published for the school.
@BuiltValue()
abstract class RecruitmentApplicationInboxItemDto
    implements
        Built<
          RecruitmentApplicationInboxItemDto,
          RecruitmentApplicationInboxItemDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'requisition_id')
  String get requisitionId;

  /// The requisition revision the application was made against.
  @BuiltValueField(wireName: r'requisition_revision')
  num get requisitionRevision;

  /// True when the requisition has been edited since this application was made.
  @BuiltValueField(wireName: r'requisition_revision_changed')
  bool get requisitionRevisionChanged;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'status')
  RecruitmentApplicationInboxItemDtoStatusEnum get status;
  // enum statusEnum {  submitted,  corrected,  withdrawn,  };

  /// The name as the applicant wrote it.
  @BuiltValueField(wireName: r'full_name')
  String? get fullName;

  /// A possible duplicate for a human to look at; applicants are never merged.
  @BuiltValueField(wireName: r'duplicate_review_flag')
  bool get duplicateReviewFlag;

  @BuiltValueField(wireName: r'submitted_at')
  DateTime get submittedAt;

  @BuiltValueField(wireName: r'withdrawn_at')
  DateTime? get withdrawnAt;

  /// Null when no recruitment policy is published for the school.
  @BuiltValueField(wireName: r'completeness')
  RecruitmentApplicationInboxCompletenessDto? get completeness;

  RecruitmentApplicationInboxItemDto._();

  factory RecruitmentApplicationInboxItemDto([
    void updates(RecruitmentApplicationInboxItemDtoBuilder b),
  ]) = _$RecruitmentApplicationInboxItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecruitmentApplicationInboxItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecruitmentApplicationInboxItemDto> get serializer =>
      _$RecruitmentApplicationInboxItemDtoSerializer();
}

class _$RecruitmentApplicationInboxItemDtoSerializer
    implements PrimitiveSerializer<RecruitmentApplicationInboxItemDto> {
  @override
  final Iterable<Type> types = const [
    RecruitmentApplicationInboxItemDto,
    _$RecruitmentApplicationInboxItemDto,
  ];

  @override
  final String wireName = r'RecruitmentApplicationInboxItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecruitmentApplicationInboxItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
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
    yield r'requisition_revision_changed';
    yield serializers.serialize(
      object.requisitionRevisionChanged,
      specifiedType: const FullType(bool),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(
        RecruitmentApplicationInboxItemDtoStatusEnum,
      ),
    );
    if (object.fullName != null) {
      yield r'full_name';
      yield serializers.serialize(
        object.fullName,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'duplicate_review_flag';
    yield serializers.serialize(
      object.duplicateReviewFlag,
      specifiedType: const FullType(bool),
    );
    yield r'submitted_at';
    yield serializers.serialize(
      object.submittedAt,
      specifiedType: const FullType(DateTime),
    );
    if (object.withdrawnAt != null) {
      yield r'withdrawn_at';
      yield serializers.serialize(
        object.withdrawnAt,
        specifiedType: const FullType.nullable(DateTime),
      );
    }
    if (object.completeness != null) {
      yield r'completeness';
      yield serializers.serialize(
        object.completeness,
        specifiedType: const FullType.nullable(
          RecruitmentApplicationInboxCompletenessDto,
        ),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    RecruitmentApplicationInboxItemDto object, {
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
    required RecruitmentApplicationInboxItemDtoBuilder result,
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
        case r'requisition_revision_changed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.requisitionRevisionChanged = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecruitmentApplicationInboxItemDtoStatusEnum,
                    ),
                  )
                  as RecruitmentApplicationInboxItemDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'full_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.fullName = valueDes;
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
        case r'submitted_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.submittedAt = valueDes;
          break;
        case r'withdrawn_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.withdrawnAt = valueDes;
          break;
        case r'completeness':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      RecruitmentApplicationInboxCompletenessDto,
                    ),
                  )
                  as RecruitmentApplicationInboxCompletenessDto?;
          if (valueDes == null) continue;
          result.completeness.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecruitmentApplicationInboxItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecruitmentApplicationInboxItemDtoBuilder();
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

class RecruitmentApplicationInboxItemDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'submitted')
  static const RecruitmentApplicationInboxItemDtoStatusEnum submitted =
      _$recruitmentApplicationInboxItemDtoStatusEnum_submitted;
  @BuiltValueEnumConst(wireName: r'corrected')
  static const RecruitmentApplicationInboxItemDtoStatusEnum corrected =
      _$recruitmentApplicationInboxItemDtoStatusEnum_corrected;
  @BuiltValueEnumConst(wireName: r'withdrawn')
  static const RecruitmentApplicationInboxItemDtoStatusEnum withdrawn =
      _$recruitmentApplicationInboxItemDtoStatusEnum_withdrawn;

  static Serializer<RecruitmentApplicationInboxItemDtoStatusEnum>
  get serializer => _$recruitmentApplicationInboxItemDtoStatusEnumSerializer;

  const RecruitmentApplicationInboxItemDtoStatusEnum._(String name)
    : super(name);

  static BuiltSet<RecruitmentApplicationInboxItemDtoStatusEnum> get values =>
      _$recruitmentApplicationInboxItemDtoStatusEnumValues;
  static RecruitmentApplicationInboxItemDtoStatusEnum valueOf(String name) =>
      _$recruitmentApplicationInboxItemDtoStatusEnumValueOf(name);
}
