//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_boundary_assignment_view_dto.g.dart';

/// RecordBoundaryAssignmentViewDto
///
/// Properties:
/// * [id]
/// * [assignmentKey]
/// * [versionNo]
/// * [staffId]
/// * [cohortVersionId]
/// * [subjectCode]
/// * [effectiveFrom]
/// * [effectiveTo]
/// * [status]
/// * [publishedAt]
@BuiltValue()
abstract class RecordBoundaryAssignmentViewDto
    implements
        Built<
          RecordBoundaryAssignmentViewDto,
          RecordBoundaryAssignmentViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'assignment_key')
  String get assignmentKey;

  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

  @BuiltValueField(wireName: r'staff_id')
  String get staffId;

  @BuiltValueField(wireName: r'cohort_version_id')
  String get cohortVersionId;

  @BuiltValueField(wireName: r'subject_code')
  String get subjectCode;

  @BuiltValueField(wireName: r'effective_from')
  String get effectiveFrom;

  @BuiltValueField(wireName: r'effective_to')
  String? get effectiveTo;

  @BuiltValueField(wireName: r'status')
  RecordBoundaryAssignmentViewDtoStatusEnum get status;
  // enum statusEnum {  published,  superseded,  };

  @BuiltValueField(wireName: r'published_at')
  String get publishedAt;

  RecordBoundaryAssignmentViewDto._();

  factory RecordBoundaryAssignmentViewDto([
    void updates(RecordBoundaryAssignmentViewDtoBuilder b),
  ]) = _$RecordBoundaryAssignmentViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordBoundaryAssignmentViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordBoundaryAssignmentViewDto> get serializer =>
      _$RecordBoundaryAssignmentViewDtoSerializer();
}

class _$RecordBoundaryAssignmentViewDtoSerializer
    implements PrimitiveSerializer<RecordBoundaryAssignmentViewDto> {
  @override
  final Iterable<Type> types = const [
    RecordBoundaryAssignmentViewDto,
    _$RecordBoundaryAssignmentViewDto,
  ];

  @override
  final String wireName = r'RecordBoundaryAssignmentViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordBoundaryAssignmentViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'assignment_key';
    yield serializers.serialize(
      object.assignmentKey,
      specifiedType: const FullType(String),
    );
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(num),
    );
    yield r'staff_id';
    yield serializers.serialize(
      object.staffId,
      specifiedType: const FullType(String),
    );
    yield r'cohort_version_id';
    yield serializers.serialize(
      object.cohortVersionId,
      specifiedType: const FullType(String),
    );
    yield r'subject_code';
    yield serializers.serialize(
      object.subjectCode,
      specifiedType: const FullType(String),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(String),
    );
    if (object.effectiveTo != null) {
      yield r'effective_to';
      yield serializers.serialize(
        object.effectiveTo,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(RecordBoundaryAssignmentViewDtoStatusEnum),
    );
    yield r'published_at';
    yield serializers.serialize(
      object.publishedAt,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordBoundaryAssignmentViewDto object, {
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
    required RecordBoundaryAssignmentViewDtoBuilder result,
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
        case r'assignment_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.assignmentKey = valueDes;
          break;
        case r'version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.versionNo = valueDes;
          break;
        case r'staff_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.staffId = valueDes;
          break;
        case r'cohort_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.cohortVersionId = valueDes;
          break;
        case r'subject_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.subjectCode = valueDes;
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
        case r'effective_to':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.effectiveTo = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordBoundaryAssignmentViewDtoStatusEnum,
                    ),
                  )
                  as RecordBoundaryAssignmentViewDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'published_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.publishedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordBoundaryAssignmentViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordBoundaryAssignmentViewDtoBuilder();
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

class RecordBoundaryAssignmentViewDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'published')
  static const RecordBoundaryAssignmentViewDtoStatusEnum published =
      _$recordBoundaryAssignmentViewDtoStatusEnum_published;
  @BuiltValueEnumConst(wireName: r'superseded')
  static const RecordBoundaryAssignmentViewDtoStatusEnum superseded =
      _$recordBoundaryAssignmentViewDtoStatusEnum_superseded;

  static Serializer<RecordBoundaryAssignmentViewDtoStatusEnum> get serializer =>
      _$recordBoundaryAssignmentViewDtoStatusEnumSerializer;

  const RecordBoundaryAssignmentViewDtoStatusEnum._(String name) : super(name);

  static BuiltSet<RecordBoundaryAssignmentViewDtoStatusEnum> get values =>
      _$recordBoundaryAssignmentViewDtoStatusEnumValues;
  static RecordBoundaryAssignmentViewDtoStatusEnum valueOf(String name) =>
      _$recordBoundaryAssignmentViewDtoStatusEnumValueOf(name);
}
