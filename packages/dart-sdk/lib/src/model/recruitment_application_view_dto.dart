//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'recruitment_application_view_dto.g.dart';

/// RecruitmentApplicationViewDto
///
/// Properties:
/// * [id]
/// * [requisitionId]
/// * [requisitionRevision]
/// * [version]
/// * [fields] - The submitted application fields, as stored (JSON).
/// * [duplicateReviewFlag]
/// * [status]
/// * [submittedAt]
/// * [withdrawnAt]
@BuiltValue()
abstract class RecruitmentApplicationViewDto
    implements
        Built<
          RecruitmentApplicationViewDto,
          RecruitmentApplicationViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'requisition_id')
  String get requisitionId;

  @BuiltValueField(wireName: r'requisition_revision')
  num get requisitionRevision;

  @BuiltValueField(wireName: r'version')
  num get version;

  /// The submitted application fields, as stored (JSON).
  @BuiltValueField(wireName: r'fields')
  BuiltMap<String, JsonObject?> get fields;

  @BuiltValueField(wireName: r'duplicate_review_flag')
  bool get duplicateReviewFlag;

  @BuiltValueField(wireName: r'status')
  RecruitmentApplicationViewDtoStatusEnum get status;
  // enum statusEnum {  submitted,  corrected,  withdrawn,  };

  @BuiltValueField(wireName: r'submitted_at')
  DateTime get submittedAt;

  @BuiltValueField(wireName: r'withdrawn_at')
  DateTime? get withdrawnAt;

  RecruitmentApplicationViewDto._();

  factory RecruitmentApplicationViewDto([
    void updates(RecruitmentApplicationViewDtoBuilder b),
  ]) = _$RecruitmentApplicationViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecruitmentApplicationViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecruitmentApplicationViewDto> get serializer =>
      _$RecruitmentApplicationViewDtoSerializer();
}

class _$RecruitmentApplicationViewDtoSerializer
    implements PrimitiveSerializer<RecruitmentApplicationViewDto> {
  @override
  final Iterable<Type> types = const [
    RecruitmentApplicationViewDto,
    _$RecruitmentApplicationViewDto,
  ];

  @override
  final String wireName = r'RecruitmentApplicationViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecruitmentApplicationViewDto object, {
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
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'fields';
    yield serializers.serialize(
      object.fields,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType.nullable(JsonObject),
      ]),
    );
    yield r'duplicate_review_flag';
    yield serializers.serialize(
      object.duplicateReviewFlag,
      specifiedType: const FullType(bool),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(RecruitmentApplicationViewDtoStatusEnum),
    );
    yield r'submitted_at';
    yield serializers.serialize(
      object.submittedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'withdrawn_at';
    yield object.withdrawnAt == null
        ? null
        : serializers.serialize(
            object.withdrawnAt,
            specifiedType: const FullType.nullable(DateTime),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecruitmentApplicationViewDto object, {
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
    required RecruitmentApplicationViewDtoBuilder result,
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
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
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
        case r'duplicate_review_flag':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.duplicateReviewFlag = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecruitmentApplicationViewDtoStatusEnum,
                    ),
                  )
                  as RecruitmentApplicationViewDtoStatusEnum;
          result.status = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecruitmentApplicationViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecruitmentApplicationViewDtoBuilder();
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

class RecruitmentApplicationViewDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'submitted')
  static const RecruitmentApplicationViewDtoStatusEnum submitted =
      _$recruitmentApplicationViewDtoStatusEnum_submitted;
  @BuiltValueEnumConst(wireName: r'corrected')
  static const RecruitmentApplicationViewDtoStatusEnum corrected =
      _$recruitmentApplicationViewDtoStatusEnum_corrected;
  @BuiltValueEnumConst(wireName: r'withdrawn')
  static const RecruitmentApplicationViewDtoStatusEnum withdrawn =
      _$recruitmentApplicationViewDtoStatusEnum_withdrawn;

  static Serializer<RecruitmentApplicationViewDtoStatusEnum> get serializer =>
      _$recruitmentApplicationViewDtoStatusEnumSerializer;

  const RecruitmentApplicationViewDtoStatusEnum._(String name) : super(name);

  static BuiltSet<RecruitmentApplicationViewDtoStatusEnum> get values =>
      _$recruitmentApplicationViewDtoStatusEnumValues;
  static RecruitmentApplicationViewDtoStatusEnum valueOf(String name) =>
      _$recruitmentApplicationViewDtoStatusEnumValueOf(name);
}
